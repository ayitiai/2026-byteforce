import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js'

// Profile answered before a Google sign-up, applied after the OAuth redirect.
const PENDING_PROFILE_KEY = 'juripredict.pendingProfile'

export function isAuthConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

export const AUTH_NOT_CONFIGURED =
  'La connexion n’est pas encore activée sur ce site : aucune information n’a été envoyée ni enregistrée.'

let clientPromise = null

// Loaded on demand so the Supabase library stays out of the main bundle.
async function getClient() {
  if (!isAuthConfigured()) throw new Error(AUTH_NOT_CONFIGURED)
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true },
    }),
  )
  return clientPromise
}

const MESSAGES = [
  [/invalid login credentials/i, 'Courriel ou mot de passe incorrect.'],
  [/email not confirmed/i, 'Confirmez d’abord votre adresse à l’aide du lien reçu par courriel.'],
  // Checked before the generic "already exists": a duplicate MFA factor is not a duplicate account.
  [/factor|friendly name/i, 'La double authentification n’a pas pu être préparée. Rechargez la page pour recommencer.'],
  [/already registered|already exists/i, 'Un compte existe déjà avec ce courriel. Connectez-vous plutôt.'],
  [/password should be at least/i, 'Le mot de passe est trop court.'],
  [/rate limit|too many/i, 'Trop de tentatives. Patientez quelques minutes avant de réessayer.'],
  [/provider is not enabled|unsupported provider/i, 'Ce mode de connexion n’est pas encore activé sur le serveur.'],
  [/failed to fetch|network/i, 'Impossible de joindre le service de connexion. Vérifiez votre connexion internet.'],
]

function toFrenchError(error) {
  const message = error?.message ?? ''
  const match = MESSAGES.find(([pattern]) => pattern.test(message))
  return new Error(match ? match[1] : 'La connexion a échoué. Réessayez dans un instant.')
}

function callbackUrl(next) {
  const url = new URL('/auth/callback', window.location.origin)
  if (next) url.searchParams.set('next', next)
  return url.toString()
}

/**
 * Redirects to Google. For a sign-up, the profile answered on our form is kept
 * in sessionStorage and saved to the account after the redirect.
 */
export async function signInWithGoogle({ next = '/assistant', profile } = {}) {
  const supabase = await getClient()
  if (profile) sessionStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(profile))
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callbackUrl(next) },
  })
  if (error) {
    sessionStorage.removeItem(PENDING_PROFILE_KEY)
    throw toFrenchError(error)
  }
}

export async function signInWithGithub({ next = '/assistant' } = {}) {
  const supabase = await getClient()
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo: callbackUrl(next) },
  })
  if (error) throw toFrenchError(error)
}

export async function signInWithPassword({ email, password }) {
  const supabase = await getClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw toFrenchError(error)
  return data.user
}

/** Returns { needsConfirmation } — true when Supabase sends a confirmation email first. */
export async function signUpWithPassword({ email, password, profile }) {
  const supabase = await getClient()
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { profile }, emailRedirectTo: callbackUrl('/assistant') },
  })
  if (error) throw toFrenchError(error)
  return { user: data.user, needsConfirmation: !data.session }
}

/** Called on /auth/callback: confirms the session and saves a pending sign-up profile. */
export async function completeSignIn() {
  const supabase = await getClient()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw toFrenchError(error)
  if (!data.session) throw new Error('La connexion n’a pas abouti. Recommencez depuis la page de connexion.')

  const pending = sessionStorage.getItem(PENDING_PROFILE_KEY)
  if (pending) {
    sessionStorage.removeItem(PENDING_PROFILE_KEY)
    const { error: updateError } = await supabase.auth.updateUser({ data: { profile: JSON.parse(pending) } })
    if (updateError) throw toFrenchError(updateError)
  }
  return data.session.user
}

export async function signOut() {
  const supabase = await getClient()
  const { error } = await supabase.auth.signOut()
  if (error) throw toFrenchError(error)
}

/** Drops a sign-up profile that was filled in but never applied to an account. */
export function clearPendingProfile() {
  sessionStorage.removeItem(PENDING_PROFILE_KEY)
}

/** Subscribes to session changes; returns an unsubscribe function. No-op when auth is off. */
export function watchSession(callback) {
  if (!isAuthConfigured()) return () => {}
  let subscription = null
  let cancelled = false
  getClient().then((supabase) => {
    if (cancelled) return
    supabase.auth.getSession().then(({ data }) => !cancelled && callback(data.session?.user ?? null))
    subscription = supabase.auth.onAuthStateChange((_event, session) => callback(session?.user ?? null)).data.subscription
  })
  return () => {
    cancelled = true
    subscription?.unsubscribe()
  }
}

/** Current access token for API calls, or null when signed out or auth is off. */
export async function getAccessToken() {
  if (!isAuthConfigured()) return null
  const supabase = await getClient()
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session) return null
  const expiresAt = data.session.expires_at
  if (expiresAt && expiresAt <= Math.floor(Date.now() / 1000) + 30) {
    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession()
    return refreshError ? null : refreshed.session?.access_token ?? null
  }
  return data.session.access_token
}

/** Whether the session already passed a second factor, and whether one is enrolled. */
export async function getMfaStatus() {
  const supabase = await getClient()
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) throw toFrenchError(error)
  return { verified: data.currentLevel === 'aal2', enrolled: data.nextLevel === 'aal2' }
}

let pendingEnrollment = null

/**
 * Starts a TOTP enrollment; returns the factor id and the QR code to scan.
 * Concurrent calls (React StrictMode runs effects twice in development) share
 * one enrollment instead of racing into a duplicate-factor error.
 */
export function enrollTotp() {
  pendingEnrollment ??= startTotpEnrollment().finally(() => {
    pendingEnrollment = null
  })
  return pendingEnrollment
}

async function startTotpEnrollment() {
  const supabase = await getClient()
  // An unverified factor left by an abandoned attempt blocks a new enrollment.
  // Only unverified TOTP factors are removed; a verified factor is never touched.
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors()
  if (listError) throw toFrenchError(listError)
  const stale = (factors?.all ?? []).filter((factor) => factor.factor_type === 'totp' && factor.status === 'unverified')
  for (const factor of stale) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    if (error) throw toFrenchError(error)
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `JuriPredict ${new Date().toISOString()}`,
  })
  if (error) throw toFrenchError(error)
  return { factorId: data.id, qrCode: data.totp.qr_code }
}

export async function verifyTotp({ factorId, code }) {
  const supabase = await getClient()
  let id = factorId
  if (!id) {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) throw toFrenchError(error)
    id = data.totp[0]?.id
  }
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code })
  if (error) throw new Error('Code incorrect ou expiré.')
}
