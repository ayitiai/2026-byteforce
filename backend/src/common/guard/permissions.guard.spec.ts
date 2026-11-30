import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';

describe('PermissionsGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new PermissionsGuard(reflector as unknown as Reflector);
  const context = (permissions: string[]) => ({
    getHandler: () => ({}), getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1', permissions } }) }),
  }) as never;
  beforeEach(() => jest.clearAllMocks());

  it('requires every declared operation permission', () => {
    reflector.getAllAndOverride.mockReturnValue(['users:read']);
    expect(guard.canActivate(context(['users:read', 'users:delete']))).toBe(true);
    expect(() => guard.canActivate(context([]))).toThrow(ForbiddenException);
  });
  it('allows routes without declared operation permissions', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    expect(guard.canActivate(context([]))).toBe(true);
  });
});
