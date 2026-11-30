import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { AIProvider, AIProviderIntakeInput, AIProviderIntakeResult } from './ai-provider.interface';

@Injectable()
export class UnavailableAIProvider implements AIProvider {
  async analyzeIntake(_input: AIProviderIntakeInput): Promise<AIProviderIntakeResult> {
    throw new ServiceUnavailableException({
      code: 'ai_engine_unavailable',
      message: 'Les suggestions IA sont indisponibles tant qu’un fournisseur réel n’est pas configuré.',
    });
  }
}
