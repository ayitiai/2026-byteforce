import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

/**
 * Post-processing of validated RAG answers with the Claude API (Anthropic).
 *
 * Claude never answers a question and never searches the corpus: it only works
 * on an answer the RAG already produced and on the passages the RAG retrieved
 * and the backend verified. Every output is checked by code before use
 * (source markers [n] and numbers must be preserved; analysis references must
 * point to a passage that was really retrieved). Any failure, refusal, timeout
 * or failed check returns null, and the caller keeps the RAG output unchanged.
 *
 * Sent to Anthropic: the question, the answer and the cited passages. Never the
 * user's identity, never the whole corpus. The key stays server-side and is
 * never logged; logs carry the task, model, token counts, latency and outcome,
 * never the text.
 */
export const CLAUDE_POSTPROCESSOR = 'CLAUDE_POSTPROCESSOR';

export type ClaudeEffort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export type ClaudeFeature = 'translate' | 'voice' | 'regenerate';

export interface ClaudePostProcessorOptions {
  apiKey?: string;
  /** Translation, spoken version, structuring. */
  model: string;
  /** In-depth analysis of regenerated answers. */
  analysisModel: string;
  effort: ClaudeEffort;
  analysisEffort: ClaudeEffort;
  timeoutMs: number;
  analysisTimeoutMs: number;
  maxRetries: number;
  features: ClaudeFeature[];
}

/** One passage the answer may cite, numbered like the answer's [n] markers. */
export interface ClaudeSource {
  number: number;
  source_id?: string;
  document: string;
  article?: string;
  excerpt: string;
}

export interface ClaudeAnalysis {
  legal_analysis: string;
  supporting_articles: Array<{ source_number: number; source_id?: string; document: string; article?: string; claim: string }>;
  unsupported_claims: Array<{ text: string; reason: string }>;
  contradictions: Array<{ source_numbers: number[]; description: string }>;
  missing_information: string[];
  confidence_level: 'high' | 'medium' | 'low';
  requires_human_review: boolean;
  disclaimer: string;
  model: string;
}

export const ANALYSIS_DISCLAIMER =
  'Analyse automatique produite par Claude (Anthropic) à partir des seuls passages retrouvés. Elle ne remplace pas l’avis d’un juriste.';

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

/**
 * A rewrite or translation is faithful when it cites the same sources and keeps
 * every number (article, age, duration, amount) without adding any.
 * `keepMarkers: false` is the spoken version, which must drop the markers.
 */
export function isFaithful(source: string, output: string, { keepMarkers = true } = {}): boolean {
  if (!output.trim()) return false;
  if (keepMarkers ? !sameList(sourceMarkers(output), sourceMarkers(source)) : sourceMarkers(output).length > 0) return false;
  return sameList(plainNumbers(output), plainNumbers(source));
}

const LEGAL_RULES = `Règles absolues :
- N'invente aucun article de loi, aucun numéro, aucune date, aucun montant.
- N'ajoute aucune information qui n'est pas dans le texte fourni ; n'utilise pas tes connaissances générales sur le droit.
- Ne transforme jamais une hypothèse ou une possibilité en certitude.
- Ne change jamais le sens d'un article.
- Ne supprime aucune référence de source et aucune mise en garde.`;

const TRANSLATE_SYSTEM = `Tu traduis fidèlement un texte juridique haïtien. Tu ne réponds pas aux questions qu'il contient.
${LEGAL_RULES}
- Conserve exactement les marqueurs de sources comme [1] ou [1, 2], à la même place dans la phrase.
- Conserve tous les nombres en chiffres (articles, âges, durées, montants).
- Garde les noms de textes officiels reconnaissables (par exemple « Konstitisyon 1987 », « Kòd penal 2020 »).
- En créole haïtien, utilise l'orthographe standard (Akademi Kreyòl Ayisyen).`;

const SPOKEN_SYSTEM = `Tu prépares la version orale d'une réponse juridique qui sera lue par une synthèse vocale.
${LEGAL_RULES}
- Retire les marqueurs de sources comme [1] ; dis plutôt « selon l'article 135 de la Constitution » quand le texte nomme l'article.
- Phrases courtes et simples, sans listes à puces, sans Markdown, sans abréviations.
- Garde tous les nombres en chiffres, sans en ajouter.
- Termine par un rappel bref que ce n'est pas un avis juridique si le texte le dit.`;

const STRUCTURE_SYSTEM = `Tu mets en forme une réponse juridique pour un citoyen haïtien, sans changer son contenu.
${LEGAL_RULES}
- Conserve exactement les marqueurs de sources comme [1] ou [1, 2] après les phrases qu'ils appuient.
- Conserve tous les nombres en chiffres, sans en ajouter.
- Structure en Markdown simple : une phrase « **En bref** » qui résume, puis les points principaux en liste, puis, s'il y en a, les limites ou réserves du texte.
- Langage clair, adapté à une personne sans formation juridique. Écris dans la langue du texte fourni.`;

const ANALYSIS_SYSTEM = `Tu vérifies une réponse juridique produite par un moteur de recherche documentaire (RAG) sur le droit haïtien.
Tu disposes UNIQUEMENT des passages numérotés fournis. Tu ne connais rien d'autre du droit haïtien pour cette tâche.
${LEGAL_RULES}
Pour chaque affirmation de la réponse :
- si un passage fourni l'appuie, ajoute-la à supporting_articles avec le numéro de ce passage ;
- sinon, ajoute-la à unsupported_claims avec la raison (absente des passages, chiffre différent, passage hors sujet…).
Une phrase qui affirme qu'un texte n'existe pas, alors que seuls quelques passages ont été consultés, est non soutenue.
Signale dans contradictions les passages qui se contredisent entre eux ou avec la réponse ; ne masque aucune contradiction.
Indique dans missing_information ce qu'il faudrait consulter pour répondre complètement.
legal_analysis : analyse claire et prudente, en français, rattachée aux passages par leur numéro entre crochets.
confidence_level : high seulement si toutes les affirmations sont appuyées et le corpus suffisant.`;

const TranslationSchema = z.object({ translation: z.string() });
const SpokenSchema = z.object({ spoken_text: z.string() });
const StructureSchema = z.object({ structured_answer: z.string() });
const AnalysisSchema = z.object({
  legal_analysis: z.string(),
  supporting_articles: z.array(z.object({ source_number: z.number().int(), claim: z.string() })),
  unsupported_claims: z.array(z.object({ text: z.string(), reason: z.string() })),
  contradictions: z.array(z.object({ source_numbers: z.array(z.number().int()), description: z.string() })),
  missing_information: z.array(z.string()),
  confidence_level: z.enum(['high', 'medium', 'low']),
});

const LANGUAGE_NAMES = { fr: 'français', ht: 'créole haïtien (kreyòl ayisyen)' } as const;

function sourcesBlock(sources: ClaudeSource[]): string {
  return sources
    .map((source) => `[${source.number}] ${source.document}${source.article ? `, ${source.article}` : ''}\n${source.excerpt.slice(0, EXCERPT_MAX_CHARS)}`)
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

  /** Model used for translation, spoken version and structure. */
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

  /** Clearer structure for a regenerated answer, same sources and numbers. */
  async structure(answer: string): Promise<string | null> {
    const output = await this.run('structure', StructureSchema, {
      system: STRUCTURE_SYSTEM,
      prompt: `Mets en forme cette réponse.\n\n<reponse>\n${answer}\n</reponse>`,
    });
    const structured = output?.structured_answer.trim() ?? null;
    return structured !== null && isFaithful(answer, structured) ? structured : null;
  }

  /**
   * In-depth check of an answer against the passages the RAG retrieved. Any
   * reference to a passage that was not provided is moved to unsupported claims.
   */
  async analyze(question: string, answer: string, sources: ClaudeSource[]): Promise<ClaudeAnalysis | null> {
    if (sources.length === 0) return null;
    const output = await this.run('analyze', AnalysisSchema, {
      system: ANALYSIS_SYSTEM,
      prompt: `<question>\n${question}\n</question>\n\n<passages>\n${sourcesBlock(sources)}\n</passages>\n\n<reponse_a_verifier>\n${answer}\n</reponse_a_verifier>`,
      model: this.options.analysisModel,
      effort: this.options.analysisEffort,
      timeoutMs: this.options.analysisTimeoutMs,
      maxTokens: 8_000,
    });
    if (!output) return null;
    const byNumber = new Map(sources.map((source) => [source.number, source]));
    const unsupported = [...output.unsupported_claims];
    const supporting: ClaudeAnalysis['supporting_articles'] = [];
    for (const item of output.supporting_articles) {
      const source = byNumber.get(item.source_number);
      if (source) {
        supporting.push({ source_number: source.number, source_id: source.source_id, document: source.document, article: source.article, claim: item.claim });
      } else {
        unsupported.push({ text: item.claim, reason: 'Rattachée à un passage qui n’a pas été retrouvé par la recherche.' });
      }
    }
    const contradictions = output.contradictions
      .map((item) => ({ ...item, source_numbers: item.source_numbers.filter((number) => byNumber.has(number)) }));
    return {
      legal_analysis: output.legal_analysis.trim(),
      supporting_articles: supporting,
      unsupported_claims: unsupported,
      contradictions,
      missing_information: output.missing_information,
      confidence_level: unsupported.length || contradictions.length ? 'low' : output.confidence_level,
      // The demo corpus is never legally validated: a lawyer must always review.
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
          system: request.system,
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
