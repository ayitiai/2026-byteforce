import { ForbiddenException } from '@nestjs/common';
import { MfaGuard } from './mfa.guard';
import { Reflector } from '@nestjs/core';

describe('MfaGuard', () => {
  const handler = () => undefined;
  const reflector = new Reflector();
  const guard = new MfaGuard(reflector);
  const context = (aal?: string) => ({
    getHandler: () => handler,
    getClass: () => class TestController {},
    switchToHttp: () => ({ getRequest: () => ({ user: { id: 'verified-user', aal } }) }),
  }) as never;

  it('does not require MFA when route metadata does not request AAL2', () => {
    expect(guard.canActivate(context('aal1'))).toBe(true);
  });

  it('allows a verified aal2 principal when the route requires it', () => {
    Reflect.defineMetadata('requireAal2', true, handler);
    expect(guard.canActivate(context('aal2'))).toBe(true);
  });

  it.each([undefined, 'aal1', 'invalid'])('rejects an absent or insufficient assurance level (%s)', (aal) => {
    Reflect.defineMetadata('requireAal2', true, handler);
    expect(() => guard.canActivate(context(aal))).toThrow(ForbiddenException);
  });
});
