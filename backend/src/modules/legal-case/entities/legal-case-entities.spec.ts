import { DataSource } from 'typeorm';
import { UserEntity } from '../../users/entities/user.entity';
import { UserRole } from '../../users/entities/user-role.entity';
import { RoleEntity } from '../../users/entities/role.entity';
import { LegalCase } from './legal-case.entity';
import { LegalCaseRevision } from './legal-case-revision.entity';
import { LegalCategory } from '../enums/legal-category.enum';
import { LegalJurisdiction } from '../enums/legal-jurisdiction.enum';
import { LegalCaseStatus } from '../enums/legal-case-status.enum';

class MetadataDataSource extends DataSource {
  public async buildMetadata(): Promise<void> {
    await this.buildMetadatas();
  }
}

const ALL_ENTITIES = [UserEntity, UserRole, RoleEntity, LegalCase, LegalCaseRevision];

describe('LegalCase model metadata (specification conformance)', () => {
  let ds: MetadataDataSource;

  beforeAll(async () => {
    ds = new MetadataDataSource({ type: 'postgres', entities: ALL_ENTITIES });
    await ds.buildMetadata();
  });

  const caseColumns = () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalCase);
    if (!meta) throw new Error('LegalCase metadata missing');
    return new Map(meta.columns.map((c) => [c.propertyName, c]));
  };

  it('exposes the specification-defined enum values', () => {
    expect(Object.values(LegalCategory)).toEqual([
      'civil_law',
      'criminal_law',
      'labor_law',
      'commercial_law',
      'family_law',
      'real_estate_law',
      'administrative_law',
      'other',
      'unclassified',
    ]);
    expect(Object.values(LegalJurisdiction)).toEqual(['HT']);
    expect(Object.values(LegalCaseStatus)).toEqual([
      'pending',
      'in_progress',
      'completed',
      'archived',
    ]);
  });

  it('requires the legal description (US-001)', () => {
    const columns = caseColumns();
    expect(columns.get('description')?.isNullable).toBe(false);
  });

  it('keeps title optional', () => {
    const columns = caseColumns();
    expect(columns.get('title')?.isNullable).toBe(true);
  });

  it('defaults jurisdiction to HT (server-managed, US-013)', () => {
    const columns = caseColumns();
    expect(JSON.stringify(columns.get('jurisdiction')?.default)).toContain('HT');
  });

  it('defaults status to pending (US-014)', () => {
    const columns = caseColumns();
    expect(columns.get('status')?.isNullable).toBe(false);
    expect(JSON.stringify(columns.get('status')?.default)).toContain('pending');
  });

  it('defaults category to unclassified (US-011)', () => {
    const columns = caseColumns();
    expect(columns.get('category')?.isNullable).toBe(false);
    expect(JSON.stringify(columns.get('category')?.default)).toContain('unclassified');
  });

  it('keeps the AI-suggested category distinct and optional (US-011, US-012)', () => {
    const columns = caseColumns();
    expect(columns.get('suggestedCategory')?.isNullable).toBe(true);
  });

  it('keeps archivedAt optional for archiving (US-008)', () => {
    const columns = caseColumns();
    expect(columns.get('archivedAt')?.isNullable).toBe(true);
  });

  it('owns a mandatory cascade relation to UserEntity (owner, US-001)', () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalCase);
    if (!meta) throw new Error('LegalCase metadata missing');
    const relation = meta.ownRelations.find((r) => r.propertyName === 'user');
    expect(relation).toBeDefined();
    expect(relation?.inverseEntityMetadata.target).toBe(UserEntity);
    expect(relation?.onDelete).toBe('CASCADE');
    expect(relation?.joinColumns[0]?.databaseName).toBe('user-id');
  });

  it('holds a collection of revisions', () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalCase);
    if (!meta) throw new Error('LegalCase metadata missing');
    const relation = meta.relations.find((r) => r.propertyName === 'revisions');
    expect(relation?.inverseEntityMetadata.target).toBe(LegalCaseRevision);
  });

  it('maps each revision to its case through legal-case-id with cascade', () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalCaseRevision);
    if (!meta) throw new Error('LegalCaseRevision metadata missing');
    const relation = meta.ownRelations.find((r) => r.propertyName === 'legalCase');
    expect(relation?.inverseEntityMetadata.target).toBe(LegalCase);
    expect(relation?.onDelete).toBe('CASCADE');
    expect(relation?.joinColumns[0]?.databaseName).toBe('legal-case-id');
    const description = meta.columns.find((c) => c.propertyName === 'description');
    expect(description?.isNullable).toBe(false);
  });

  it('declares indexes on owner, status and creation date (backlog T-1.4)', () => {
    const meta = ds.entityMetadatas.find((m) => m.target === LegalCase);
    if (!meta) throw new Error('LegalCase metadata missing');
    const names = meta.indices.map((i) => i.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'IDX_legal_case_user_id',
        'IDX_legal_case_status',
        'IDX_legal_case_created_at',
      ]),
    );
  });
});
