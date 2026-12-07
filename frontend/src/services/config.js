const env = import.meta.env

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

export function resolveApiBaseUrl(value, { isProduction = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) {
    if (isProduction) throw new Error('VITE_API_BASE_URL must be configured for production.')
    return 'http://localhost:3000'
  }
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new Error('VITE_API_BASE_URL must be a valid absolute URL.')
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must use HTTPS and must not contain credentials, a query, or a fragment.')
  }
  const isLocal = LOCAL_HOSTS.has(url.hostname.toLowerCase())
  const isIpLiteral = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) || /^\[.*\]$/.test(url.hostname)
  if (isProduction && (isLocal || isIpLiteral)) {
    throw new Error('VITE_API_BASE_URL must use the configured backend hostname in production.')
  }
  if (url.protocol !== 'https:' && (isProduction || !isLocal)) {
    throw new Error('VITE_API_BASE_URL must use HTTPS outside local development.')
  }
  if (isProduction && url.port && url.port !== '443') {
    throw new Error('VITE_API_BASE_URL may only use the standard HTTPS port in production.')
  }
  return url.toString().replace(/\/+$/, '')
}

// VITE_API_URL is the former name, still read for existing local setups.
export const API_BASE_URL = resolveApiBaseUrl(env.VITE_API_BASE_URL ?? env.VITE_API_URL, { isProduction: env.PROD })

/**
 * Simulated responses are opt-in and never allowed in a production build:
 * a missing, misspelled or leftover variable can never expose demo answers to
 * the public. `true` is the only accepted value.
 */
export function resolveUseMocks(value, isProduction) {
  return value === 'true' && !isProduction
}

export const USE_MOCKS = resolveUseMocks(env.VITE_USE_MOCKS, env.PROD)

if (env.VITE_USE_MOCKS === 'true' && env.PROD) {
  console.error(
    '[JuriPredict] VITE_USE_MOCKS=true est ignoré en production : les réponses simulées sont désactivées.',
  )
}

export const VOICE_ENABLED = env.VITE_VOICE_ENABLED === 'true'

// Jurisdictions whose documents are integrated in the corpus.
export const AVAILABLE_JURISDICTIONS = (env.VITE_AVAILABLE_JURISDICTIONS ?? 'HT')
  .split(',')
  .map((code) => code.trim().toUpperCase())
  .filter(Boolean)

// Answer engines deployed by the backend: one RAG per language (French,
// Haitian Creole) and the pre-trained model without retrieval.
export const AVAILABLE_ENGINES = (env.VITE_AVAILABLE_ENGINES ?? 'rag-fr,rag-ht,pretrained')
  .split(',')
  .map((id) => id.trim().toLowerCase())
  .filter(Boolean)

// Legal corpora the deployment declares searchable (lib/corpora.js). The
// discovery endpoint GET /api/v1/corpora overrides this list when it answers.
// Default: only the cross-corpus search, which is what POST /answers already does.
export const AVAILABLE_CORPORA = (env.VITE_AVAILABLE_CORPORA ?? 'GLOBAL_MULTI_CORPUS_RAG')
  .split(',')
  .map((id) => id.trim().toUpperCase())
  .filter(Boolean)

// Supabase Auth (Partie 1). The anon key is public by design; access rules are
// enforced server-side (Row Level Security). Auth stays disabled without both.
export const SUPABASE_URL = env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY ?? ''

// Control Center: administrators must use a second factor unless explicitly disabled.
export const ADMIN_REQUIRE_MFA = env.VITE_ADMIN_REQUIRE_MFA !== 'false'

// Support page (/support). There is no email-sending API: the form prepares the
// message in the visitor's own mail app. Until the mailbox is live, the page says
// so and points to the social accounts (set VITE_SUPPORT_EMAIL_ACTIVE='true' then).
export const SUPPORT_EMAIL = (env.VITE_SUPPORT_EMAIL ?? '').trim() || 'support@juripredictai.com'
export const SUPPORT_EMAIL_ACTIVE = env.VITE_SUPPORT_EMAIL_ACTIVE === 'true'
