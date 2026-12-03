import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../auth/auth.service';
import { AuthGuard } from '../../common/guard/auth.guard';
import { MfaGuard } from '../../common/guard/mfa.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminRagService } from './admin-rag.service';

describe('AdminController authentication and authorization', () => {
  let app: INestApplication;
  const adminService = {
    listUsers: jest.fn(),
    getUser: jest.fn(),
    listCorpora: jest.fn(),
    listLegalSources: jest.fn(),
    getOverviewMetrics: jest.fn(),
    getAnalyticsMetrics: jest.fn(),
    listActivity: jest.fn(),
    listAuditLogs: jest.fn(),
  };
  const identities: Record<string, object> = {
    'admin-aal2': {
      id: 'admin-1',
      app_metadata: {
        role: 'admin',
        permissions: ['users:read', 'datasets:read', 'legal:read', 'dashboard:read', 'security:read'],
      },
      aal: 'aal2',
    },
    'admin-aal1': {
      id: 'admin-1',
      app_metadata: { role: 'admin', permissions: ['users:read', 'datasets:read', 'legal:read', 'dashboard:read', 'security:read'] },
      aal: 'aal1',
    },
    'member-aal2': {
      id: 'member-1',
      app_metadata: { role: 'member', permissions: ['users:read', 'dashboard:read', 'security:read'] },
      aal: 'aal2',
    },
    'admin-no-permission': {
      id: 'admin-1',
      app_metadata: { role: 'admin', permissions: [] },
      aal: 'aal2',
    },
  };
  const authService = {
    validateToken: jest.fn(async (token: string) => {
      const identity = identities[token];
      if (!identity) throw new Error('Invalid token');
      return identity;
    }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        { provide: AdminService, useValue: adminService },
        { provide: AdminRagService, useValue: {} },
        { provide: AuthService, useValue: authService },
        AuthGuard,
        RolesGuard,
        PermissionsGuard,
        MfaGuard,
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }));
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    adminService.listUsers.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25 });
    adminService.getUser.mockResolvedValue({ id: '00000000-0000-4000-8000-000000000001' });
    adminService.listCorpora.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25 });
    adminService.listLegalSources.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25 });
    adminService.getOverviewMetrics.mockResolvedValue({ activeUsers: 0, questions: 0, citationRate: 0, pendingReviews: 0, questionsPerDay: [] });
    adminService.getAnalyticsMetrics.mockResolvedValue({ latencyPerDay: [], questionsByLanguage: [], questionsByDocument: [] });
    adminService.listActivity.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25 });
    adminService.listAuditLogs.mockResolvedValue({ items: [], total: 0, page: 1, pageSize: 25 });
  });

  afterAll(async () => app.close());

  it('rejects requests without a valid token', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/users').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer expired-token').expect(401);
  });

  it('rejects standard users, missing permissions, and AAL1 for PII user reads', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer member-aal2').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer admin-no-permission').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/users')
      .set('Authorization', 'Bearer admin-aal1').expect(403);
    expect(adminService.listUsers).not.toHaveBeenCalled();
  });

  it('allows an authorized AAL2 administrator and validates pagination', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/users?page=2&pageSize=10')
      .set('Authorization', 'Bearer admin-aal2')
      .expect(200, { items: [], total: 0, page: 1, pageSize: 25 });
    expect(adminService.listUsers).toHaveBeenCalledWith(
      'admin-1',
      expect.objectContaining({ page: 2, pageSize: 10 }),
    );

    await request(app.getHttpServer()).get('/api/v1/admin/users?pageSize=101')
      .set('Authorization', 'Bearer admin-aal2').expect(400);
    await request(app.getHttpServer()).get('/api/v1/admin/users?status=approved')
      .set('Authorization', 'Bearer admin-aal2').expect(400);
  });

  it('rejects malformed UUIDs and forwards allowed corpus reads', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/users/not-a-uuid')
      .set('Authorization', 'Bearer admin-aal2').expect(400);
    await request(app.getHttpServer()).get('/api/v1/admin/corpora')
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    expect(adminService.listCorpora).toHaveBeenCalled();
  });

  it('allows AAL1 for authorized low-risk corpus and legal-source reads', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/corpora')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/legal-sources')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
  });

  it('allows dashboard reads to authorized roles and rejects standard users or missing permission', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/metrics/overview')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/metrics/analytics')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/activity?page=1&pageSize=10')
      .set('Authorization', 'Bearer admin-aal1').expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/metrics/overview')
      .set('Authorization', 'Bearer member-aal2').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/activity')
      .set('Authorization', 'Bearer member-aal2').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/metrics/overview')
      .set('Authorization', 'Bearer admin-no-permission').expect(403);
  });

  it('requires an AAL2 admin with security:read for the audit log endpoint', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs')
      .set('Authorization', 'Bearer admin-aal1').expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs')
      .set('Authorization', 'Bearer admin-aal2').expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/audit-logs')
      .set('Authorization', 'Bearer member-aal2').expect(403);
  });

  it('does not expose a role mutation endpoint', async () => {
    await request(app.getHttpServer()).patch('/api/v1/admin/users/user-2/role')
      .set('Authorization', 'Bearer admin-aal2')
      .send({ role: 'admin' }).expect(404);
    expect(adminService).not.toHaveProperty('changeRole');
  });
});
