import { Injectable, ServiceUnavailableException } from '@nestjs/common';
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
export class UnavailableAIEngineClient implements AIEngineClient {
  private unavailable(): never {
    throw new ServiceUnavailableException({
      code: 'ai_engine_unavailable',
      message: 'Le moteur IA n’est pas configuré. Aucune analyse ni réponse n’a été générée.',
    });
  }

  async answer(_request: AIAnswerRequest, _signal?: AbortSignal): Promise<AIAnswerResponse> {
    return this.unavailable();
  }

  async analyze(_request: AIAnalysisRequest, _signal?: AbortSignal): Promise<AIAnalysisResponse> {
    return this.unavailable();
  }

  async explain(_request: AIExplainRequest, _signal?: AbortSignal): Promise<AIExplainResponse> {
    return this.unavailable();
  }
}
