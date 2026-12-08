
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';
import type { User as SupabaseUser } from '@supabase/supabase-js';

@Injectable()
export class AuthService {
  constructor(
    private readonly supabase: SupabaseService,
  ) {}

  // Inscription
  async signUp(email: string, password: string) {
    // A fresh client: the session it receives must never stay on the shared client.
    const { data, error } =
      await this.supabase.createIsolatedClient().auth.signUp({
        email,
        password,
      });

    if (error) {
      throw new UnauthorizedException('Identifiants ou email invalides');
    }

    return data;
  }

  // Connexion
  async login(email: string, password: string) {
    // A fresh client: the session it receives must never stay on the shared client.
    const { data, error } =
      await this.supabase.createIsolatedClient().auth.signInWithPassword({
        email,
        password,
      });

    if (error) {
      throw new UnauthorizedException('Identifiants ou email invalides');
    }

    return data;
  }

  // Vérification du token
  async validateToken(accessToken: string): Promise<SupabaseUser & { aal?: string }> {
    const [{ data, error }, { data: claimsData, error: claimsError }] = await Promise.all([
      this.supabase.client.auth.getUser(accessToken),
      this.supabase.client.auth.getClaims(accessToken),
    ]);

    if (error || !data.user || claimsError || !claimsData?.claims || claimsData.claims.sub !== data.user.id) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // `getClaims` verifies the JWT signature and expiry before `aal` is trusted.
    return {
      ...data.user,
      aal: typeof claimsData.claims.aal === 'string' ? claimsData.claims.aal : undefined,
    };
  }
}
