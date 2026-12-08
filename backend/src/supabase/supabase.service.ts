
import { Injectable, Inject } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import configuration from '../config/configuration';

@Injectable()
export class SupabaseService {
  public readonly client: SupabaseClient;

  constructor(
    @Inject(configuration.KEY)
    private readonly config: ConfigType<typeof configuration>,
  ) {
    this.client = this.createIsolatedClient();
  }

  /**
   * A client that holds no one else's session. The shared `client` only verifies
   * tokens passed explicitly; any call that signs a user in (and so stores a
   * session in the client's memory) must use a fresh client, never the shared one.
   */
  createIsolatedClient(): SupabaseClient {
    return createClient(this.config.supabase.url, this.config.supabase.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
}
