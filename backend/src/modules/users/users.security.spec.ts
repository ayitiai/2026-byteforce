import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthGuard } from '../../common/guard/auth.guard';
import { RolesGuard } from '../../common/guard/roles.guard';
import { MfaGuard } from '../../common/guard/mfa.guard';
import { PermissionsGuard } from '../../common/guard/permissions.guard';
import { AuthService } from '../auth/auth.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController administrative HTTP authorization', () => {
  let app: INestApplication;
  const userId = 'd6f6c3c4-2da9-43ba-bbde-4c3dafadd5da';
  const users = { findAll: jest.fn(), findById: jest.fn(), remove: jest.fn(), updateProfile: jest.fn() };
  const identities: Record<string, object> = {
    'admin-aal1': { id: 'a1', app_metadata: { role: 'admin' }, aal: 'aal1' },
    'admin-aal2': { id: 'a1', app_metadata: { role: 'admin', permissions: ['users:list', 'users:read', 'users:delete'] }, aal: 'aal2' },
    'member-aal2': { id: 'u1', app_metadata: { role: 'member', permissions: ['users:list', 'users:read', 'users:delete'] }, aal: 'aal2' },
    'no-role-aal2': { id: 'u2', app_metadata: { permissions: ['users:list', 'users:read', 'users:delete'] }, aal: 'aal2' },
    'admin-no-permission': { id: 'a1', app_metadata: { role: 'admin' }, aal: 'aal2' },
  };
  const auth = { validateToken: jest.fn(async (token: string) => {
    if (!identities[token]) throw new Error('expired or invalid');
    return identities[token];
  }) };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: users },
        { provide: AuthService, useValue: auth },
        AuthGuard, RolesGuard, MfaGuard, PermissionsGuard,
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  beforeEach(() => { jest.clearAllMocks(); users.findAll.mockResolvedValue([]); users.findById.mockResolvedValue({ id: userId }); users.remove.mockResolvedValue(undefined); });
  afterAll(async () => app.close());

  it('rejects absent, invalid and expired tokens at the HTTP boundary', async () => {
    await request(app.getHttpServer()).get('/users').expect(401);
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer invalid').expect(401);
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer expired').expect(401);
  });
  it('rejects aal1 administrators, standard users at aal2, and admins without operation permission', async () => {
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer admin-aal1').expect(403);
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer member-aal2').expect(403);
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer no-role-aal2').expect(403);
    await request(app.getHttpServer()).get('/users').set('Authorization', 'Bearer admin-no-permission').expect(403);
  });
  it('allows an aal2 admin with the operation permission through direct API requests', async () => {
    const token = 'Bearer admin-aal2';
    await request(app.getHttpServer()).get('/users').set('Authorization', token).expect(200, []);
    await request(app.getHttpServer()).get(`/users/${userId}`).set('Authorization', token).expect(200);
    await request(app.getHttpServer()).delete(`/users/${userId}`).set('Authorization', token).expect(200);
    expect(users.findAll).toHaveBeenCalledTimes(1);
    expect(users.findById).toHaveBeenCalledWith(userId);
    expect(users.remove).toHaveBeenCalledWith(userId);
  });
});
