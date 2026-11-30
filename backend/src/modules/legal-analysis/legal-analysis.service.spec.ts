import { DataSource } from 'typeorm';
import { LegalAnalysisService } from './legal-analysis.service';
import { LegalAnalysis } from './legal-analysis.entity';

describe('LegalAnalysisService idempotency scope', () => {
  let service: LegalAnalysisService;
  let findOne: jest.Mock;
  let save: jest.Mock;

  beforeEach(() => {
    findOne = jest.fn();
    save = jest.fn();
    const source = { getRepository: () => ({ findOne, save }) } as unknown as DataSource;
    service = new LegalAnalysisService(source);
  });

  it('returns a repeat only within the same owner, case and key scope', async () => {
    const owned = { id: 'analysis-a', proprietaireId: 'user-a', legalCaseId: 'case-a' } as LegalAnalysis;
    findOne.mockResolvedValueOnce(owned);
    await expect(service.creerAnalyseAvecIdempotence('user-a', 'case-a', 'm', 'p', 'c', 'same-key-1234567'))
      .resolves.toBe(owned);
    expect(findOne).toHaveBeenCalledWith({ where: {
      proprietaireId: 'user-a', legalCaseId: 'case-a', idempotencyKey: 'same-key-1234567',
    } });
    expect(save).not.toHaveBeenCalled();
  });

  it('does not return another owner or case record and saves a scoped record', async () => {
    findOne.mockResolvedValue(null);
    save.mockImplementation(async (analysis: LegalAnalysis) => analysis);
    const result = await service.creerAnalyseAvecIdempotence('user-b', 'case-b', 'm', 'p', 'c', 'same-key-1234567');
    expect(result).toMatchObject({ proprietaireId: 'user-b', legalCaseId: 'case-b', idempotencyKey: 'same-key-1234567' });
  });

  it('recovers a concurrent duplicate only by reading the same scope', async () => {
    findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'winner', proprietaireId: 'user-a', legalCaseId: 'case-a' });
    save.mockRejectedValue({ code: '23505' });
    await expect(service.creerAnalyseAvecIdempotence('user-a', 'case-a', 'm', 'p', 'c', 'same-key-1234567'))
      .resolves.toMatchObject({ id: 'winner' });
    expect(findOne).toHaveBeenLastCalledWith({ where: {
      proprietaireId: 'user-a', legalCaseId: 'case-a', idempotencyKey: 'same-key-1234567',
    } });
  });
});
