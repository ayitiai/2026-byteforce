import {
  Logger,
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DataSource } from 'typeorm';
import { PublicApiService } from '../public-api/public-api.service';
import { LegalSource } from '../legal-source/entities/legal-source.entity';
import { LegalSourceType } from '../legal-source/enums/legal-source-type.enum';
import { UserEntity } from '../users/entities/user.entity';
import { AdminAuditLog } from './entities/admin-audit-log.entity';
import { AdminListQueryDto } from './dto/admin-list-query.dto';
import { AdminUserListQueryDto } from './dto/admin-user-list-query.dto';
import type {
  AdminLegalSourceSummary,
  AdminActivityItem,
  AdminAnalyticsMetrics,
  AdminAuditItem,
  AdminOverviewMetrics,
  AdminPage,
  AdminUserSummary,
} from './interfaces/admin-responses';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

const USER_SORT_COLUMNS: Record<string, string> = {
  id: 'user.id',
  email: 'user.email',
  createdAt: 'user.createdAt',
  firstName: 'user.firstName',
  lastName: 'user.lastName',
};

const SOURCE_SORT_COLUMNS: Record<string, string> = {
  id: 'source.id',
  title: 'source.title',
  createdAt: 'source.createdAt',
  sourceType: 'source.sourceType',
  verificationStatus: 'source.verificationStatus',
  domain: 'source.domain',
  inForce: 'source.inForce',
};

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly users: Repository<UserEntity>,
    @InjectRepository(LegalSource)
    private readonly legalSources: Repository<LegalSource>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogs: Repository<AdminAuditLog>,
    private readonly publicApi: PublicApiService,
    private readonly dataSource: DataSource,
  ) {}

  async listUsers(actorId: string, query: AdminUserListQueryDto): Promise<AdminPage<AdminUserSummary>> {
    const page = query.page ?? DEFAULT_PAGE;
    const pageSize = Math.min(query.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const order = query.order ?? 'DESC';
    const sortColumn = USER_SORT_COLUMNS[query.sort ?? 'createdAt'] ?? 'user.createdAt';
    const builder = this.users
      .createQueryBuilder('user')
      .select([
        'user.id',
        'user.firstName',
        'user.lastName',
        'user.email',
        'user.role',
        'user.createdAt',
        'user.status',
        'user.lastActive',
      ]);

    if (query.search?.trim()) {
      builder.andWhere(
        `LOWER(CONCAT(COALESCE(user.firstName, ''), ' ', COALESCE(user.lastName, ''), ' ', user.email)) LIKE :search`,
        { search: `%${query.search.trim().toLowerCase()}%` },
      );
    }
    if (query.role) {
      builder.andWhere('user.role = :role', { role: query.role });
    }
    if (query.status && ['active', 'invited', 'suspended'].includes(query.status)) {
      builder.andWhere('user.status = :status', { status: query.status });
    }

    const [users, total] = await builder
      .orderBy(sortColumn, order)
      .addOrderBy('user.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    const result = {
      items: users.map((user) => this.toAdminUserSummary(user)),
      total,
      page,
      pageSize,
    };
    await this.recordRead(actorId, 'users.list');
    return result;
  }

  async getUser(actorId: string, id: string): Promise<AdminUserSummary> {
    const user = await this.users
      .createQueryBuilder('user')
      .select([
        'user.id',
        'user.firstName',
        'user.lastName',
        'user.email',
        'user.role',
        'user.createdAt',
        'user.status',
        'user.lastActive',
      ])
      .where('user.id = :id', { id })
      .getOne();
    if (!user) throw new NotFoundException('User not found');
    const result = this.toAdminUserSummary(user);
    await this.recordRead(actorId, 'users.read', 'user', id);
    return result;
  }

  async listCorpora(actorId: string, query: AdminListQueryDto) {
    const { corpora } = await this.publicApi.listCorpora();
    const search = query.search?.trim().toLowerCase();
    let filtered = search
      ? corpora.filter((corpus) =>
          `${corpus.id} ${corpus.label} ${corpus.description}`.toLowerCase().includes(search),
        )
      : corpora;
    if (query.status) {
      filtered = filtered.filter((corpus) => corpus.status === query.status);
    }
    const page = query.page ?? DEFAULT_PAGE;
    const pageSize = Math.min(query.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const offset = (page - 1) * pageSize;
    const items = filtered.slice(offset, offset + pageSize).map((corpus) => ({
      id: corpus.id,
      label: corpus.label,
      description: corpus.description,
      status: corpus.status,
      sourceCount: corpus.source_count,
      documents: corpus.document_count,
      documentType: 'document_type' in corpus ? corpus.document_type : null,
      indexStatus: corpus.indexed_chunk_count > 0 ? 'indexed' : 'empty',
      lastSyncedAt: corpus.last_synced_at,
    }));
    await this.recordRead(actorId, 'corpora.list', 'corpus');
    return { items, total: filtered.length, page, pageSize };
  }

  async listLegalSources(
    actorId: string,
    query: AdminListQueryDto,
  ): Promise<AdminPage<AdminLegalSourceSummary>> {
    const page = query.page ?? DEFAULT_PAGE;
    const pageSize = Math.min(query.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const order = query.order ?? 'DESC';
    const sortColumn = SOURCE_SORT_COLUMNS[query.sort ?? 'createdAt'] ?? 'source.createdAt';
    const builder = this.legalSources.createQueryBuilder('source');

    if (query.search?.trim()) {
      builder.andWhere(
        '(LOWER(source.title) LIKE :search OR LOWER(COALESCE(source.version, \'\')) LIKE :search)',
        { search: `%${query.search.trim().toLowerCase()}%` },
      );
    }
    if (query.type) {
      const sourceType = Object.values(LegalSourceType).find(
        (value) => value.toLowerCase() === query.type?.toLowerCase(),
      );
      if (!sourceType) {
        await this.recordRead(actorId, 'legal-sources.list', 'legal-source');
        return { items: [], total: 0, page, pageSize };
      }
      builder.andWhere('source.sourceType = :sourceType', { sourceType });
    }
    if (query.verification === 'verified') {
      builder.andWhere('source.verificationStatus = :verified', { verified: 'validated' });
    } else if (query.verification === 'unverified') {
      builder.andWhere('source.verificationStatus != :verified', { verified: 'validated' });
    }

    const [sources, total] = await builder
      .orderBy(sortColumn, order)
      .addOrderBy('source.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    const result: AdminPage<AdminLegalSourceSummary> = {
      items: sources.map((source) => ({
        id: source.id,
        title: source.title,
        type: source.sourceType,
        version: source.version,
        verification: source.verificationStatus === 'validated' ? 'verified' : 'unverified',
        verifiedBy: source.verifiedBy,
        domain: source.domain,
        jurisdiction: source.jurisdiction,
        inForce: source.inForce,
        publishedAt: source.publishedAt,
        effectiveFrom: source.effectiveFrom,
      })),
      total,
      page,
      pageSize,
    };
    await this.recordRead(actorId, 'legal-sources.list', 'legal-source');
    return result;
  }

  async getOverviewMetrics(): Promise<AdminOverviewMetrics> {
    const [summary] = await this.dataSource.query<{
      activeUsers: number | string;
      questions: number | string;
      citations: number | string;
      pendingReviews: number | string;
    }[]>(`
      SELECT
        (SELECT COUNT(*)::int FROM public."user" WHERE "lastActive" >= NOW() - INTERVAL '30 days') AS "activeUsers",
        (SELECT COUNT(*)::int FROM public.legal_analysis WHERE "createdAt" >= NOW() - INTERVAL '30 days') AS questions,
        (SELECT COUNT(*)::int FROM public.legal_analysis
          WHERE "createdAt" >= NOW() - INTERVAL '30 days' AND jsonb_array_length("sources") > 0) AS citations,
        (SELECT COUNT(*)::int FROM public.legal_source WHERE "verificationStatus" = 'pending') AS "pendingReviews"
    `);
    const daily = await this.dataSource.query<{ day: string; value: number | string }[]>(`
      SELECT TO_CHAR(days.day, 'YYYY-MM-DD') AS day, COUNT(analysis.id)::int AS value
      FROM generate_series((CURRENT_DATE - INTERVAL '29 days')::date, CURRENT_DATE, INTERVAL '1 day') days(day)
      LEFT JOIN public.legal_analysis analysis
        ON analysis."createdAt" >= days.day AND analysis."createdAt" < days.day + INTERVAL '1 day'
      GROUP BY days.day ORDER BY days.day
    `);
    const questions = Number(summary.questions);
    return {
      activeUsers: Number(summary.activeUsers),
      questions,
      citationRate: questions ? Math.round((Number(summary.citations) / questions) * 100) : 0,
      pendingReviews: Number(summary.pendingReviews),
      questionsPerDay: daily.map((row) => ({ day: row.day, value: Number(row.value) })),
    };
  }

  async getAnalyticsMetrics(): Promise<AdminAnalyticsMetrics> {
    const latency = await this.dataSource.query<{ day: string; value: number | string | null }[]>(`
      SELECT TO_CHAR(DATE_TRUNC('day', "createdAt"), 'YYYY-MM-DD') AS day,
        ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP
          (ORDER BY EXTRACT(EPOCH FROM ("fin_traitement" - "debut_traitement")) * 1000))::numeric)::int AS value
      FROM public.legal_analysis
      WHERE "createdAt" >= NOW() - INTERVAL '30 days'
        AND "debut_traitement" IS NOT NULL AND "fin_traitement" IS NOT NULL
      GROUP BY DATE_TRUNC('day', "createdAt") ORDER BY DATE_TRUNC('day', "createdAt")
    `);
    const languages = await this.dataSource.query<{ label: string; value: number | string }[]>(`
      SELECT COALESCE(case_record.language, 'unknown') AS label, COUNT(*)::int AS value
      FROM public.legal_analysis analysis
      JOIN public.legal_case case_record ON case_record.id = analysis."legalCaseId"
      WHERE analysis."createdAt" >= NOW() - INTERVAL '30 days'
      GROUP BY case_record.language ORDER BY value DESC
    `);
    const documents = await this.dataSource.query<{ label: string; value: number | string }[]>(`
      SELECT COALESCE(source_item->>'titre', 'Source sans titre') AS label, COUNT(*)::int AS value
      FROM public.legal_analysis analysis
      CROSS JOIN LATERAL jsonb_array_elements(COALESCE(analysis.sources, '[]'::jsonb)) source_item
      WHERE analysis."createdAt" >= NOW() - INTERVAL '30 days'
      GROUP BY COALESCE(source_item->>'titre', 'Source sans titre') ORDER BY value DESC LIMIT 20
    `);
    return {
      latencyPerDay: latency.map((row) => ({ day: row.day, value: Number(row.value ?? 0) })),
      questionsByLanguage: languages.map((row) => ({ label: row.label, value: Number(row.value) })),
      questionsByDocument: documents.map((row) => ({ label: row.label, value: Number(row.value) })),
    };
  }

  async listActivity(actorId: string, query: AdminListQueryDto): Promise<AdminPage<AdminActivityItem>> {
    return this.readAuditPage(actorId, 'activity.list', query, false);
  }

  async listAuditLogs(actorId: string, query: AdminListQueryDto): Promise<AdminPage<AdminAuditItem>> {
    return this.readAuditPage(actorId, 'audit-logs.list', query, true);
  }

  private async readAuditPage<T extends AdminActivityItem>(
    actorId: string,
    action: string,
    query: AdminListQueryDto,
    includeDetails: boolean,
  ): Promise<AdminPage<T>> {
    const page = query.page ?? DEFAULT_PAGE;
    const pageSize = Math.min(query.pageSize ?? DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE);
    const [rows, total] = await this.auditLogs.findAndCount({
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: includeDetails,
        actorId: true,
        action: true,
        resourceType: includeDetails,
        resourceId: includeDetails,
        createdAt: true,
      },
    });
    const items = rows.map((row) => (includeDetails
      ? { id: row.id, actor: row.actorId, action: row.action, resourceType: row.resourceType,
          resourceId: row.resourceId, createdAt: row.createdAt }
      : { actor: row.actorId, action: row.action, createdAt: row.createdAt })) as T[];
    await this.recordRead(actorId, action);
    return { items, total, page, pageSize };
  }

  private async recordRead(
    actorId: string,
    action: string,
    resourceType = action.split('.')[0],
    resourceId: string | null = null,
  ): Promise<void> {
    await this.auditLogs.insert({ actorId, action, resourceType, resourceId });
    this.logger.log(JSON.stringify({
      event: 'admin.read',
      actorId,
      action,
      resourceType,
      ...(resourceId ? { resourceId } : {}),
      occurredAt: new Date().toISOString(),
    }));
  }

  private toAdminUserSummary(user: UserEntity): AdminUserSummary {
    return {
      id: user.id,
      name: [user.firstName, user.lastName].filter(Boolean).join(' '),
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      lastActive: user.lastActive,
    };
  }
}
