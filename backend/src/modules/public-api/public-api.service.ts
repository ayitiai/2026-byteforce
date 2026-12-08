import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LegalSourceChunk } from '../legal-source/entities/legal-source-chunk.entity';
import { LegalSourceChunkRepository } from '../legal-source/repository/legal-source-chunk.repository';
import { LegalSource } from '../legal-source/entities/legal-source.entity';
import { LegalJurisdiction } from '../legal-case/enums/legal-jurisdiction.enum';
import { SearchRequestDto } from './dto/search-request.dto';
import { AI_ENGINE_CLIENT, type AIAnalysisResponse, type AIAnswerCitation, type AIAnswerRequest, type AIAnswerResponse, type AIEngineClient, type AIExplainResponse, type AIStreamEvent, type AITranscription } from './ai-engine/ai-answer.contract';
import { AnalyzeRequestDto } from './dto/analyze-request.dto';
import { ExplainRequestDto } from './dto/explain-request.dto';
import { AnswerRequestDto } from './dto/answer-request.dto';
import { LAMBBI_CLIENT, type LambbiClient } from './voice/lambbi.client';
import { OPENAI_SPEECH_CLIENT, type OpenAISpeechClient } from './voice/openai-speech.client';
import type { DocumentAnalysisDto } from './dto/document-analysis.dto';
import { CLAUDE_POSTPROCESSOR, type ClaudeAnalysis, type ClaudePostProcessor, type ClaudeReview, type ClaudeSource } from './claude/claude-postprocessor';

/**
 * Public verification claim (D-03, RAG diagnostic report).
 *
 * The legacy `legal_source.verificationStatus = 'validated'` flag is a mutable
 * field, not a traceable legal review decision (dossier AI.3F 81 §5.3). No v1
 * review decision is persisted yet, so public responses must never present a
 * source or passage as verified. The legacy flag still narrows which rows are
 * searchable; it is no longer reported as verification.
 */
export const PUBLIC_VERIFICATION = { verified: false, verification_status: 'unverified' } as const;

/**
 * Hackathon demo mode (local only, never in production): answers are grounded
 * in the separate `demo` schema of a local *_test database, whose CHECK
 * constraints forbid any reviewed or verified status.
 */
export const PUBLIC_API_DEMO_MODE = 'PUBLIC_API_DEMO_MODE';
export const PUBLIC_API_STREAMING = 'PUBLIC_API_STREAMING';
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const DOCUMENT_EXTENSIONS = new Set(['pdf', 'docx', 'txt', 'md']);
/** Longest text explained in demo mode: it becomes part of an engine question (10 000 characters max). */
const EXPLAIN_TEXT_MAX_CHARS = 4_000;
/** Engine codes of a partial answer that carries no legal answer (no citation expected). */
const NO_ANSWER_CODES = new Set(['insufficient_evidence', 'clarification_required']);
/** The subset of the multer file the API uses (memory storage). */
export interface UploadedDocument {
  originalname: string;
  size: number;
  buffer: Buffer;
}
export interface PublicApiStreamingOptions {
  enabled: boolean;
  timeoutMs: number;
}

const STREAM_ERRORS = {
  invalid_result: { code: 'ai_engine_bad_response', message: 'La réponse générée n’a pas passé la validation. Aucune réponse n’a été retenue.' },
  incomplete: { code: 'stream_incomplete', message: 'La réponse a été interrompue avant d’être validée. Aucune réponse n’a été retenue.' },
  timeout: { code: 'stream_timeout', message: 'Le moteur IA n’a pas terminé à temps. Aucune réponse n’a été retenue.' },
} as const;

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const AUDIO_TYPES = /^audio\/(webm|ogg|wav|x-wav|mpeg|mp4)(\s*;.*)?$/i;

const DEMO_CORPORA = [
  { id: 'CONSTITUTIONAL_RAG', label: 'Constitution', description: 'Constitution haïtienne de 1987, texte original sans l\'amendement de 2011 (démonstration, non vérifiée)', document_type: 'constitution' },
  { id: 'PENAL_RAG', label: 'Code pénal', description: 'Code pénal haïtien de 2020 : texte publié, non en vigueur (démonstration, OCR non relu)', document_type: 'code' },
] as const;

export interface PublicArticle {
  id: string;
  document_title: string;
  document: string;
  document_type: string;
  jurisdiction: string;
  version: string | null;
  publication_date: string | null;
  effective_date: string | null;
  verification_status: string;
  verified: boolean;
  article_number: string;
  title: string;
  chapter: string | null;
  content: string;
  file_url: string | null;
  /** Demo corpus only: why the text may not be the applicable law (unverified OCR, not in force…). */
  applicability_note?: string;
  /** Demo corpus only: first PDF page of the passage. */
  page?: number;
}

/** A demo passage row, as read by searchDemo and getDemoArticle. */
interface DemoArticleRow {
  id: string;
  article_number: string | null;
  article_label: string;
  text_normalized: string;
  page_start: number;
  structure_context: string[];
  title: string;
  document_type: string;
  document_version: string;
  official_url: string | null;
  applicability_note: string;
}

const DEMO_ARTICLE_COLUMNS = `c.id::text, c.article_number, c.article_label, c.text_normalized, c.page_start, c.structure_context,
              s.title, s.document_type, s.document_version, s.official_url, s.applicability_note`;


/**
 * The engine caches answers per user: an opaque SHA-256 of the user id (never the
 * id itself) scopes the cache, so no one receives or learns about another user's
 * cached answer.
 */
export function withCacheScope(request: AnswerRequestDto, userId?: string): AIAnswerRequest {
  // `regenerate` is a backend-only flag: the engine contract rejects unknown fields.
  const { regenerate, ...rest } = request;
  const payload = rest as unknown as AIAnswerRequest;
  // A regeneration gets a one-off scope, so the engine's cache cannot return the previous answer.
  if (regenerate) {
    return { ...payload, cache_scope: createHash('sha256').update(`juripredict-answer-regenerate:${userId ?? ''}:${randomUUID()}`).digest('hex') };
  }
  return userId ? { ...payload, cache_scope: createHash('sha256').update(`juripredict-answer-cache:${userId}`).digest('hex') } : payload;
}

@Injectable()
export class PublicApiService {
  constructor(
    private readonly chunkSearch: LegalSourceChunkRepository,
    @InjectRepository(LegalSourceChunk)
    private readonly chunks: Repository<LegalSourceChunk>,
    @InjectRepository(LegalSource)
    private readonly sources: Repository<LegalSource>,
    @Inject(AI_ENGINE_CLIENT)
    private readonly aiEngine: AIEngineClient,
    @Optional() @Inject(PUBLIC_API_DEMO_MODE)
    private readonly demoMode: boolean = false,
    @Optional() @Inject(LAMBBI_CLIENT)
    private readonly lambbi?: LambbiClient,
    @Optional() @Inject(OPENAI_SPEECH_CLIENT)
    private readonly openaiSpeech?: OpenAISpeechClient,
    @Optional() @Inject(CLAUDE_POSTPROCESSOR)
    private readonly claude?: ClaudePostProcessor,
  ) {}

  /** Return corpus availability from sources that are actually searchable. */
  async listCorpora() {
    if (this.demoMode) return this.listDemoCorpora();
    const rows = await this.sources.createQueryBuilder('source')
      .leftJoin('source.chunks', 'chunk')
      .select('source.sourceType', 'source_type')
      .addSelect('source.domain', 'domain')
      .addSelect('COUNT(DISTINCT CASE WHEN chunk.id IS NOT NULL THEN source.id END)', 'source_count')
      .addSelect('COUNT(chunk.id)', 'indexed_chunk_count')
      .addSelect('MAX(source.updateAt)', 'last_synced_at')
      .where('source.inForce = true')
      .andWhere('source.verificationStatus = :status', { status: 'validated' })
      .andWhere('source.jurisdiction = :jurisdiction', { jurisdiction: LegalJurisdiction.HAITI })
      .andWhere('(source.publishedAt IS NULL OR source.publishedAt <= CURRENT_DATE)')
      .andWhere('(source.effectiveFrom IS NULL OR source.effectiveFrom <= CURRENT_DATE)')
      .andWhere('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)')
      .groupBy('source.sourceType')
      .addGroupBy('source.domain')
      .getRawMany<{ source_type: string; domain: string; source_count: string; indexed_chunk_count: string; last_synced_at: Date | null }>();

    const constitutional = rows.filter((row) => row.source_type === 'constitution');
    const penal = rows.filter((row) => row.source_type === 'code' && row.domain === 'criminal_law');
    const all = rows.filter((row) => Number(row.indexed_chunk_count) > 0);
    const descriptor = (id: string, label: string, description: string, documentType: string, data: typeof rows) => ({
      id,
      label,
      description,
      jurisdiction: 'HT',
      document_type: documentType,
      status: data.some((row) => Number(row.indexed_chunk_count) > 0) ? 'available' as const : 'empty' as const,
      source_count: data.reduce((sum, row) => sum + Number(row.source_count), 0),
      document_count: data.reduce((sum, row) => sum + Number(row.source_count), 0),
      indexed_chunk_count: data.reduce((sum, row) => sum + Number(row.indexed_chunk_count), 0),
      last_synced_at: data.reduce<Date | null>((latest, row) =>
        row.last_synced_at && (!latest || row.last_synced_at > latest) ? row.last_synced_at : latest, null),
    });

    return {
      globalAvailable: all.length > 0,
      corpora: [
        descriptor('CONSTITUTIONAL_RAG', 'Constitution', 'Constitution haïtienne', 'constitution', constitutional),
        descriptor('PENAL_RAG', 'Code pénal', 'Code pénal haïtien', 'code', penal),
        {
          id: 'GLOBAL_MULTI_CORPUS_RAG',
          label: 'Tous les textes',
          description: 'Recherche dans tous les corpus haïtiens disponibles',
          jurisdiction: 'HT',
          status: all.length > 0 ? 'available' as const : 'empty' as const,
          source_count: all.reduce((sum, row) => sum + Number(row.source_count), 0),
          document_count: all.reduce((sum, row) => sum + Number(row.source_count), 0),
          indexed_chunk_count: all.reduce((sum, row) => sum + Number(row.indexed_chunk_count), 0),
          last_synced_at: all.reduce<Date | null>((latest, row) =>
            row.last_synced_at && (!latest || row.last_synced_at > latest) ? row.last_synced_at : latest, null),
        },
      ],
    };
  }

  async search(query: string, options: Pick<SearchRequestDto, 'jurisdiction' | 'corpora'> = {}): Promise<PublicArticle[]> {
    if (this.demoMode) return this.searchDemo(query, options);
    const passages = await this.chunkSearch.searchPassages(query, {
      limit: 20,
      jurisdiction: options.jurisdiction ?? LegalJurisdiction.HAITI,
      corpora: options.corpora,
    });
    return passages.map((passage) => ({
      id: passage.chunkId,
      document_title: passage.source.title,
      document: passage.source.title,
      document_type: passage.source.sourceType,
      jurisdiction: passage.source.jurisdiction,
      version: passage.source.version,
      publication_date: passage.source.publishedAt ?? null,
      effective_date: passage.source.effectiveFrom ?? null,
      ...PUBLIC_VERIFICATION,
      article_number: passage.reference,
      title: passage.reference,
      chapter: null,
      content: passage.content,
      file_url: passage.source.officialUrl,
    }));
  }

  async getArticle(id: string): Promise<PublicArticle> {
    if (this.demoMode) return this.getDemoArticle(id);
    const chunk = await this.chunks
      .createQueryBuilder('chunk')
      .innerJoinAndSelect('chunk.source', 'source')
      .where('chunk.id = :id', { id })
      .andWhere('source.inForce = true')
      .andWhere('source.verificationStatus = :status', { status: 'validated' })
      .andWhere('(source.publishedAt IS NULL OR source.publishedAt <= CURRENT_DATE)')
      .andWhere('(source.effectiveFrom IS NULL OR source.effectiveFrom <= CURRENT_DATE)')
      .andWhere('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)')
      .getOne();

    if (!chunk) throw new NotFoundException('Article not found in the searchable corpus');

    const article: PublicArticle = {
      id: chunk.id,
      document_title: chunk.source.title,
      document: chunk.source.title,
      document_type: chunk.source.sourceType,
      jurisdiction: chunk.source.jurisdiction,
      version: chunk.source.version,
      publication_date: chunk.source.publishedAt,
      effective_date: chunk.source.effectiveFrom,
      ...PUBLIC_VERIFICATION,
      article_number: chunk.reference,
      title: chunk.reference,
      chapter: null,
      content: chunk.content,
      file_url: chunk.source.officialUrl,
    };
    return article;
  }

  async analyze(request: AnalyzeRequestDto): Promise<AIAnalysisResponse> {
    const result = await this.aiEngine.analyze(request);
    if (!result || typeof result.case_summary !== 'string' || !Array.isArray(result.possible_qualifications)
      || !Array.isArray(result.scenarios) || !Array.isArray(result.limitations)
      || !Array.isArray(result.clarification_questions)) {
      throw new InternalServerErrorException('AI Engine returned an invalid analysis response');
    }
    return result;
  }

  async explain(request: ExplainRequestDto): Promise<AIExplainResponse> {
    if (this.demoMode) return this.explainFromCorpus(request);
    const result = await this.aiEngine.explain({ text: request.text });
    if (!result || typeof result.explanation !== 'string' || !result.explanation.trim()) {
      throw new InternalServerErrorException('AI Engine returned an invalid explanation response');
    }
    return result;
  }

  /**
   * Demo corpus mode: the engine has no dedicated explanation route, so the text
   * is explained through the regular grounded answer pipeline. The explanation
   * relies on retrieved corpus passages and its citations are verified exactly
   * like an answer's; nothing is generated outside that pipeline.
   */
  private async explainFromCorpus(request: ExplainRequestDto): Promise<AIExplainResponse> {
    const language = request.language ?? 'fr';
    const text = request.text.trim().slice(0, EXPLAIN_TEXT_MAX_CHARS);
    const reference = request.reference?.trim().replace(/\s+/g, ' ');
    const question = language === 'ht'
      ? `Eksplike an detay, nan yon langaj senp, sa tèks sa a vle di${reference ? ` (${reference})` : ''} : « ${text} »`
      : `Explique en détail, dans un langage simple, ce que signifie ce texte${reference ? ` (${reference})` : ''} : « ${text} »`;
    const answerRequest = { question, jurisdictions: ['HT'], language } as AnswerRequestDto;
    const result = await this.finalizeAnswer(answerRequest, await this.aiEngine.answer(withCacheScope(answerRequest)));
    if (!result.answer.trim()) {
      throw new InternalServerErrorException('AI Engine returned an empty explanation');
    }
    return {
      explanation: result.answer,
      citations: result.citations,
      limitations: result.limitations,
      ...(result.warnings?.length ? { warnings: result.warnings } : {}),
    };
  }

  async answer(request: AnswerRequestDto, userId?: string): Promise<AIAnswerResponse> {
    // DTO constraints validate the public values; filters/preferences remain
    // open records until their versioned public schema is finalized.
    const engineRequest = await this.engineRequest(request);
    const result = await this.aiEngine.answer(withCacheScope(engineRequest, userId));
    return this.finalizeAnswer(request, result, engineRequest !== request);
  }

  /**
   * The local model writes Kreyòl poorly and the corpus is in French. When
   * Claude translation is on, a Kreyòl question is answered in French by the
   * engine (question translated to French when Claude can, for retrieval) and
   * the answer is translated back to Kreyòl in `postProcess`. Otherwise the
   * request goes to the engine unchanged.
   */
  private async engineRequest(request: AnswerRequestDto): Promise<AnswerRequestDto> {
    if (request.language !== 'ht' || !this.claude?.enabled('translate')) return request;
    const { question, ...rest } = request;
    const french = await this.claude.translate(question, 'fr');
    return { ...rest, language: 'fr', question: french ?? question };
  }

  /**
   * Streaming variant of `answer`. Provisional `token` and `stage` events are
   * relayed as they come; the engine's `complete` result goes through exactly
   * the same `finalizeAnswer` validation before being sent. A stream that ends
   * without a final result yields an error, never a partial answer.
   */
  async *answerStream(request: AnswerRequestDto, signal: AbortSignal, userId?: string): AsyncGenerator<AIStreamEvent> {
    if (!this.aiEngine.answerStream) {
      throw new ServiceUnavailableException({
        code: 'ai_engine_unavailable',
        message: 'Le moteur IA ne prend pas en charge les réponses progressives.',
      });
    }
    const engineRequest = await this.engineRequest(request);
    for await (const event of this.aiEngine.answerStream(withCacheScope(engineRequest, userId), signal)) {
      if (event.event === 'complete') {
        try {
          yield { event: 'complete', data: await this.finalizeAnswer(request, event.data, engineRequest !== request) };
        } catch {
          yield { event: 'error', data: STREAM_ERRORS.invalid_result };
        }
        return;
      }
      if (event.event === 'error') {
        // Only the engine's safe code and message are relayed.
        yield { event: 'error', data: { code: String(event.data.code), message: String(event.data.message) } };
        return;
      }
      yield event;
    }
    yield { event: 'error', data: signal.aborted ? STREAM_ERRORS.timeout : STREAM_ERRORS.incomplete };
  }

  /**
   * Analysis of a user-supplied document (PDF, DOCX, TXT, MD) in the light of the
   * corpus. The file is forwarded in memory to the private engine and never
   * stored; the result is validated exactly like an answer.
   */
  async analyzeDocument(file: UploadedDocument | undefined, dto: DocumentAnalysisDto): Promise<AIAnswerResponse> {
    if (!file) throw new BadRequestException({ code: 'missing_document', message: 'Aucun document n’a été joint.' });
    const extension = file.originalname.split('.').pop()?.toLowerCase() ?? '';
    if (!DOCUMENT_EXTENSIONS.has(extension)) {
      throw new UnsupportedMediaTypeException({
        code: 'unsupported_document_type',
        message: 'Format non analysable. Formats acceptés : PDF, Word (.docx), TXT et Markdown.',
      });
    }
    if (file.size === 0) throw new BadRequestException({ code: 'empty_document', message: 'Le document est vide.' });
    if (file.size > MAX_DOCUMENT_BYTES) throw new PayloadTooLargeException('Document is too large');
    if (!this.aiEngine.analyzeDocument) {
      throw new ServiceUnavailableException({ code: 'ai_engine_unavailable', message: 'L’analyse de documents n’est pas configurée sur le serveur.' });
    }
    const language = dto.language ?? 'fr';
    const result = await this.aiEngine.analyzeDocument({
      question: dto.question?.trim() ?? '',
      language,
      filename: `document.${extension}`, // the user's file name is not forwarded
      content_base64: file.buffer.toString('base64'),
    });
    const request = { question: dto.question?.trim() || 'Analyse du document', jurisdictions: ['HT'], language } as AnswerRequestDto;
    return this.finalizeAnswer(request, result);
  }

  /** `frenchPivot`: a Kreyòl request the engine answered in French (see `engineRequest`). */
  private async finalizeAnswer(request: AnswerRequestDto, result: AIAnswerResponse, frenchPivot = false): Promise<AIAnswerResponse> {
    if (!result || !['success', 'partial', 'error'].includes(result.status)
      || typeof result.answer !== 'string' || !Array.isArray(result.citations)
      || !Array.isArray(result.jurisdictions) || !Array.isArray(result.limitations)) {
      throw new InternalServerErrorException('AI Engine returned an invalid answer response');
    }
    const citations = result.sources?.length ? result.sources : result.citations;
    // No answer was produced (an abstention, or a precision the engine asks for):
    // that is not an ungrounded answer.
    const abstention = result.status === 'partial' && NO_ANSWER_CODES.has(result.code ?? '');
    if (request.engine !== 'pretrained' && result.status !== 'error' && citations.length === 0 && !abstention) {
      throw new InternalServerErrorException('AI Engine returned an ungrounded legal answer');
    }
    const verified = this.demoMode
      ? await this.verifyDemoCitations(citations)
      : await this.verifyCitations(citations, request.jurisdictions);
    return this.postProcess(request, { ...result, citations: verified, sources: result.sources ? verified : undefined }, frenchPivot);
  }

  /**
   * Claude post-processing of an answer whose citations are already verified.
   * - Kreyòl answer left in French by the engine (`language_fallback`): faithful
   *   translation, the French kept as `original_answer`.
   * - Regenerated answer: clearer structure and an in-depth analysis against the
   *   verified passages (`analysis`).
   * Every Claude output is checked by code; on any failure the RAG answer is
   * returned unchanged. Claude never adds a source.
   */
  private async postProcess(request: AnswerRequestDto, result: AIAnswerResponse, frenchPivot = false): Promise<AIAnswerResponse> {
    const claude = this.claude;
    // `partial` answers are included: the engine marks an answer partial when it
    // mentions an article absent from the cited passages, which is exactly what
    // the analysis must surface. Abstentions and errors are never touched.
    const abstention = NO_ANSWER_CODES.has(result.code ?? '');
    if (!claude?.configured || result.status === 'error' || abstention || !result.answer.trim() || result.citations.length === 0) {
      return frenchPivot ? this.translatedNoAnswer(result) : result;
    }
    const original = result.answer;
    const tasks: NonNullable<AIAnswerResponse['postprocessing']>['tasks'] = [];
    const models = new Set<string>();
    let answer = original;
    let analysis: ClaudeAnalysis | undefined;
    let review: ClaudeReview | undefined;
    let warnings = result.warnings;

    if (request.regenerate && claude.enabled('regenerate')) {
      const sources: ClaudeSource[] = result.citations.map((citation, index) => ({
        number: index + 1,
        source_id: citation.source_id,
        document: citation.document,
        article: citation.article,
        page: citation.page,
        version: citation.version,
        legal_status: citation.legal_status,
        verified: citation.verified === true,
        excerpt: citation.excerpt ?? '',
      })).filter((source) => source.excerpt.trim());
      const [reviewed, checked] = await Promise.all([
        claude.review(request.question, original, sources),
        claude.analyze(request.question, original, sources),
      ]);
      if (reviewed) {
        review = reviewed.review;
        tasks.push('review');
        if (reviewed.answer) { answer = reviewed.answer; tasks.push('structure'); }
      }
      if (checked) {
        analysis = checked;
        tasks.push('analyze');
        models.add(checked.model);
        // The final gate (prompt pack §11) is shown, never hidden behind the analysis panel.
        if (checked.final_status === 'BLOCKED' || checked.final_status === 'REQUIRES_REVISION') {
          warnings = [...(warnings ?? []), {
            type: checked.final_status === 'BLOCKED' ? 'claude_blocked' : 'claude_requires_revision',
            message: checked.final_status === 'BLOCKED'
              ? 'L’analyse automatique juge cette réponse non fiable : ne vous y fiez pas sans vérifier les textes officiels.'
              : 'L’analyse automatique a relevé des affirmations non soutenues par les passages cités : voir l’analyse approfondie.',
          }];
        }
      }
    }

    const fallback = (warning: string | { type: string }) => typeof warning !== 'string' && warning.type === 'language_fallback';
    if (request.language === 'ht' && claude.enabled('translate') && (frenchPivot || warnings?.some(fallback))) {
      const translated = await claude.translate(answer, 'ht');
      if (translated) {
        answer = translated;
        tasks.push('translate');
        warnings = [
          ...(warnings ?? []).filter((warning) => !fallback(warning)),
          { type: 'machine_translation', message: 'Réponse traduite automatiquement du français vers le créole haïtien par Claude (Anthropic) ; traduction non relue.' },
        ];
      } else if (frenchPivot && !warnings?.some(fallback)) {
        // The engine answered in French on our request: say so rather than pass it off as Kreyòl.
        warnings = [...(warnings ?? []), { type: 'language_fallback', message: 'La traduction en créole a échoué : la réponse est donnée en français.' }];
      }
    }

    if (tasks.length === 0) return warnings === result.warnings ? result : { ...result, warnings };
    if (tasks.some((task) => task === 'structure' || task === 'translate' || task === 'review')) models.add(claude.model);
    return {
      ...result,
      answer,
      warnings,
      ...(answer !== original ? { original_answer: original } : {}),
      ...(analysis ? { analysis } : {}),
      ...(review ? { review } : {}),
      postprocessing: { provider: 'claude', tasks, models: [...models] },
    };
  }

  /**
   * A Kreyòl request the engine answered in French without a sourced answer
   * (abstention, precision request, error message): only its text is translated.
   */
  private async translatedNoAnswer(result: AIAnswerResponse): Promise<AIAnswerResponse> {
    if (!this.claude || !result.answer.trim()) return result;
    const translated = await this.claude.translate(result.answer, 'ht');
    if (!translated) return result;
    return {
      ...result,
      answer: translated,
      original_answer: result.answer,
      postprocessing: { provider: 'claude', tasks: ['translate'], models: [this.claude.model] },
    };
  }

  private async verifyCitations(citations: AIAnswerCitation[], jurisdictions: string[]): Promise<AIAnswerCitation[]> {
    if (citations.length === 0) return [];
    const ids = [...new Set(citations.map((citation) => citation.source_id))];
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (ids.some((id) => typeof id !== 'string' || !uuid.test(id))) {
      throw new InternalServerErrorException('AI Engine returned an invalid citation id');
    }
    const chunks = await this.chunks.createQueryBuilder('chunk')
      .innerJoinAndSelect('chunk.source', 'source')
      .where('chunk.id IN (:...ids)', { ids })
      .andWhere('source.verificationStatus = :status', { status: 'validated' })
      .andWhere('source.inForce = true')
      .andWhere('source.jurisdiction IN (:...jurisdictions)', { jurisdictions })
      .andWhere('(source.publishedAt IS NULL OR source.publishedAt <= CURRENT_DATE)')
      .andWhere('(source.effectiveFrom IS NULL OR source.effectiveFrom <= CURRENT_DATE)')
      .andWhere('(source.repealedAt IS NULL OR source.repealedAt > CURRENT_DATE)')
      .getMany();
    const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]));
    if (byId.size !== ids.length) {
      throw new InternalServerErrorException('AI Engine cited a source that is not verified and currently effective');
    }
    return citations.map((citation) => {
      const chunk = byId.get(citation.source_id!);
      if (!chunk) throw new InternalServerErrorException('AI Engine returned an unknown citation');
      const officialUrl = chunk.source.officialUrl;
      const safeUrl = officialUrl && /^https?:\/\//i.test(officialUrl) ? officialUrl : undefined;
      return {
        document: chunk.source.title,
        article: chunk.reference,
        source_id: chunk.id,
        document_id: chunk.sourceId,
        document_type: chunk.source.sourceType,
        jurisdiction: chunk.source.jurisdiction,
        version: chunk.source.version ?? undefined,
        publication_date: chunk.source.publishedAt ?? undefined,
        effective_date: chunk.source.effectiveFrom ?? undefined,
        indexed_at: chunk.createdAt.toISOString(),
        source_url: safeUrl,
        excerpt: chunk.content,
        quote_type: 'direct',
        // Existence and legacy eligibility are checked above; that is not a
        // legal verification, and claim support is not checked yet (D-12).
        ...PUBLIC_VERIFICATION,
        relevance_score: Number.isFinite(citation.relevance_score) ? citation.relevance_score : undefined,
      };
    });
  }

  /**
   * Server voice for an answer: Haitian Creole with Lambbi, French with OpenAI
   * speech. The frontend falls back to the browser voice on any failure.
   */
  async speak(text: string, language: string): Promise<Buffer> {
    // Claude prepares the version meant to be heard (and in Kreyòl, translates
    // it); the voice itself stays with Lambbi or OpenAI. Original text on failure.
    if ((language === 'fr' || language === 'ht') && this.claude?.enabled('voice')) {
      text = (await this.claude.spoken(text, language)) ?? text;
    }
    if (language === 'ht') {
      if (!this.lambbi?.configured) {
        throw new ServiceUnavailableException({ code: 'voice_unavailable', message: 'La voix créole n’est pas configurée sur le serveur.' });
      }
      return this.lambbi.speak(text);
    }
    if (language === 'fr') {
      if (!this.openaiSpeech?.configured) {
        throw new ServiceUnavailableException({ code: 'voice_unavailable', message: 'La voix française n’est pas configurée sur le serveur.' });
      }
      return this.openaiSpeech.speak(text);
    }
    throw new BadRequestException('language must be fr or ht');
  }

  /**
   * Voice conversation session. The conversation is a pipeline: transcription,
   * then the regular JuriPredict answer (RAG, citation checks, warnings), then
   * the answer read aloud. No provider writes the answer. Nothing is stored here.
   */
  voiceSession(language: string) {
    if (language !== 'fr' && language !== 'ht') throw new BadRequestException('language must be fr or ht');
    const whisper = this.demoMode && Boolean(this.aiEngine.transcribe);
    const stt = language === 'ht'
      ? (this.lambbi?.asrEnabled ? 'lambbi' : whisper ? 'whisper' : null)
      : (this.openaiSpeech?.configured ? 'openai' : whisper ? 'whisper' : null);
    if (!stt) {
      throw new ServiceUnavailableException({ code: 'speech_unavailable', message: 'La transcription vocale n’est pas configurée sur le serveur.' });
    }
    const tts = language === 'ht'
      ? (this.lambbi?.configured ? 'lambbi' : 'browser')
      : (this.openaiSpeech?.configured ? 'openai' : 'browser');
    return { provider: 'juripredict-pipeline', language, stt, tts, max_turn_seconds: 60 };
  }

  /**
   * Speech-to-text; audio is not stored. Creole goes to Lambbi; French goes to
   * OpenAI only for the voice conversation (`channel=conversation`), otherwise
   * (dictation) to local Whisper. Local Whisper (demo mode) is the fallback.
   */
  async transcribe(audio: Buffer, contentType: string, language: string, channel = 'dictation'): Promise<AITranscription> {
    const whisper = this.demoMode && Boolean(this.aiEngine.transcribe);
    const creoleVoice = language === 'ht' && Boolean(this.lambbi?.asrEnabled);
    const frenchVoice = language === 'fr' && channel === 'conversation' && Boolean(this.openaiSpeech?.configured);
    if (!whisper && !creoleVoice && !frenchVoice) {
      throw new ServiceUnavailableException({
        code: 'speech_unavailable',
        message: 'La transcription vocale n’est pas configurée sur le serveur.',
      });
    }
    if (language !== 'fr' && language !== 'ht') throw new BadRequestException('language must be fr or ht');
    if (!AUDIO_TYPES.test(contentType)) throw new UnsupportedMediaTypeException('Unsupported audio format');
    if (audio.length === 0) throw new BadRequestException('Empty audio');
    if (audio.length > MAX_AUDIO_BYTES) throw new PayloadTooLargeException('Audio is too large');
    const provider = creoleVoice ? this.lambbi : frenchVoice ? this.openaiSpeech : undefined;
    if (provider) {
      try {
        return await provider.transcribe(audio, contentType);
      } catch (error) {
        // Provider down, out of credit or audio too long: local Whisper takes over when available.
        if (!whisper) throw error;
      }
    }
    if (!this.aiEngine.transcribe) {
      throw new ServiceUnavailableException({ code: 'speech_unavailable', message: 'La transcription vocale n’est pas configurée sur le serveur.' });
    }
    const result = await this.aiEngine.transcribe(audio, contentType, language);
    if (!result || typeof result.text !== 'string') {
      throw new InternalServerErrorException('AI Engine returned an invalid transcription');
    }
    return result;
  }

  private async listDemoCorpora() {
    const rows: Array<{ corpus_id: string; sources: number; chunks: number; indexed_at: Date | null }> = await this.chunks.query(
      `SELECT s.corpus_id, count(DISTINCT s.id)::int AS sources, count(c.id)::int AS chunks, max(s.indexed_at) AS indexed_at
         FROM demo.source s LEFT JOIN demo.chunk c ON c.source_id = s.id GROUP BY s.corpus_id`,
    );
    const byId = new Map(rows.map((row) => [row.corpus_id, row]));
    const corpora = DEMO_CORPORA.map((corpus) => {
      const row = byId.get(corpus.id);
      return {
        ...corpus,
        jurisdiction: 'HT',
        status: row && row.chunks > 0 ? 'available' as const : 'empty' as const,
        source_count: row?.sources ?? 0,
        document_count: row?.sources ?? 0,
        indexed_chunk_count: row?.chunks ?? 0,
        last_synced_at: row?.indexed_at ?? null,
        ...PUBLIC_VERIFICATION,
      };
    });
    const available = corpora.filter((corpus) => corpus.status === 'available');
    return {
      globalAvailable: available.length > 0,
      demo: true,
      corpora: [
        ...corpora,
        {
          id: 'GLOBAL_MULTI_CORPUS_RAG',
          label: 'Tous les textes',
          description: 'Recherche dans tous les corpus de démonstration (non vérifiés)',
          jurisdiction: 'HT',
          status: available.length ? 'available' as const : 'empty' as const,
          source_count: available.reduce((sum, corpus) => sum + corpus.source_count, 0),
          document_count: available.reduce((sum, corpus) => sum + corpus.document_count, 0),
          indexed_chunk_count: available.reduce((sum, corpus) => sum + corpus.indexed_chunk_count, 0),
          last_synced_at: null,
          ...PUBLIC_VERIFICATION,
        },
      ],
    };
  }

  /**
   * Demo mode: keyword search runs on the demo corpus that /corpora announces and
   * that grounds the answers (the official tables hold no validated source, so
   * searching them always came back empty). Results stay unverified and carry the
   * source's applicability note.
   */
  private async searchDemo(query: string, options: Pick<SearchRequestDto, 'jurisdiction' | 'corpora'>): Promise<PublicArticle[]> {
    const trimmed = query.trim();
    const jurisdiction = options.jurisdiction ?? LegalJurisdiction.HAITI;
    if (!trimmed || jurisdiction !== LegalJurisdiction.HAITI) return [];
    const corpora = [...new Set(options.corpora ?? [])].filter((id) => id !== 'GLOBAL_MULTI_CORPUS_RAG');
    const rows: DemoArticleRow[] = await this.chunks.query(
      `SELECT ${DEMO_ARTICLE_COLUMNS}
         FROM demo.chunk c JOIN demo.source s ON s.id = c.source_id
        WHERE s.jurisdiction = 'HT'
          AND c.search @@ plainto_tsquery('french', $1)
          AND (cardinality($3::text[]) = 0 OR s.corpus_id = ANY($3::text[]))
        ORDER BY ts_rank(c.search, plainto_tsquery('french', $1)) DESC, s.corpus_id, c.page_start, c.part_index
        LIMIT $2`,
      [trimmed, 20, corpora],
    );
    return rows.map((row) => this.toDemoArticle(row));
  }

  private async getDemoArticle(id: string): Promise<PublicArticle> {
    const rows: DemoArticleRow[] = await this.chunks.query(
      `SELECT ${DEMO_ARTICLE_COLUMNS}
         FROM demo.chunk c JOIN demo.source s ON s.id = c.source_id
        WHERE c.id = $1::uuid AND s.jurisdiction = 'HT'`,
      [id],
    );
    if (!rows[0]) throw new NotFoundException('Article not found in the searchable corpus');
    return this.toDemoArticle(rows[0]);
  }

  private toDemoArticle(row: DemoArticleRow): PublicArticle {
    return {
      id: row.id,
      document_title: row.title,
      document: row.title,
      document_type: row.document_type,
      jurisdiction: 'HT',
      version: row.document_version,
      publication_date: null,
      effective_date: null,
      ...PUBLIC_VERIFICATION,
      article_number: row.article_number ?? '',
      title: row.article_label,
      chapter: row.structure_context.at(-1) ?? null,
      content: row.text_normalized,
      file_url: row.official_url && /^https:\/\//i.test(row.official_url) ? row.official_url : null,
      applicability_note: row.applicability_note,
      page: row.page_start,
    };
  }

  /** Demo citations must resolve to stored demo passages; they are never reported as verified. */
  private async verifyDemoCitations(citations: AIAnswerCitation[]): Promise<AIAnswerCitation[]> {
    if (citations.length === 0) return [];
    const ids = [...new Set(citations.map((citation) => citation.source_id))];
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (ids.some((id) => typeof id !== 'string' || !uuid.test(id))) {
      throw new InternalServerErrorException('AI Engine returned an invalid citation id');
    }
    const rows: Array<{
      id: string; source_id: string; article_label: string; text_normalized: string; page_start: number;
      structure_context: string[]; title: string; corpus_id: string; document_type: string;
      document_version: string; official_url: string | null; indexed_at: Date;
    }> = await this.chunks.query(
      `SELECT c.id::text, s.id::text AS source_id, c.article_label, c.text_normalized, c.page_start, c.structure_context,
              s.title, s.corpus_id, s.document_type, s.document_version, s.official_url, s.indexed_at
         FROM demo.chunk c JOIN demo.source s ON s.id = c.source_id
        WHERE c.id = ANY($1::uuid[]) AND s.jurisdiction = 'HT'`,
      [ids],
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    if (byId.size !== ids.length) {
      throw new InternalServerErrorException('AI Engine cited a passage that is not in the demo corpus');
    }
    return citations.map((citation) => {
      const row = byId.get(citation.source_id ?? '');
      if (!row) throw new InternalServerErrorException('AI Engine returned an unknown citation');
      const safeUrl = row.official_url && /^https:\/\//i.test(row.official_url) ? row.official_url : undefined;
      return {
        document: row.title,
        article: row.article_label,
        source_id: row.id,
        document_id: row.source_id,
        corpus_id: row.corpus_id,
        document_type: row.document_type,
        jurisdiction: 'HT',
        version: row.document_version,
        chapter: row.structure_context.at(-1),
        page: row.page_start,
        indexed_at: new Date(row.indexed_at).toISOString(),
        source_url: safeUrl,
        excerpt: row.text_normalized,
        quote_type: 'direct',
        legal_status: 'to_be_verified',
        ...PUBLIC_VERIFICATION,
        relevance_score: Number.isFinite(citation.relevance_score) ? citation.relevance_score : undefined,
      };
    });
  }
}
