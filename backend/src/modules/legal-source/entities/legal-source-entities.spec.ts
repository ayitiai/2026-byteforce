import { DataSource } from 'typeorm';
import { LegalSource } from './legal-source.entity';
import { LegalSourceChunk } from './legal-source-chunk.entity';
import { LegalSourceType } from '../enums/legal-source-type.enum';
import { LegalSourceDomain } from '../enums/legal-source-domain.enum';
import { LegalJurisdiction } from '../../legal-case/enums/legal-jurisdiction.enum';

class MetadataDataSource extends DataSource {
  public async buildMetadata(): Promise<void> {
    await this.buildMetadatas();
  }
}

const ALL_ENTITIES = [LegalSource, LegalSourceChunk];

describe('LegalSource model metadata (specification conformance, T-5.1)', () => {
  let ds: MetadataDataSource;

  beforeAll(async () => {
    ds = new MetadataDataSource({ type: 'postgres', entities: ALL_ENTITIES });
    await ds.buildMetadata();
  });

  const sourceColumns = () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalSource);
    if (!meta) throw new Error('LegalSource metadata missing');
    return new Map(meta.columns.map((c) => [c.propertyName, c]));
  };

  const chunkColumns = () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalSourceChunk);
    if (!meta) throw new Error('LegalSourceChunk metadata missing');
    return new Map(meta.columns.map((c) => [c.propertyName, c]));
  };

  it('exposes the knowledge-base enum values', () => {
    expect(Object.values(LegalSourceType)).toEqual([
      'constitution',
      'code',
      'law',
      'decree',
      'regulation',
      'treaty',
    ]);
    expect(Object.values(LegalSourceDomain)).toEqual([
      'civil_law',
      'criminal_law',
      'labor_law',
      'commercial_law',
      'family_law',
      'real_estate_law',
      'administrative_law',
      'other',
    ]);
  });

  it('requires title, source type and domain', () => {
    const columns = sourceColumns();
    expect(columns.get('title')?.isNullable).toBe(false);
    expect(columns.get('sourceType')?.isNullable).toBe(false);
    expect(columns.get('domain')?.isNullable).toBe(false);
  });

  it('defaults jurisdiction to HT and language to fr (server-managed)', () => {
    const columns = sourceColumns();
    expect(Object.values(LegalJurisdiction)).toEqual(['HT']);
    expect(JSON.stringify(columns.get('jurisdiction')?.default)).toContain('HT');
    expect(JSON.stringify(columns.get('language')?.default)).toContain('fr');
  });

  it('defaults inForce to true (texts are in force unless repealed, T-5.5)', () => {
    const columns = sourceColumns();
    expect(columns.get('inForce')?.isNullable).toBe(false);
    expect(JSON.stringify(columns.get('inForce')?.default)).toContain('true');
  });

  it('keeps version, official url and lifecycle dates optional', () => {
    const columns = sourceColumns();
    expect(columns.get('version')?.isNullable).toBe(true);
    expect(columns.get('officialUrl')?.isNullable).toBe(true);
    expect(columns.get('publishedAt')?.isNullable).toBe(true);
    expect(columns.get('effectiveFrom')?.isNullable).toBe(true);
    expect(columns.get('repealedAt')?.isNullable).toBe(true);
  });

  it('requires the citable reference and the chunk content (US-036)', () => {
    const columns = chunkColumns();
    expect(columns.get('reference')?.isNullable).toBe(false);
    expect(columns.get('content')?.isNullable).toBe(false);
    expect(columns.get('chunkIndex')?.isNullable).toBe(false);
  });

  it('links each chunk to its source with a cascade FK', () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalSourceChunk);
    if (!meta) throw new Error('LegalSourceChunk metadata missing');
    const relation = meta.foreignKeys.find(
      (fk) => fk.referencedEntityMetadata.target === LegalSource,
    );
    expect(relation).toBeDefined();
    expect(relation?.onDelete).toBe('CASCADE');
    const columns = chunkColumns();
    expect(columns.get('sourceId')?.isNullable).toBe(false);
  });

  it('makes the reference unique within a source (citable identifiers)', () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalSourceChunk);
    if (!meta) throw new Error('LegalSourceChunk metadata missing');
    const unique = meta.uniques.find(
      (u) =>
        u.columns.length === 2 &&
        u.columns.some((c) => c.propertyName === 'sourceId') &&
        u.columns.some((c) => c.propertyName === 'reference'),
    );
    expect(unique).toBeDefined();
  });
});
