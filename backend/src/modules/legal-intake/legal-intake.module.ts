import { Module } from '@nestjs/common';
import { AI_PROVIDER } from './ai/ai-provider.interface';
import { UnavailableAIProvider } from './ai/unavailable-ai.provider';
import { LegalIntakeService } from './legal-intake.service';

@Module({
  providers: [
    { provide: AI_PROVIDER, useClass: UnavailableAIProvider },
    LegalIntakeService,
  ],
  exports: [LegalIntakeService],
})
export class LegalIntakeModule {}
