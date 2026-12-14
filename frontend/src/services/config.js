import { resolveApiBaseUrl } from './apiBaseUrl.js'

// Each variable is read on its own (import.meta.env.VITE_X): Vite then inlines
// only that value. Reading the whole import.meta.env object would copy every
// exposed variable into the bundle (on Vercel: commit message, author, deployment id).

// The check lives in a pure module so vite.config.js can run it at build time too.
export { resolveApiBaseUrl }

// VITE_API_URL is the former name, still read for existing local setups.
export const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL, { isProduction: import.meta.env.PROD })

/**
 * Simulated responses are opt-in and never allowed in a production build:
 * a missing, misspelled or leftover variable can never expose demo answers to
 * the public. `true` is the only accepted value.
 */
export function resolveUseMocks(value, isProduction) {
  return value === 'true' && !isProduction
}

export const USE_MOCKS = resolveUseMocks(import.meta.env.VITE_USE_MOCKS, import.meta.env.PROD)

if (import.meta.env.VITE_USE_MOCKS === 'true' && import.meta.env.PROD) {
  console.error(
    '[JuriPredict] VITE_USE_MOCKS=true est ignoré en production : les réponses simulées sont désactivées.',
  )
}

export const VOICE_ENABLED = import.meta.env.VITE_VOICE_ENABLED === 'true'

// Jurisdictions whose documents are integrated in the corpus.
export const AVAILABLE_JURISDICTIONS = (import.meta.env.VITE_AVAILABLE_JURISDICTIONS ?? 'HT')
  .split(',')
  .map((code) => code.trim().toUpperCase())
  .filter(Boolean)

// Answer engines deployed by the backend: one RAG per language (French,
// Haitian Creole) and the pre-trained model without retrieval.
export const AVAILABLE_ENGINES = (import.meta.env.VITE_AVAILABLE_ENGINES ?? 'rag-fr,rag-ht,pretrained')
  .split(',')
  .map((id) => id.trim().toLowerCase())
  .filter(Boolean)

// Legal corpora the deployment declares searchable (lib/corpora.js). The
// discovery endpoint GET /api/v1/corpora overrides this list when it answers.
// Default: only the cross-corpus search, which is what POST /answers already does.
export const AVAILABLE_CORPORA = (import.meta.env.VITE_AVAILABLE_CORPORA ?? 'GLOBAL_MULTI_CORPUS_RAG')
  .split(',')
  .map((id) => id.trim().toUpperCase())
  .filter(Boolean)

// Supabase Auth (Partie 1). The anon key is public by design; access rules are
// enforced server-side (Row Level Security). Auth stays disabled without both.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

// Control Center: administrators must use a second factor unless explicitly disabled.
export const ADMIN_REQUIRE_MFA = import.meta.env.VITE_ADMIN_REQUIRE_MFA !== 'false'

// Support page (/support). There is no email-sending API: the form prepares the
// message in the visitor's own mail app, sent to the professional mailbox
// support@juripredictai.com (live since 2026-12-14). Set VITE_SUPPORT_EMAIL_ACTIVE
// to 'false' to hide the address and form again (the page then points to the
// social accounts).
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL ?? '').trim() || 'support@juripredictai.com'
export const SUPPORT_EMAIL_ACTIVE = import.meta.env.VITE_SUPPORT_EMAIL_ACTIVE !== 'false'

// Answer notices (demo badge, "non vérifiée" badges, warnings, limitations,
// partial / no-source notices, French original under a Kreyòl translation, warnings
// read aloud). Shown by default (owner's decision, 2026-12-10); only the exact
// string 'false' hides them. The data stays in the answers and the exports.
export const SHOW_ANSWER_NOTICES = import.meta.env.VITE_SHOW_ANSWER_NOTICES !== 'false'
