import { NotFoundException } from '@nestjs/common';
import type { Repository, SelectQueryBuilder } from 'typeorm';
import { PublicApiService } from '../public-api/public-api.service';
import { LegalSource } from '../legal-source/entities/legal-source.entity';
import { UserEntity } from '../users/entities/user.entity';
import { AdminService } from './admin.service';
import type { DataSource } from 'typeorm';

describe('AdminService', () => {
  const createUsersQueryBuilder = jest.fn();
  const auditInsert = jest.fn().mockResolvedValue(undefined);
  const auditFindAndCount = jest.fn();
  const listCorporaMock = jest.fn();
  const dataSource = { query: jest.fn() } as unknown as DataSource;
  const users = {
    createQueryBuilder: createUsersQueryBuilder,
  } as unknown as Repository<UserEntity>;
  const legalSources = {
    createQueryBuilder: jest.fn(),
  } as unknown as Repository<LegalSource>;
  const publicApi = {
    listCorpora: listCorporaMock,
  } as unknown as PublicApiService;
  const auditLogs = { insert: auditInsert, findAndCount: auditFindAndCount } as never;
  let service: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AdminService(users, legalSources, auditLogs, publicApi, dataSource);
  });

  function queryBuilder<T>(rows: T[], total = rows.length) {
    const builder = {
      select: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([rows, total]),
      getOne: jest.fn().mockResolvedValue(rows[0] ?? null),
    };
    return builder as unknown as SelectQueryBuilder<T> & typeof builder;
  }

  it('returns a bounded, paginated user projection without selecting the password column', async () => {
    const builder = queryBuilder([
      {
        id: 'user-1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.test',
        role: 'admin',
        status: 'active',
        lastActive: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      } as UserEntity,
    ], 31);
    createUsersQueryBuilder.mockReturnValue(builder);

    const result = await service.listUsers('admin-1', { page: 2, pageSize: 10, search: 'ada', sort: 'email', order: 'ASC' });

    expect(result).toMatchObject({ total: 31, page: 2, pageSize: 10 });
    expect(result.items[0]).toMatchObject({ id: 'user-1', name: 'Ada Lovelace', status: 'active', lastActive: null });
    expect(builder.select).toHaveBeenCalledWith([
      'user.id', 'user.firstName', 'user.lastName', 'user.email', 'user.role', 'user.createdAt', 'user.status', 'user.lastActive',
    ]);
    expect(builder.andWhere).toHaveBeenCalledWith(expect.stringContaining('LOWER(CONCAT'), {
      search: '%ada%',
    });
    expect(builder.orderBy).toHaveBeenCalledWith('user.email', 'ASC');
    expect(builder.skip).toHaveBeenCalledWith(10);
  });

  it('filters users by persisted account status', async () => {
    const builder = queryBuilder<UserEntity>([]);
    createUsersQueryBuilder.mockReturnValue(builder);
    await service.listUsers('admin-1', { status: 'suspended' });
    expect(builder.andWhere).toHaveBeenCalledWith('user.status = :status', { status: 'suspended' });
  });

  it('records successful admin reads in the durable audit repository', async () => {
    const builder = queryBuilder<UserEntity>([]);
    createUsersQueryBuilder.mockReturnValue(builder);
    await service.listUsers('admin-1', {});
    expect(auditInsert).toHaveBeenCalledWith({
      actorId: 'admin-1', action: 'users.list', resourceType: 'users', resourceId: null,
    });
  });

  it('returns a not found error for a missing user detail', async () => {
    const builder = queryBuilder<UserEntity>([]);
    createUsersQueryBuilder.mockReturnValue(builder);
    await expect(service.getUser('admin-1', '00000000-0000-4000-8000-000000000001')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('adapts the real corpus service result to the admin list envelope', async () => {
    listCorporaMock.mockResolvedValue({
      globalAvailable: true,
      corpora: [{
        id: 'GLOBAL_MULTI_CORPUS_RAG',
        label: 'Tous les textes',
        description: 'Corpus configuré',
        jurisdiction: 'HT',
        document_type: 'all',
        status: 'available',
        source_count: 2,
        document_count: 2,
        indexed_chunk_count: 12,
        last_synced_at: new Date('2026-01-01T00:00:00Z'),
      }],
    });

    await expect(service.listCorpora('admin-1', { search: 'tous' })).resolves.toMatchObject({
      total: 1,
      items: [{ id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'available', documents: 2, indexStatus: 'indexed' }],
    });
  });

  it('applies corpus status filtering to the computed source status', async () => {
    listCorporaMock.mockResolvedValue({
      globalAvailable: true,
      corpora: [
        { id: 'available', label: 'Available', description: '', jurisdiction: 'HT', document_type: 'code', status: 'available', source_count: 1, document_count: 1, indexed_chunk_count: 2, last_synced_at: null },
        { id: 'empty', label: 'Empty', description: '', jurisdiction: 'HT', document_type: 'law', status: 'empty', source_count: 0, document_count: 0, indexed_chunk_count: 0, last_synced_at: null },
      ],
    });

    await expect(service.listCorpora('admin-1', { status: 'available' })).resolves.toMatchObject({
      total: 1,
      items: [{ id: 'available', status: 'available' }],
    });
  });

  it('propagates database errors instead of returning an empty success response', async () => {
    const builder = queryBuilder<UserEntity>([]);
    createUsersQueryBuilder.mockReturnValue(builder);
    jest.mocked(builder.getManyAndCount).mockRejectedValue(new Error('database unavailable'));

    await expect(service.listUsers('admin-1', {})).rejects.toThrow('database unavailable');
  });

  it('builds overview values from persisted user, analysis, source and time-series data', async () => {
    jest.mocked(dataSource.query)
      .mockResolvedValueOnce([{ activeUsers: '4', questions: '10', citations: '7', pendingReviews: '2' }])
      .mockResolvedValueOnce([{ day: '2026-11-28', value: '3' }]);
    await expect(service.getOverviewMetrics()).resolves.toEqual({
      activeUsers: 4, questions: 10, citationRate: 70, pendingReviews: 2,
      questionsPerDay: [{ day: '2026-11-28', value: 3 }],
    });
    expect(dataSource.query).toHaveBeenCalledTimes(2);
  });

  it('returns persisted analytics with a zero citation-safe empty chart', async () => {
    jest.mocked(dataSource.query)
      .mockResolvedValueOnce([{ day: '2026-11-28', value: '42' }])
      .mockResolvedValueOnce([{ label: 'fr', value: '5' }])
      .mockResolvedValueOnce([{ label: 'Code civil', value: '3' }]);
    await expect(service.getAnalyticsMetrics()).resolves.toEqual({
      latencyPerDay: [{ day: '2026-11-28', value: 42 }],
      questionsByLanguage: [{ label: 'fr', value: 5 }],
      questionsByDocument: [{ label: 'Code civil', value: 3 }],
    });
  });

  it('returns paginated persisted activity without exposing resource details', async () => {
    auditFindAndCount.mockResolvedValueOnce([[{
      actorId: 'admin-1', action: 'users.list', createdAt: new Date('2026-11-28T00:00:00Z'),
    }], 1]);
    await expect(service.listActivity('admin-1', { page: 2, pageSize: 10 })).resolves.toMatchObject({
      items: [{ actor: 'admin-1', action: 'users.list' }], total: 1, page: 2, pageSize: 10,
    });
    expect(auditFindAndCount).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }));
  });

  it('returns paginated audit detail and records the viewer', async () => {
    auditFindAndCount.mockResolvedValueOnce([[{
      id: 'log-1', actorId: 'admin-2', action: 'users.list', resourceType: 'users', resourceId: null,
      createdAt: new Date('2026-11-28T00:00:00Z'),
    }], 1]);
    await expect(service.listAuditLogs('admin-1', {})).resolves.toMatchObject({
      items: [{ id: 'log-1', actor: 'admin-2', resourceType: 'users' }], total: 1,
    });
    expect(auditInsert).toHaveBeenCalledWith({
      actorId: 'admin-1', action: 'audit-logs.list', resourceType: 'audit-logs', resourceId: null,
    });
  });
});
