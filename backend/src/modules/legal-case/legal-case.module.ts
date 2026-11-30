import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { LegalIntakeModule } from '../legal-intake/legal-intake.module';
import { LegalCaseService } from './legal-case.service';
import { LegalCaseController } from './legal-case.controller';
import { LegalCaseRepository } from './repository/legal-case.repository';
import { LegalCase } from './entities/legal-case.entity';
import { LegalCaseRevision } from './entities/legal-case-revision.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([LegalCase, LegalCaseRevision]),
    AuthModule,
    LegalIntakeModule,
  ],
  controllers: [LegalCaseController],
  providers: [LegalCaseService, LegalCaseRepository],
})
export class LegalCaseModule {}
