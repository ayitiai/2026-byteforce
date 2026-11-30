import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_AAL2_KEY } from '../decorators/require-aal2.decorator';
import type { AuthenticatedUser } from '../../modules/auth/interface/authenticated.interface';

/** Enforces Supabase's verified authentication assurance level on sensitive routes. */
@Injectable()
export class MfaGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<boolean>(REQUIRE_AAL2_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    if (request.user?.aal !== 'aal2') {
      throw new ForbiddenException('A second authentication factor is required');
    }
    return true;
  }
}
