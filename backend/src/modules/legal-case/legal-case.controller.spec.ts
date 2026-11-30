import { Test, TestingModule } from '@nestjs/testing';
import { LegalCaseController } from './legal-case.controller';
import { LegalCaseService } from './legal-case.service';
import { LegalCaseRepository } from './repository/legal-case.repository';
import { LegalIntakeService } from '../legal-intake/legal-intake.service';
import { AI_PROVIDER } from '../legal-intake/ai/ai-provider.interface';
import { LegalAnalysisService } from '../legal-analysis/legal-analysis.service';
import { LegalAnalysisWorkerService } from '../legal-analysis/legal-analysis.worker.service';
import { AuthService } from '../auth/auth.service';
import { DataSource } from 'typeorm';

describe('LegalCaseController', () => {
  let controller: LegalCaseController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LegalCaseController],
      providers: [
        LegalCaseService,
        {
          provide: LegalCaseRepository,
          useValue: {
            createWithRevision: jest.fn(),
            findPageByOwner: jest.fn(),
            findByIdForOwner: jest.fn(),
            updateDescriptionWithRevision: jest.fn(),
          },
        },
        LegalIntakeService,
        {
          provide: AI_PROVIDER,
          useValue: { analyzeIntake: jest.fn() },
        },
        {
          provide: LegalAnalysisService,
          useValue: {
            creerAnalyseAvecIdempotence: jest.fn(),
            mettreAJourStatut: jest.fn(),
            trouverParLegalCase: jest.fn(),
            trouverDernierParLegalCaseAndStatus: jest.fn(),
          },
        },
        {
          provide: LegalAnalysisWorkerService,
          useValue: {
            demarrerTraitement: jest.fn(),
            obtenirStatut: jest.fn(),
          },
        },
        {
          provide: AuthService,
          useValue: { validateToken: jest.fn() },
        },
        {
          provide: DataSource,
          useValue: {
            getRepository: jest.fn(),
            query: jest.fn(),
          },
        },
      ],
    }).compile();
    controller = module.get<LegalCaseController>(LegalCaseController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});