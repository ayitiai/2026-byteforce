import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LegalAnalysis } from './legal-analysis.entity';
import { LegalAnalysisService } from './legal-analysis.service';
import { LegalActionStep } from './entities/legal-action-step.entity';

@Module({
  imports: [TypeOrmModule.forFeature([LegalAnalysis, LegalActionStep])],
  providers: [LegalAnalysisService],
  exports: [LegalAnalysisService],
})
export class LegalAnalysisModule {}
