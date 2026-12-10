import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = {
  signInWithOAuth: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  getSession: vi.fn(),
  updateUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  signOut: vi.fn(),
}
const authListeners = []
const mfa = { listFactors: vi.fn(), unenroll: vi.fn(), enroll: vi.fn() }

vi.mock('./config.js', () => ({ SUPABASE_URL: 'https://projet.supabase.co', SUPABASE_ANON_KEY: 'cle-publique' }))
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ auth: { ...auth, mfa, onAuthStateChange: (listener) => { authListeners.push(listener); return { data: { subscription: { unsubscribe() {} } } } } } })) }))

const { completeSignIn, enrollTotp, isPasswordRecovery, requestPasswordReset, signInWithGithub, signInWithGoogle, signInWithPassword, signUpWithPassword, updatePassword } = await import('./auth.js')

beforeEach(() => {
  Object.values(auth).forEach((fn) => fn.mockReset())
  Object.values(mfa).forEach((fn) => fn.mockReset())
  sessionStorage.clear()
})

describe('auth service (Supabase)', () => {
  it('keeps the sign-up profile for GitHub too, and drops it when sign-in cannot start', async () => {
    auth.signInWithOAuth.mockResolvedValueOnce({ error: null })
    await signInWithGithub({ profile: { account_type: 'citizen' } })
    expect(JSON.parse(sessionStorage.getItem('juripredict.pendingProfile'))).toEqual({ account_type: 'citizen' })
    auth.signInWithOAuth.mockResolvedValueOnce({ error: new Error('provider is not enabled') })
    await expect(signInWithGithub({ profile: { account_type: 'citizen' } })).rejects.toThrow('Ce mode de connexion n’est pas encore activé.')
    expect(sessionStorage.getItem('juripredict.pendingProfile')).toBeNull()
  })

  it('starts Google sign-in with a callback URL and keeps the sign-up profile for later', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: null })
    await signInWithGoogle({ next: '/assistant', profile: { account_type: 'student' } })
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=%2Fassistant` },
    })
    expect(JSON.parse(sessionStorage.getItem('juripredict.pendingProfile'))).toEqual({ account_type: 'student' })
  })

  it('saves the pending profile after the Google redirect', async () => {
    sessionStorage.setItem('juripredict.pendingProfile', JSON.stringify({ account_type: 'ngo' }))
    auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } }, error: null })
    auth.updateUser.mockResolvedValue({ error: null })
    await expect(completeSignIn()).resolves.toEqual({ id: 'u1' })
    expect(auth.updateUser).toHaveBeenCalledWith({ data: { profile: { account_type: 'ngo' } } })
    expect(sessionStorage.getItem('juripredict.pendingProfile')).toBeNull()
  })

  it('sends the profile as user metadata on email sign-up', async () => {
    auth.signUp.mockResolvedValue({ data: { user: { id: 'u2' }, session: null }, error: null })
    const result = await signUpWithPassword({ email: ' a@b.org ', password: 'secret123', profile: { account_type: 'citizen' } })
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'a@b.org',
      options: expect.objectContaining({ data: { profile: { account_type: 'citizen' } } }),
    }))
    expect(result.needsConfirmation).toBe(true)
  })

  it('translates provider errors into French', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } })
    await expect(signInWithPassword({ email: 'a@b.org', password: 'x' })).rejects.toThrow('Courriel ou mot de passe incorrect.')
  })

  it('removes an abandoned unverified TOTP factor, keeps verified ones, then enrolls', async () => {
    mfa.listFactors.mockResolvedValue({
      data: { all: [
        { id: 'old', factor_type: 'totp', status: 'unverified' },
        { id: 'kept', factor_type: 'totp', status: 'verified' },
      ] },
      error: null,
    })
    mfa.unenroll.mockResolvedValue({ error: null })
    mfa.enroll.mockResolvedValue({ data: { id: 'new', totp: { qr_code: 'data:image/svg+xml,qr' } }, error: null })
    await expect(enrollTotp()).resolves.toEqual({ factorId: 'new', qrCode: 'data:image/svg+xml,qr' })
    expect(mfa.unenroll).toHaveBeenCalledTimes(1)
    expect(mfa.unenroll).toHaveBeenCalledWith({ factorId: 'old' })
    expect(mfa.enroll).toHaveBeenCalledWith(expect.objectContaining({ factorType: 'totp', friendlyName: expect.stringMatching(/^JuriPredict /) }))
  })

  it('shares one enrollment between concurrent calls (StrictMode double effect)', async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [] }, error: null })
    mfa.enroll.mockResolvedValue({ data: { id: 'f1', totp: { qr_code: 'qr' } }, error: null })
    const [first, second] = await Promise.all([enrollTotp(), enrollTotp()])
    expect(first).toEqual(second)
    expect(mfa.enroll).toHaveBeenCalledTimes(1)
  })

  it('never reports a duplicate MFA factor as an existing account', async () => {
    mfa.listFactors.mockResolvedValue({ data: { all: [] }, error: null })
    mfa.enroll.mockResolvedValue({ data: null, error: { message: 'A factor with the friendly name "" for this user already exists' } })
    await expect(enrollTotp()).rejects.toThrow('La double authentification n’a pas pu être préparée. Rechargez la page pour recommencer.')
  })
})

describe('password reset', () => {
  const recover = async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null })
    await requestPasswordReset('a@b.org') // creates the client and its listener
    authListeners.forEach((listener) => listener('PASSWORD_RECOVERY', {}))
  }

  it('sends a link back to the new password page', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null })
    await requestPasswordReset(' a@b.org ')
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.org', {
      redirectTo: `${window.location.origin}/auth/callback?next=%2Fnouveau-mot-de-passe`,
    })
  })

  it('refuses to change the password of an ordinary session', async () => {
    auth.updateUser.mockClear()
    expect(isPasswordRecovery()).toBe(false)
    await expect(updatePassword({ password: 'nouveau-secret' })).rejects.toThrow('Le lien a expiré')
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it('changes the password once after a reset link and closes the other sessions', async () => {
    await recover()
    auth.updateUser.mockResolvedValue({ error: null })
    auth.signOut.mockResolvedValue({ error: null })
    await updatePassword({ password: 'nouveau-secret' })
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'nouveau-secret' })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
    expect(isPasswordRecovery()).toBe(false)
  })

  it('asks for the second factor when the account has one', async () => {
    await recover()
    auth.updateUser.mockResolvedValue({ error: { code: 'insufficient_aal', message: 'AAL2 session is required' } })
    await expect(updatePassword({ password: 'nouveau-secret' })).rejects.toMatchObject({ code: 'mfa_required' })
    expect(isPasswordRecovery()).toBe(true)
  })

  it('drops the permission when the user signs out', async () => {
    await recover()
    authListeners.forEach((listener) => listener('SIGNED_OUT', null))
    expect(isPasswordRecovery()).toBe(false)
  })
})
