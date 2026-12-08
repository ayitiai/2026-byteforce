import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { DEPLOYMENT_CONTEXT, JURIPREDICT_SYSTEM_PROMPT } from './juripredict-system-prompt';

/**
 * Post-processing of validated RAG answers with the Claude API (Anthropic).
 *
 * Claude never answers a question and never searches the corpus: it only works
 * on an answer the RAG already produced and on the passages the RAG retrieved
 * and the backend verified. Every output is checked by code before use
 * (source markers [n] and numbers must be preserved; audit references must
 * point to a passage that was really retrieved). Any failure, refusal, timeout
 * or failed check returns null, and the caller keeps the RAG output unchanged.
 *
 * Every call starts with the JuriPredict system prompt v1.0 and the deployment
 * context (juripredict-system-prompt.ts), sent as one cached block. Task prompts
 * follow the prompt pack v1.0 (citation audit §7, quality review §8,
 * uncertainty §10, final gate §11).
 *
 * Sent to Anthropic: the question, the answer and the cited passages with their
 * metadata. Never the user's identity, never the whole corpus. The key stays
 * server-side and is never logged; logs carry the task, model, token counts,
 * latency and outcome, never the text.
 */
export const CLAUDE_POSTPROCESSOR = 'CLAUDE_POSTPROCESSOR';

export type ClaudeEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export type ClaudeFeature = 'translate' | 'voice' | 'regenerate';

export interface ClaudePostProcessorOptions {
  apiKey?: string;
  /** Translation, spoken version, quality review. */
  model: string;
  /** Citation audit of regenerated answers. */
  analysisModel: string;
  effort: ClaudeEffort;
  analysisEffort: ClaudeEffort;
  timeoutMs: number;
  analysisTimeoutMs: number;
  maxRetries: number;
  features: ClaudeFeature[];
}

/** One passage the answer may cite, numbered like the answer's [n] markers, with its verified metadata. */
export interface ClaudeSource {
  number: number;
  source_id?: string;
  document: string;
  article?: string;
  page?: number | string;
  version?: string;
  legal_status?: string;
  verified?: boolean;
  excerpt: string;
}

export const CLAIM_STATUSES = ['VERIFIED', 'PARTIALLY_SUPPORTED', 'UNSUPPORTED', 'INCORRECT_CITATION', 'TEMPORALLY_INVALID'] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];
export const EVIDENCE_SITUATIONS = ['SUFFICIENT', 'PARTIAL', 'CONFLICTING', 'UNVALIDATED', 'NO_SOURCE', 'AMBIGUOUS'] as const;
export const FINAL_STATUSES = ['APPROVED', 'APPROVED_WITH_LIMITATIONS', 'REQUIRES_REVISION', 'BLOCKED'] as const;
export type FinalStatus = (typeof FINAL_STATUSES)[number];

export interface ClaudeAnalysis {
  legal_analysis: string;
  /** Every audited claim (citation audit, prompt pack §7). */
  claims: Array<{ text: string; status: ClaimStatus; source_numbers: number[]; reason: string }>;
  supporting_articles: Array<{ source_number: number; source_id?: string; document: string; article?: string; claim: string; status: 'VERIFIED' | 'PARTIALLY_SUPPORTED' }>;
  unsupported_claims: Array<{ text: string; reason: string; status: ClaimStatus }>;
  contradictions: Array<{ source_numbers: number[]; description: string }>;
  missing_information: string[];
  /** Uncertainty situation (§10). */
  situation: (typeof EVIDENCE_SITUATIONS)[number];
  /** Final gate decision (§11), capped by code. */
  final_status: FinalStatus;
  limitations_to_disclose: string[];
  confidence_level: 'high' | 'medium' | 'low';
  requires_human_review: boolean;
  disclaimer: string;
  model: string;
}

/** Quality review of a regenerated answer (§8). Scores are 0 to 5. */
export interface ClaudeReview {
  scores: Record<(typeof SCORE_KEYS)[number], number>;
  critical_errors: string[];
  weaknesses: string[];
  model: string;
}

export const ANALYSIS_DISCLAIMER =
  'Analyse automatique produite par Claude (Anthropic) à partir des seuls passages retrouvés. Elle ne remplace pas l’avis d’un juriste.';

const SCORE_KEYS = [
  'relevance', 'legal_accuracy', 'source_fidelity', 'reasoning', 'citations',
  'temporal_consistency', 'clarity', 'completeness', 'uncertainty_handling', 'consistency',
] as const;

const MARKER = /\[\d+(?:\s*,\s*\d+)*\]/g;
const NUMBER = /\d+/g;
/** Longest passage excerpt sent per source (characters). */
const EXCERPT_MAX_CHARS = 2_500;
const CACHE_MAX_ENTRIES = 200;

/** Source numbers cited by [n] / [n, m] markers, as a sorted unique list. */
export function sourceMarkers(text: string): number[] {
  const numbers = (text.match(MARKER) ?? []).flatMap((marker) => marker.match(NUMBER) ?? []).map(Number);
  return [...new Set(numbers)].sort((a, b) => a - b);
}

/** Numbers of the text outside source markers, as a sorted unique list. */
export function plainNumbers(text: string): string[] {
  return [...new Set(text.replace(MARKER, ' ').match(NUMBER) ?? [])].sort();
}

const sameList = <T>(a: T[], b: T[]) => a.length === b.length && a.every((value, index) => value === b[index]);

const NUMBER_WORDS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100, mille: 1000,
};
const WORD = /\p{L}+(?:-\p{L}+)*/gu;

const isNumberWord = (word: string) => word.split('-').every((part) => part === 'et' || part in NUMBER_WORDS);

function numberValue(parts: string[]): number {
  let total = 0;
  let current = 0;
  for (const part of parts) {
    const value = NUMBER_WORDS[part];
    if (value === 1000) { total += (current || 1) * 1000; current = 0; }
    else if (value === 100) current = (current || 1) * 100;
    else if (value === 20 && current % 100 === 4) current = current - 4 + 80; // quatre-vingt(s)
    else current += value;
  }
  return total + current;
}

/**
 * French numbers written in words (« cinq », « trente-cinq », « deux cents »,
 * « quatre-vingt-dix ») as digit strings; consecutive number words form one
 * number. « un » / « une » alone are articles and do not count.
 */
export function wordNumbers(text: string): string[] {
  const values = new Set<string>();
  const lower = text.toLowerCase();
  const words = [...lower.matchAll(WORD)];
  // Words separated by spaces only; any punctuation ends a number.
  const joined = (index: number) => /^\s+$/.test(lower.slice((words[index - 1].index ?? 0) + words[index - 1][0].length, words[index].index));
  for (let index = 0; index < words.length; index += 1) {
    if (!isNumberWord(words[index][0])) continue;
    const group = [words[index][0]];
    while (index + 1 < words.length && isNumberWord(words[index + 1][0]) && joined(index + 1)) group.push(words[++index][0]);
    const parts = group.flatMap((word) => word.split('-')).filter((part) => part !== 'et');
    if (parts.length === 0 || (parts.length === 1 && (parts[0] === 'un' || parts[0] === 'une'))) continue;
    values.add(String(numberValue(parts)));
  }
  return [...values].sort();
}

/**
 * A rewrite or translation is faithful when it cites the same sources and keeps
 * every number (article, age, duration, amount) without adding any.
 * `keepMarkers: false` is the spoken version, which must drop the markers.
 */
export function isFaithful(source: string, output: string, { keepMarkers = true } = {}): boolean {
  if (!output.trim()) return false;
  if (keepMarkers ? !sameList(sourceMarkers(output), sourceMarkers(source)) : sourceMarkers(output).length > 0) return false;
  // Every number written in digits is kept; a digit may also spell out a number
  // the source wrote in words (« cinq années » → « senk (5) ane »). Any other
  // number is an addition.
  const sourceDigits = plainNumbers(source);
  const allowed = new Set([...sourceDigits, ...wordNumbers(source)]);
  const kept = plainNumbers(output);
  return sourceDigits.every((number) => kept.includes(number)) && kept.every((number) => allowed.has(number));
}

const TRANSLATE_SYSTEM = `Tâche : traduire fidèlement un texte juridique. Ne réponds pas aux questions qu'il contient et n'ajoute ni ne retire rien.
- Conserve exactement les marqueurs de sources comme [1] ou [1, 2], à la même place dans la phrase.
- Recopie en chiffres chaque nombre écrit en chiffres (articles, âges, durées, montants) et n'en ajoute aucun ; un nombre écrit en lettres peut rester en lettres.
- Préserve les termes juridiques essentiels ; garde les noms de textes officiels reconnaissables (« Konstitisyon 1987 », « Kòd penal 2020 »).
- En créole haïtien, utilise l'orthographe standard (Akademi Kreyòl Ayisyen).`;

const SPOKEN_SYSTEM = `Tâche : préparer la version orale d'une réponse qui sera lue par une synthèse vocale, sans en changer le sens.
- Retire les marqueurs de sources comme [1] ; dis plutôt « selon l'article 135 de la Constitution » quand le texte nomme l'article.
- Phrases courtes et simples, sans listes à puces, sans Markdown, sans abréviations.
- Garde tous les nombres en chiffres, sans en ajouter. Ne supprime aucune mise en garde.`;

const REVIEW_SYSTEM = `Tâche : évaluer puis améliorer une réponse juridique produite par le moteur de recherche documentaire (prompt d'évaluation et d'amélioration).
Note de 0 à 5 : pertinence, exactitude juridique, fidélité aux sources, raisonnement, citations, cohérence temporelle, clarté, exhaustivité raisonnable, gestion des incertitudes, absence de contradictions.
Erreurs critiques : citation inventée, source non admissible présentée comme droit applicable, disposition non vérifiée présentée comme certaine, contradiction importante non signalée, affirmation essentielle non soutenue, mauvaise juridiction ou période.
Puis écris revised_answer, la réponse améliorée :
- n'ajoute AUCUNE information absente de la réponse et des passages ; ne fais que réorganiser, clarifier et nuancer ;
- conserve exactement les marqueurs [n] après les phrases qu'ils appuient et tous les nombres en chiffres, sans en ajouter ;
- structure en Markdown simple : « **En bref** » (réponse directe), puis la base juridique et l'explication en liste, puis les limites ;
- langage clair pour une personne sans formation juridique, dans la langue de la réponse fournie.`;

const AUDIT_SYSTEM = `Tâche : vérificateur indépendant (audit des citations, gestion de l'incertitude et contrôle final).
Tu disposes UNIQUEMENT des passages numérotés fournis, avec leurs métadonnées.
Pour chaque affirmation juridique de la réponse, classe-la :
- VERIFIED : un passage fourni la soutient entièrement ;
- PARTIALLY_SUPPORTED : un passage n'en soutient qu'une partie ;
- UNSUPPORTED : aucun passage ne la soutient (y compris une phrase qui affirme qu'un texte n'existe pas alors que seuls quelques passages ont été consultés) ;
- INCORRECT_CITATION : le numéro de source, l'article ou la page cités ne correspondent pas ;
- TEMPORALLY_INVALID : la source ne démontre pas le droit applicable aujourd'hui (texte non en vigueur, version d'origine modifiée depuis).
Donne pour chacune les numéros des passages concernés et la raison.
Signale toute contradiction entre passages ou avec la réponse ; ne la résous pas arbitrairement.
situation : SUFFICIENT, PARTIAL, CONFLICTING, UNVALIDATED (sources non validées juridiquement), NO_SOURCE ou AMBIGUOUS.
final_status : APPROVED seulement si tous les contrôles critiques sont satisfaits ; APPROVED_WITH_LIMITATIONS avec des réserves ; REQUIRES_REVISION si une correction est nécessaire ; BLOCKED si la réponse ne doit pas être présentée comme fiable.
limitations_to_disclose : les réserves que l'utilisateur doit connaître.
legal_analysis : analyse claire et prudente, en français, rattachée aux passages par leur numéro entre crochets.`;

const TranslationSchema = z.object({ translation: z.string() });
const SpokenSchema = z.object({ spoken_text: z.string() });
const ReviewSchema = z.object({
  scores: z.object(Object.fromEntries(SCORE_KEYS.map((key) => [key, z.number().int()])) as Record<(typeof SCORE_KEYS)[number], z.ZodNumber>),
  critical_errors: z.array(z.string()),
  weaknesses: z.array(z.string()),
  revised_answer: z.string(),
});
const AuditSchema = z.object({
  legal_analysis: z.string(),
  claims: z.array(z.object({
    text: z.string(),
    status: z.enum(CLAIM_STATUSES),
    source_numbers: z.array(z.number().int()),
    reason: z.string(),
  })),
  contradictions: z.array(z.object({ source_numbers: z.array(z.number().int()), description: z.string() })),
  missing_information: z.array(z.string()),
  situation: z.enum(EVIDENCE_SITUATIONS),
  final_status: z.enum(FINAL_STATUSES),
  limitations_to_disclose: z.array(z.string()),
  confidence_level: z.enum(['high', 'medium', 'low']),
});

const COMMON_SYSTEM = `${JURIPREDICT_SYSTEM_PROMPT}

${DEPLOYMENT_CONTEXT}`;

const LANGUAGE_NAMES = { fr: 'français', ht: 'créole haïtien (kreyòl ayisyen)' } as const;
const GATE_ORDER: FinalStatus[] = ['APPROVED', 'APPROVED_WITH_LIMITATIONS', 'REQUIRES_REVISION', 'BLOCKED'];
const atLeast = (status: FinalStatus, floor: FinalStatus): FinalStatus =>
  GATE_ORDER.indexOf(status) >= GATE_ORDER.indexOf(floor) ? status : floor;
const clampScore = (value: number) => Math.min(5, Math.max(0, Math.round(value)));

function sourcesBlock(sources: ClaudeSource[]): string {
  return sources
    .map((source) => {
      const meta = [
        source.article,
        source.page !== undefined ? `page ${source.page}` : undefined,
        source.version ? `version ${source.version}` : undefined,
        `statut juridique : ${source.legal_status ?? 'à confirmer'}`,
        source.verified ? 'vérifié' : 'non vérifié juridiquement',
      ].filter(Boolean).join(' ; ');
      return `[${source.number}] ${source.document} (${meta})\n${source.excerpt.slice(0, EXCERPT_MAX_CHARS)}`;
    })
    .join('\n\n');
}

/** Minimal surface of the SDK used here, so tests can pass a fake client. */
export interface ClaudeMessagesClient {
  beta: { messages: { parse: Anthropic['beta']['messages']['parse'] } };
}

export class ClaudePostProcessor {
  private readonly logger = new Logger('ClaudePostProcessor');
  private readonly cache = new Map<string, string>();
  private readonly client?: ClaudeMessagesClient;

  constructor(private readonly options: ClaudePostProcessorOptions, client?: ClaudeMessagesClient) {
    this.client = client ?? (options.apiKey
      ? new Anthropic({ apiKey: options.apiKey, timeout: options.timeoutMs, maxRetries: options.maxRetries })
      : undefined);
  }

  get configured(): boolean {
    return Boolean(this.client);
  }

  /** Model used for translation, spoken version and review. */
  get model(): string {
    return this.options.model;
  }

  enabled(feature: ClaudeFeature): boolean {
    return this.configured && this.options.features.includes(feature);
  }

  /** Faithful translation; null if Claude is unavailable or the check fails. */
  async translate(text: string, target: 'fr' | 'ht'): Promise<string | null> {
    const result = await this.cached(`translate:${target}`, text, async () => {
      const output = await this.run('translate', TranslationSchema, {
        system: TRANSLATE_SYSTEM,
        prompt: `Traduis ce texte en ${LANGUAGE_NAMES[target]}. Réponds seulement avec la traduction.\n\n<texte>\n${text}\n</texte>`,
      });
      return output?.translation.trim() ?? null;
    });
    return result !== null && isFaithful(text, result) ? result : null;
  }

  /** Version of an answer meant to be heard, in the voice's language. */
  async spoken(text: string, language: 'fr' | 'ht'): Promise<string | null> {
    const result = await this.cached(`spoken:${language}`, text, async () => {
      const output = await this.run('spoken', SpokenSchema, {
        system: SPOKEN_SYSTEM,
        prompt: `Prépare la version orale de cette réponse, en ${LANGUAGE_NAMES[language]}.\n\n<reponse>\n${text}\n</reponse>`,
      });
      return output?.spoken_text.trim() ?? null;
    });
    return result !== null && isFaithful(text, result, { keepMarkers: false }) ? result : null;
  }

  /**
   * Quality review of a regenerated answer (§8): scores, critical errors and a
   * revised answer. The revision is kept only if it cites the same sources and
   * keeps every number; the scores are kept either way.
   */
  async review(question: string, answer: string, sources: ClaudeSource[]): Promise<{ answer: string | null; review: ClaudeReview } | null> {
    const output = await this.run('review', ReviewSchema, {
      system: REVIEW_SYSTEM,
      prompt: `<question>\n${question}\n</question>\n\n<passages>\n${sourcesBlock(sources)}\n</passages>\n\n<reponse>\n${answer}\n</reponse>`,
      maxTokens: 6_000,
    });
    if (!output) return null;
    const revised = output.revised_answer.trim();
    const scores = Object.fromEntries(SCORE_KEYS.map((key) => [key, clampScore(output.scores[key])])) as ClaudeReview['scores'];
    return {
      answer: revised && isFaithful(answer, revised) ? revised : null,
      review: { scores, critical_errors: output.critical_errors, weaknesses: output.weaknesses, model: this.options.model },
    };
  }

  /**
   * Citation audit, uncertainty and final gate (§7, §10, §11) of an answer
   * against the passages the RAG retrieved. Code enforces what the prompt asks:
   * a claim tied to a passage that was not provided is unsupported; an
   * unsupported or incorrect claim requires revision; an unverified corpus is
   * never fully approved; a lawyer must always review.
   */
  async analyze(question: string, answer: string, sources: ClaudeSource[]): Promise<ClaudeAnalysis | null> {
    if (sources.length === 0) return null;
    const output = await this.run('analyze', AuditSchema, {
      system: AUDIT_SYSTEM,
      prompt: `<question>\n${question}\n</question>\n\n<passages>\n${sourcesBlock(sources)}\n</passages>\n\n<reponse_a_verifier>\n${answer}\n</reponse_a_verifier>`,
      model: this.options.analysisModel,
      effort: this.options.analysisEffort,
      timeoutMs: this.options.analysisTimeoutMs,
      maxTokens: 10_000,
    });
    if (!output) return null;
    const byNumber = new Map(sources.map((source) => [source.number, source]));
    const claims = output.claims.map((claim) => {
      const known = claim.source_numbers.filter((number) => byNumber.has(number));
      const supported = claim.status === 'VERIFIED' || claim.status === 'PARTIALLY_SUPPORTED';
      return supported && known.length === 0
        ? { text: claim.text, status: 'UNSUPPORTED' as const, source_numbers: [], reason: 'Rattachée à un passage qui n’a pas été retrouvé par la recherche.' }
        : { ...claim, source_numbers: known };
    });
    const supporting: ClaudeAnalysis['supporting_articles'] = [];
    for (const claim of claims) {
      if (claim.status !== 'VERIFIED' && claim.status !== 'PARTIALLY_SUPPORTED') continue;
      for (const number of claim.source_numbers) {
        const source = byNumber.get(number);
        if (source) supporting.push({ source_number: number, source_id: source.source_id, document: source.document, article: source.article, claim: claim.text, status: claim.status });
      }
    }
    const unsupported = claims
      .filter((claim) => claim.status !== 'VERIFIED' && claim.status !== 'PARTIALLY_SUPPORTED')
      .map(({ text, reason, status }) => ({ text, reason, status }));
    const contradictions = output.contradictions
      .map((item) => ({ ...item, source_numbers: item.source_numbers.filter((number) => byNumber.has(number)) }));

    let finalStatus = output.final_status;
    const limitations = [...output.limitations_to_disclose];
    if (sources.some((source) => !source.verified)) {
      finalStatus = atLeast(finalStatus, 'APPROVED_WITH_LIMITATIONS');
      limitations.push('Les passages cités ne sont pas vérifiés juridiquement.');
    }
    if (unsupported.some((claim) => claim.status === 'UNSUPPORTED' || claim.status === 'INCORRECT_CITATION') || contradictions.length) {
      finalStatus = atLeast(finalStatus, 'REQUIRES_REVISION');
    }
    return {
      legal_analysis: output.legal_analysis.trim(),
      claims,
      supporting_articles: supporting,
      unsupported_claims: unsupported,
      contradictions,
      missing_information: output.missing_information,
      situation: output.situation,
      final_status: finalStatus,
      limitations_to_disclose: [...new Set(limitations)],
      confidence_level: unsupported.length || contradictions.length ? 'low' : output.confidence_level,
      requires_human_review: true,
      disclaimer: ANALYSIS_DISCLAIMER,
      model: this.options.analysisModel,
    };
  }

  private async cached(kind: string, text: string, compute: () => Promise<string | null>): Promise<string | null> {
    const key = createHash('sha256').update(`${kind}:${this.options.model}:${text}`).digest('hex');
    const hit = this.cache.get(key);
    if (hit !== undefined) return hit;
    const value = await compute();
    if (value !== null) {
      this.cache.set(key, value);
      if (this.cache.size > CACHE_MAX_ENTRIES) this.cache.delete(this.cache.keys().next().value as string);
    }
    return value;
  }

  private async run<T extends z.ZodType>(
    task: string,
    schema: T,
    request: { system: string; prompt: string; model?: string; effort?: ClaudeEffort; timeoutMs?: number; maxTokens?: number },
  ): Promise<z.infer<T> | null> {
    if (!this.client) return null;
    const model = request.model ?? this.options.model;
    const started = Date.now();
    try {
      const response = await this.client.beta.messages.parse(
        {
          model,
          max_tokens: request.maxTokens ?? 4_000,
          // Refusals are re-run server-side on the model Anthropic routes them to.
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          // Common JuriPredict system prompt (v1.0) + deployment context, cached
          // across calls; the task instructions come after the cache breakpoint.
          system: [
            { type: 'text', text: COMMON_SYSTEM, cache_control: { type: 'ephemeral' } },
            { type: 'text', text: request.system },
          ],
          messages: [{ role: 'user', content: request.prompt }],
          output_config: { effort: request.effort ?? this.options.effort, format: betaZodOutputFormat(schema) },
        },
        { timeout: request.timeoutMs ?? this.options.timeoutMs },
      );
      const outcome = response.stop_reason !== 'end_turn' ? `stopped:${response.stop_reason}` : response.parsed_output ? 'ok' : 'unparsed';
      this.logger.log(`claude task=${task} model=${response.model} in=${response.usage.input_tokens} out=${response.usage.output_tokens} ms=${Date.now() - started} outcome=${outcome}`);
      return outcome === 'ok' ? (response.parsed_output as z.infer<T>) : null;
    } catch (error) {
      // Status and class only: the error body may echo the request.
      const status = error instanceof Anthropic.APIError ? error.status : undefined;
      this.logger.warn(`claude task=${task} model=${model} ms=${Date.now() - started} outcome=error:${error instanceof Error ? error.constructor.name : 'unknown'}${status ? `:${status}` : ''}`);
      return null;
    }
  }
}
