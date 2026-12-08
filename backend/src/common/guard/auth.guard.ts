import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException
} from "@nestjs/common";
import { Request } from "express";
import { AuthService } from "../../modules/auth/auth.service";
import { AuthenticatedUser } from "../../modules/auth/interface/authenticated.interface"; 
@Injectable()
export class AuthGuard implements CanActivate{
    constructor(private readonly authService: AuthService){}

    async canActivate(context: ExecutionContext):Promise<boolean>{
        const request = context.switchToHttp().getRequest<Request>();
        const authorization = request.headers.authorization;
        if(!authorization || !/^Bearer\s+\S+$/i.test(authorization)){
         throw new UnauthorizedException(`Missing access token`);
        }

      const token = authorization.slice(7).trim();

    try {
      const supabaseUser = await this.authService.validateToken(token);

      const user: AuthenticatedUser = {
        id: supabaseUser.id,
        email: supabaseUser.email,
        roles: Array.isArray(supabaseUser.app_metadata?.roles)
          ? supabaseUser.app_metadata.roles.filter((role): role is string => typeof role === 'string')
          : typeof supabaseUser.app_metadata?.role === 'string'
            ? [supabaseUser.app_metadata.role]
            : [],
        aal: typeof supabaseUser.aal === 'string' ? supabaseUser.aal : undefined,
        permissions: Array.isArray(supabaseUser.app_metadata?.permissions)
          ? supabaseUser.app_metadata.permissions.filter((permission): permission is string => typeof permission === 'string')
          : [],
      };

      (request as Request & { user?: AuthenticatedUser }).user = user;

      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    }

}
