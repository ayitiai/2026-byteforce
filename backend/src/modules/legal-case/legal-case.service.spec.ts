import { ConflictException, NotFoundException } from '@nestjs/common';
import { LegalCaseService } from './legal-case.service';
import { LegalCaseRepository } from './repository/legal-case.repository';
import { LegalCase } from './entities/legal-case.entity';
import { LegalCategory } from './enums/legal-category.enum';
import { LegalCaseStatus } from './enums/legal-case-status.enum';
import { LegalJurisdiction } from './enums/legal-jurisdiction.enum';

const OWNER_ID = '00000000-0000-0000-0000-000000000001';
const CASE_ID = '00000000-0000-0000-0000-000000000002';

function makeLegalCase(overrides: Partial<LegalCase> = {}): LegalCase {
  const legalCase = new LegalCase();
  legalCase.id = CASE_ID;
  legalCase.userId = OWNER_ID;
  legalCase.title = null;
  legalCase.description = 'Description originale du probleme juridique.';
  legalCase.category = LegalCategory.UNCLASSIFIED;
  legalCase.suggestedCategory = null;
  legalCase.jurisdiction = LegalJurisdiction.HAITI;
  legalCase.status = LegalCaseStatus.PENDING;
  legalCase.language = 'fr';
  legalCase.urgencyLevel = null;
  legalCase.intakePromptVersion = null;
  legalCase.createdAt = new Date('2026-01-01T00:00:00Z');
  legalCase.updateAt = new Date('2026-01-01T00:00:00Z');
  legalCase.archivedAt = null;
  Object.assign(legalCase, overrides);
  return legalCase;
}

describe('LegalCaseService', () => {
  let service: LegalCaseService;
  let repository: {
    createWithRevision: jest.Mock;
    findPageByOwner: jest.Mock;
    findByIdForOwner: jest.Mock;
    updateForOwner: jest.Mock;
    updateDescriptionWithRevision: jest.Mock;
  };

  beforeEach(() => {
    repository = {
      createWithRevision: jest.fn(),
      findPageByOwner: jest.fn(),
      findByIdForOwner: jest.fn(),
      updateForOwner: jest.fn(),
      updateDescriptionWithRevision: jest.fn(),
    };
    service = new LegalCaseService(
      repository as unknown as LegalCaseRepository,
    );
  });

  describe('create', () => {
    it('applies server-managed values and the owner identity (US-001, US-013, US-014)', async () => {
      repository.createWithRevision.mockResolvedValue(makeLegalCase());

      await service.create(OWNER_ID, {
        description: 'Mon employeur refuse de me payer depuis trois mois.',
      });

      expect(repository.createWithRevision).toHaveBeenCalledWith({
        userId: OWNER_ID,
        title: null,
        description: 'Mon employeur refuse de me payer depuis trois mois.',
        category: LegalCategory.UNCLASSIFIED,
        suggestedCategory: null,
        jurisdiction: LegalJurisdiction.HAITI,
        status: LegalCaseStatus.PENDING,
        intakePromptVersion: null,
      });
    });

    it('maps intake metadata without turning the suggestion into the confirmed value (US-003)', async () => {
      repository.createWithRevision.mockResolvedValue(makeLegalCase());

      await service.create(OWNER_ID, {
        description: 'Mon employeur refuse de me payer depuis trois mois.',
        title: 'Titre confirme',
        category: LegalCategory.LABOR_LAW,
        intake: {
          suggestedCategory: LegalCategory.FAMILY_LAW,
          promptVersion: 'intake-v1',
          confidence: 0.85,
        },
      });

      expect(repository.createWithRevision).toHaveBeenCalledWith(
        expect.objectContaining({
          category: LegalCategory.LABOR_LAW,
          suggestedCategory: LegalCategory.FAMILY_LAW,
          intakePromptVersion: 'intake-v1',
        }),
      );
    });

    it('keeps client-confirmed title and category', async () => {
      repository.createWithRevision.mockResolvedValue(makeLegalCase());

      await service.create(OWNER_ID, {
        description: 'Mon employeur refuse de me payer depuis trois mois.',
        title: 'Refus de paiement de salaire',
        category: LegalCategory.LABOR_LAW,
      });

      expect(repository.createWithRevision).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Refus de paiement de salaire',
          category: LegalCategory.LABOR_LAW,
        }),
      );
    });
  });

  describe('findAll', () => {
    it('delegates pagination to the repository', async () => {
      const paginated = { items: [makeLegalCase()], total: 1 };
      repository.findPageByOwner.mockResolvedValue(paginated);

      const result = await service.findAll(OWNER_ID, 2, 20);

      expect(result).toBe(paginated);
      expect(repository.findPageByOwner).toHaveBeenCalledWith(OWNER_ID, 2, 20);
    });
  });

  describe('findOne', () => {
    it('returns the case when owned by the requester', async () => {
      const legalCase = makeLegalCase();
      repository.findByIdForOwner.mockResolvedValue(legalCase);

      const result = await service.findOne(CASE_ID, OWNER_ID);

      expect(result).toBe(legalCase);
      expect(repository.findByIdForOwner).toHaveBeenCalledWith(CASE_ID, OWNER_ID);
    });

    it('rejects with a non-revealing 404 for missing or foreign cases', async () => {
      repository.findByIdForOwner.mockResolvedValue(null);

      await expect(service.findOne(CASE_ID, OWNER_ID)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('creates a revision when the description changes (US-007)', async () => {
      repository.findByIdForOwner
        .mockResolvedValueOnce(makeLegalCase())
        .mockResolvedValueOnce(
          makeLegalCase({ description: 'Description mise a jour.' }),
        );

      const result = await service.update(CASE_ID, OWNER_ID, {
        description: 'Description mise a jour.',
      });

      expect(repository.updateDescriptionWithRevision).toHaveBeenCalledWith(
        CASE_ID,
        OWNER_ID,
        'Description mise a jour.',
      );
      expect(repository.updateForOwner).not.toHaveBeenCalled();
      expect(result.description).toBe('Description mise a jour.');
    });

    it('skips the revision when the description is unchanged', async () => {
      repository.findByIdForOwner
        .mockResolvedValueOnce(makeLegalCase())
        .mockResolvedValueOnce(makeLegalCase());

      await service.update(CASE_ID, OWNER_ID, {
        description: 'Description originale du probleme juridique.',
      });

      expect(repository.updateDescriptionWithRevision).not.toHaveBeenCalled();
      expect(repository.updateForOwner).not.toHaveBeenCalled();
    });

    it('updates the category without touching the AI suggestion (US-012)', async () => {
      repository.findByIdForOwner
        .mockResolvedValueOnce(
          makeLegalCase({
            category: LegalCategory.LABOR_LAW,
            suggestedCategory: LegalCategory.CIVIL_LAW,
          }),
        )
        .mockResolvedValueOnce(
          makeLegalCase({
            category: LegalCategory.FAMILY_LAW,
            suggestedCategory: LegalCategory.CIVIL_LAW,
          }),
        );

      await service.update(CASE_ID, OWNER_ID, {
        category: LegalCategory.FAMILY_LAW,
      });

      expect(repository.updateForOwner).toHaveBeenCalledWith(
        CASE_ID,
        OWNER_ID,
        { category: LegalCategory.FAMILY_LAW },
      );
      expect(repository.updateDescriptionWithRevision).not.toHaveBeenCalled();
    });

    it('rejects unknown or foreign cases', async () => {
      repository.findByIdForOwner.mockResolvedValue(null);

      await expect(
        service.update(CASE_ID, OWNER_ID, { title: 'Nouveau titre' }),
      ).rejects.toThrow(NotFoundException);
      expect(repository.updateForOwner).not.toHaveBeenCalled();
    });
  });

  describe('archive', () => {
    it('sets status archived and records the date (US-008)', async () => {
      const archived = makeLegalCase({
        status: LegalCaseStatus.ARCHIVED,
        archivedAt: new Date('2026-02-01T00:00:00Z'),
      });
      repository.findByIdForOwner
        .mockResolvedValueOnce(makeLegalCase())
        .mockResolvedValueOnce(archived);

      const result = await service.archive(CASE_ID, OWNER_ID);

      expect(repository.updateForOwner).toHaveBeenCalledWith(
        CASE_ID,
        OWNER_ID,
        expect.objectContaining({ status: LegalCaseStatus.ARCHIVED }),
      );
      expect(result.status).toBe(LegalCaseStatus.ARCHIVED);
      expect(result.archivedAt).toBeInstanceOf(Date);
    });

    it('rejects archiving an already archived case', async () => {
      repository.findByIdForOwner.mockResolvedValue(
        makeLegalCase({ status: LegalCaseStatus.ARCHIVED }),
      );

      await expect(service.archive(CASE_ID, OWNER_ID)).rejects.toThrow(
        ConflictException,
      );
      expect(repository.updateForOwner).not.toHaveBeenCalled();
    });
  });

  describe('restore', () => {
    it('moves an archived case back to pending (US-009)', async () => {
      repository.findByIdForOwner
        .mockResolvedValueOnce(
          makeLegalCase({
            status: LegalCaseStatus.ARCHIVED,
            archivedAt: new Date('2026-02-01T00:00:00Z'),
          }),
        )
        .mockResolvedValueOnce(makeLegalCase());

      const result = await service.restore(CASE_ID, OWNER_ID);

      expect(repository.updateForOwner).toHaveBeenCalledWith(
        CASE_ID,
        OWNER_ID,
        { status: LegalCaseStatus.PENDING, archivedAt: null },
      );
      expect(result.status).toBe(LegalCaseStatus.PENDING);
    });

    it('rejects restoring a non-archived case', async () => {
      repository.findByIdForOwner.mockResolvedValue(makeLegalCase());

      await expect(service.restore(CASE_ID, OWNER_ID)).rejects.toThrow(
        ConflictException,
      );
      expect(repository.updateForOwner).not.toHaveBeenCalled();
    });
  });
});
