import { LegalSourceChunkRepository } from './legal-source-chunk.repository';

const ROW = {
  chunkId: 'chunk-1',
  sourceId: 'source-1',
  reference: 'art. 1',
  content: 'Le salaire minimum est garanti.',
  chunkIndex: 0,
  sourceTitle: 'Code du travail',
  sourceType: 'law',
  sourceDomain: 'labor_law',
  sourceJurisdiction: 'HT',
  sourceLanguage: 'fr',
  sourceVersion: '1984',
  sourceInForce: true,
  sourceOfficialUrl: 'https://example.test/legal-source',
  sourcePublishedAt: '1984-01-01',
  sourceEffectiveFrom: '1984-01-01',
  rank: 0.42,
};

describe('LegalSourceChunkRepository.searchPassages (T-5.3)', () => {
  let repository: LegalSourceChunkRepository;
  let query: jest.Mock;

  beforeEach(() => {
    query = jest.fn().mockResolvedValue([ROW]);
    repository = new LegalSourceChunkRepository({
      query,
    } as never);
  });

  it('recherche avec plainto_tsquery en francais, textes en vigueur seulement', async () => {
    const results = await repository.searchPassages('salaire minimum');

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("plainto_tsquery('french', $1)"),
      ['salaire minimum', 10],
    );
    expect(query.mock.calls[0]?.[0] as string).toContain('s."inForce" = true');
    expect(query.mock.calls[0]?.[0] as string).toContain('s."verificationStatus" = \'validated\'');
    expect(query.mock.calls[0]?.[0] as string).toContain('s."publishedAt" <= CURRENT_DATE');
    expect(query.mock.calls[0]?.[0] as string).toContain('s."effectiveFrom" <= CURRENT_DATE');
    expect(query.mock.calls[0]?.[0] as string).toContain('s."repealedAt" > CURRENT_DATE');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      chunkId: 'chunk-1',
      reference: 'art. 1',
      rank: 0.42,
      source: { title: 'Code du travail', inForce: true, officialUrl: 'https://example.test/legal-source' },
    });
  });

  it('filtre par domaine quand il est fourni', async () => {
    await repository.searchPassages('salaire', { domain: 'labor_law' });

    const sql = query.mock.calls[0]?.[0] as string;
    expect(sql).toContain('s."domain" = $3');
    expect(query.mock.calls[0]?.[1]).toEqual(['salaire', 10, 'labor_law']);
  });

  it('filtre par juridiction et corpus sans interpoler les valeurs utilisateur', async () => {
    await repository.searchPassages('salaire', {
      jurisdiction: 'HT',
      corpora: ['PENAL_RAG'],
    });

    const sql = query.mock.calls[0]?.[0] as string;
    expect(sql).toContain('s."jurisdiction" = $3');
    expect(sql).toContain('s."sourceType" = \'code\'');
    expect(sql).toContain('s."domain" = \'criminal_law\'');
    expect(query.mock.calls[0]?.[1]).toEqual(['salaire', 10, 'HT']);
  });

  it('plafonne la limite a 20 passages', async () => {
    await repository.searchPassages('salaire', { limit: 500 });

    expect(query.mock.calls[0]?.[1]).toEqual(['salaire', 20]);
  });

  it('ne questionne pas la base pour une requete vide', async () => {
    const results = await repository.searchPassages('   ');

    expect(query).not.toHaveBeenCalled();
    expect(results).toEqual([]);
  });
});
