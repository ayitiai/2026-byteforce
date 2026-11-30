import { LegalSourceImportService } from './legal-source-import.service';
import { LegalSource } from '../entities/legal-source.entity';
import { LegalSourceChunk } from '../entities/legal-source-chunk.entity';
import { validateCorpusFile } from './corpus-file';

const FILE = validateCorpusFile({
  format: 'juripredict-corpus/v1',
  sources: [
    {
      title: 'Code du travail',
      sourceType: 'law',
      domain: 'labor_law',
      chunks: [
        { reference: 'art. 1', content: 'Dispositions generales.' },
        { reference: 'art. 2', content: 'Contrat de travail.' },
      ],
    },
  ],
});

describe('LegalSourceImportService (T-5.2)', () => {
  let service: LegalSourceImportService;
  let sourceRepository: {
    findOne: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
  };
  let chunkRepository: { delete: jest.Mock; save: jest.Mock; create: jest.Mock };
  let transaction: jest.Mock;

  beforeEach(() => {
    sourceRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockImplementation(async (value: { id?: string }) => ({
        id: value.id ?? 'source-1',
      })),
      create: jest.fn().mockImplementation((value: Partial<LegalSource>) => value),
    };
    chunkRepository = {
      delete: jest.fn().mockResolvedValue({}),
      save: jest
        .fn()
        .mockImplementation(async (values: LegalSourceChunk[]) => values),
      create: jest.fn().mockImplementation((value: Partial<LegalSourceChunk>) => value),
    };
    const manager = {
      getRepository: jest.fn((target: unknown) =>
        target === LegalSource ? sourceRepository : chunkRepository,
      ),
    };
    transaction = jest
      .fn()
      .mockImplementation(async (work: (m: unknown) => Promise<boolean>) =>
        work(manager),
      );
    service = new LegalSourceImportService({
      transaction,
    } as never);
  });

  it('import une nouvelle source avec ses morceaux en transaction', async () => {
    const report = await service.importCorpus(FILE);

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(sourceRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Code du travail',
        sourceType: 'law',
        jurisdiction: 'HT',
      }),
    );
    expect(chunkRepository.create).toHaveBeenCalledTimes(2);
    expect(chunkRepository.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ reference: 'art. 1', chunkIndex: 0 }),
    );
    expect(report).toEqual({
      importedSources: 1,
      updatedSources: 0,
      importedChunks: 2,
    });
  });

  it('reimporte une source existante en remplacant ses morceaux (idempotence)', async () => {
    sourceRepository.findOne.mockResolvedValue({ id: 'source-1' } as LegalSource);

    const report = await service.importCorpus(FILE);

    expect(chunkRepository.delete).toHaveBeenCalledWith({ sourceId: 'source-1' });
    expect(chunkRepository.create).toHaveBeenCalledTimes(2);
    expect(report.updatedSources).toBe(1);
    expect(report.importedSources).toBe(0);
  });

  it('echoue proprement si le nombre de morceaux enregistres differe', async () => {
    chunkRepository.save.mockResolvedValue([]);

    await expect(service.importCorpus(FILE)).rejects.toThrow(/Import incomplet/);
  });
});
