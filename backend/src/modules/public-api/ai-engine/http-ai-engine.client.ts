import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  AIAnalysisRequest,
  AIAnalysisResponse,
  AIAnswerRequest,
  AIAnswerResponse,
  AIEngineClient,
  AIExplainRequest,
  AIExplainResponse,
} from './ai-answer.contract';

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

  private async post<T>(path: string, body: unknown, timeoutMs: number, callerSignal?: AbortSignal): Promise<T> {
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
          'content-type': 'application/json',
          'x-request-id': randomUUID(),
        },
        body: JSON.stringify(body),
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
