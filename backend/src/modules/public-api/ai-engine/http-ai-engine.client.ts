import { BadGatewayException, BadRequestException, ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  AIAnalysisRequest,
  AIAnalysisResponse,
  AIAnswerRequest,
  AIAnswerResponse,
  AIEngineClient,
  AIExplainRequest,
  AIExplainResponse,
  AITranscription,
  AdminRagPath,
  AIStreamEvent,
  AIDocumentAnalysisRequest,
} from './ai-answer.contract';
import { ADMIN_RAG_PATHS } from './ai-answer.contract';

const ADMIN_TIMEOUT_MS = 30_000;
// French messages for the document codes returned by the engine (422).
const DOCUMENT_ERROR_MESSAGES: Record<string, string> = {
  unsupported_document_type: 'Format non analysable. Formats acceptés : PDF, Word (.docx), TXT et Markdown.',
  unreadable_document: 'Le document n’a pas pu être lu (fichier endommagé ou protégé).',
  document_too_large: 'Le document dépasse la taille maximale de 10 Mo.',
  too_many_pages: 'Le document dépasse 50 pages : envoyez seulement les pages utiles.',
  no_text_found: 'Aucun texte n’a été trouvé dans le document.',
  empty_document: 'Le document est vide.',
  scanned_document_not_supported: 'Ce document numérisé ne peut pas être lu automatiquement.',
  invalid_document_encoding: 'Le document n’a pas pu être transmis correctement.',
};
// French messages for the validation codes returned by the AI Engine admin routes.
const ADMIN_ERROR_MESSAGES: Record<string, string> = {
  llm_model_not_installed: 'Ce modèle n’est pas installé sur le moteur IA.',
  first_passage_shorter_than_others: 'Le premier passage doit être au moins aussi long que les autres.',
  evaluation_already_running: 'Une évaluation est déjà en cours. Attendez sa fin avant d’en lancer une autre.',
};

@Injectable()
export class HttpAIEngineClient implements AIEngineClient {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: string,
    private readonly answerTimeoutMs = 15_000,
    private readonly analysisTimeoutMs = 30_000,
  ) {}

  answer(request: AIAnswerRequest, signal?: AbortSignal): Promise<AIAnswerResponse> {
    return this.post<AIAnswerResponse>('/internal/v1/answers', request, this.answerTimeoutMs, signal);
  }

  analyze(request: AIAnalysisRequest, signal?: AbortSignal): Promise<AIAnalysisResponse> {
    return this.post<AIAnalysisResponse>(
      '/internal/v1/analyze',
      { ...request, jurisdiction: 'HT' },
      this.analysisTimeoutMs,
      signal,
    );
  }

  explain(request: AIExplainRequest, signal?: AbortSignal): Promise<AIExplainResponse> {
    return this.post<AIExplainResponse>(
      '/internal/v1/explain',
      { ...request, jurisdiction: 'HT' },
      this.analysisTimeoutMs,
      signal,
    );
  }

  transcribe(audio: Buffer, contentType: string, language: 'fr' | 'ht', signal?: AbortSignal): Promise<AITranscription> {
    return this.post<AITranscription>(
      `/internal/v1/transcribe?language=${language}`,
      audio,
      this.analysisTimeoutMs,
      signal,
      contentType,
    );
  }

  /**
   * Opens the private SSE stream and yields parsed events. Throws (before any
   * event) when the engine refuses the request; an interrupted stream simply
   * ends, and the caller decides that it is incomplete.
   */
  async *answerStream(request: AIAnswerRequest, signal: AbortSignal): AsyncGenerator<AIStreamEvent> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/internal/v1/answers/stream`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          authorization: `Bearer ${this.serviceToken}`,
          'content-type': 'application/json',
          accept: 'text/event-stream',
          'x-request-id': randomUUID(),
        },
        body: JSON.stringify(request),
        signal,
      });
    } catch {
      throw new ServiceUnavailableException({
        code: 'ai_engine_unavailable',
        message: 'Le moteur IA est momentanément indisponible. Aucune réponse n’a été générée.',
      });
    }
    if (!response.ok || !response.body) {
      if (response.status === 429 || response.status >= 500) {
        throw new ServiceUnavailableException({
          code: 'ai_engine_unavailable',
          message: 'Le moteur IA est momentanément indisponible. Aucune réponse n’a été générée.',
        });
      }
      throw new BadGatewayException({ code: 'ai_engine_bad_response', message: 'Le moteur IA n’a pas pu traiter cette demande.' });
    }
    yield* parseSse(response.body);
  }

  async analyzeDocument(request: AIDocumentAnalysisRequest): Promise<AIAnswerResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.answerTimeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}/internal/v1/documents/analyze`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          authorization: `Bearer ${this.serviceToken}`,
          'content-type': 'application/json',
          'x-request-id': randomUUID(),
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      if (response.ok) return await response.json() as AIAnswerResponse;
      if (response.status === 422) {
        const code = await response.json().then((payload: { detail?: { code?: string } }) => payload?.detail?.code).catch(() => undefined);
        throw new BadRequestException({
          code: code ?? 'invalid_document',
          message: (code && DOCUMENT_ERROR_MESSAGES[code]) ?? 'Le document n’a pas pu être analysé.',
        });
      }
      if (response.status === 429 || response.status >= 500) {
        throw new ServiceUnavailableException({ code: 'ai_engine_unavailable', message: 'Le moteur IA est momentanément indisponible. Aucune analyse n’a été produite.' });
      }
      throw new BadGatewayException({ code: 'ai_engine_bad_response', message: 'Le moteur IA n’a pas pu traiter ce document.' });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException || error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException({ code: 'ai_engine_unavailable', message: 'Le moteur IA est momentanément indisponible. Aucune analyse n’a été produite.' });
    } finally {
      clearTimeout(timeout);
    }
  }

  async adminRag<T>(method: 'GET' | 'POST' | 'PATCH', path: AdminRagPath, body?: unknown): Promise<T> {
    if (!ADMIN_RAG_PATHS.includes(path)) throw new BadRequestException('Opération d’administration inconnue.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), ADMIN_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}/internal/v1/admin/rag/${path}`, {
        method,
        redirect: 'manual',
        headers: {
          authorization: `Bearer ${this.serviceToken}`,
          'content-type': 'application/json',
          'x-request-id': randomUUID(),
        },
        ...(method !== 'GET' && body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
      });
      if (response.ok) return await response.json() as T;
      const code = await response.json().then((payload: { detail?: { code?: string } }) => payload?.detail?.code).catch(() => undefined);
      const message = code ? ADMIN_ERROR_MESSAGES[code] : undefined;
      if (response.status === 409) throw new ConflictException({ code, message: message ?? 'Opération déjà en cours.' });
      if (response.status === 422 || response.status === 400) {
        throw new BadRequestException({ code, message: message ?? 'Valeurs refusées par le moteur IA.' });
      }
      if (response.status === 429 || response.status >= 500) {
        throw new ServiceUnavailableException({ code: 'ai_engine_unavailable', message: 'Le moteur IA est momentanément indisponible.' });
      }
      throw new BadGatewayException({ code: 'ai_engine_bad_response', message: 'Le moteur IA n’a pas pu traiter cette demande.' });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException || error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException({ code: 'ai_engine_unavailable', message: 'Le moteur IA est momentanément indisponible.' });
    } finally {
      clearTimeout(timeout);
    }
  }

  private async post<T>(
    path: string,
    body: unknown,
    timeoutMs: number,
    callerSignal?: AbortSignal,
    rawContentType?: string,
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const abortFromCaller = () => controller.abort();
    callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
    if (callerSignal?.aborted) controller.abort();
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          authorization: `Bearer ${this.serviceToken}`,
          'content-type': rawContentType ?? 'application/json',
          'x-request-id': randomUUID(),
        },
        body: rawContentType ? new Uint8Array(body as Buffer) : JSON.stringify(body),
        signal: controller.signal,
      });
      if (response.status === 429 || response.status >= 500) {
        throw new ServiceUnavailableException({
          code: 'ai_engine_unavailable',
          message: 'Le moteur IA est momentanément indisponible. Aucune réponse n’a été générée.',
        });
      }
      if (!response.ok) {
        throw new BadGatewayException({
          code: 'ai_engine_bad_response',
          message: 'Le moteur IA n’a pas pu traiter cette demande.',
        });
      }
      try {
        return await response.json() as T;
      } catch {
        throw new BadGatewayException({
          code: 'ai_engine_bad_response',
          message: 'Le moteur IA a retourné une réponse invalide.',
        });
      }
    } catch (error) {
      if (error instanceof ServiceUnavailableException || error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException({
        code: 'ai_engine_unavailable',
        message: 'Le moteur IA est momentanément indisponible. Aucune réponse n’a été générée.',
      });
    } finally {
      clearTimeout(timeout);
      callerSignal?.removeEventListener('abort', abortFromCaller);
    }
  }
}

const STREAM_EVENTS = new Set(['start', 'stage', 'token', 'complete', 'error']);

/** Minimal SSE parser: `event:` + one `data:` JSON line per block; comments become heartbeats. */
export async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<AIStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let end: number;
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const lines = block.split('\n');
        if (lines.every((line) => line.startsWith(':') || line === '')) {
          yield { event: 'heartbeat', data: {} };
          continue;
        }
        const name = lines.find((line) => line.startsWith('event: '))?.slice(7);
        const data = lines.find((line) => line.startsWith('data: '))?.slice(6);
        if (!name || !STREAM_EVENTS.has(name) || data === undefined) continue;
        try {
          yield { event: name, data: JSON.parse(data) } as AIStreamEvent;
        } catch {
          // A malformed block is dropped; a stream without `complete` is reported as incomplete.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
