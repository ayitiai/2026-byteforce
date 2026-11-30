import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from './auth.guard';

describe('AuthGuard (Supabase Auth)', () => {
  const authService = { validateToken: jest.fn() };
  const guard = new AuthGuard(authService as never);
  const context = (authorization?: string) => ({
    switchToHttp: () => ({ getRequest: () => ({ headers: { authorization } }) }),
  }) as never;

  beforeEach(() => jest.resetAllMocks());

  it('accepts a verified Supabase user and maps only trusted identity claims', async () => {
    authService.validateToken.mockResolvedValue({ id: 'user-1', email: 'u@test.local', app_metadata: { roles: ['member'] } });
    const req: any = { headers: { authorization: 'Bearer valid-token' } };
    await guard.canActivate({ switchToHttp: () => ({ getRequest: () => req }) } as never);
    expect(req.user).toEqual({ id: 'user-1', email: 'u@test.local', roles: ['member'], aal: undefined, permissions: [] });
  });

  it('maps the trusted singular role claim used by the Frontend and ignores user metadata', async () => {
    authService.validateToken.mockResolvedValue({
      id: 'admin-1',
      app_metadata: { role: 'admin' },
      user_metadata: { role: 'admin', roles: ['admin'] },
    });
    const req: any = { headers: { authorization: 'Bearer valid-token' } };
    await guard.canActivate({ switchToHttp: () => ({ getRequest: () => req }) } as never);
    expect(req.user).toEqual({ id: 'admin-1', email: undefined, roles: ['admin'], aal: undefined, permissions: [] });
  });

  it.each(['Bearer', 'Bearer ', 'Bearer token extra', 'Basic token'])('rejects malformed authorization header %s', async (header) => {
    await expect(guard.canActivate(context(header))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(authService.validateToken).not.toHaveBeenCalled();
  });

  it.each(['expired', 'bad-signature', 'missing-user'])('rejects Supabase token verification failure (%s)', async (token) => {
    authService.validateToken.mockRejectedValue(new Error(token));
    await expect(guard.canActivate(context(`Bearer ${token}`))).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
