/**
 * Number of reverse-proxy hops to trust for the client IP (X-Forwarded-For).
 * Only a small positive integer is accepted: `true` or a list would let a client
 * spoof its IP with its own X-Forwarded-For header and escape the rate limits.
 */
export function trustProxyHops(value: string | undefined): number {
  const hops = Number((value ?? '').trim());
  return Number.isInteger(hops) && hops > 0 && hops <= 5 ? hops : 0;
}

/**
 * The OpenAPI page lists every route and DTO. It is served in local development
 * and tests by default, never in production, and elsewhere (staging, demo) only
 * with SWAGGER_ENABLED=true.
 */
export function swaggerEnabled(env: Record<string, string | undefined>): boolean {
  if (env.NODE_ENV === 'production') return false;
  if (env.SWAGGER_ENABLED !== undefined) return env.SWAGGER_ENABLED === 'true';
  return env.NODE_ENV === undefined || env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
}
