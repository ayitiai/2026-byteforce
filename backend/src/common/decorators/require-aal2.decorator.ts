import { SetMetadata } from '@nestjs/common';

export const REQUIRE_AAL2_KEY = 'requireAal2';

/** Marks an endpoint as requiring a server-verified Supabase AAL2 claim. */
export const RequireAal2 = () => SetMetadata(REQUIRE_AAL2_KEY, true);
