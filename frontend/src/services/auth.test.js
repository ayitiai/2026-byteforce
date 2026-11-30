import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = {
  signInWithOAuth: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  getSession: vi.fn(),
  updateUser: vi.fn(),
}

vi.mock('./config.js', () => ({ SUPABASE_URL: 'https://projet.supabase.co', SUPABASE_ANON_KEY: 'cle-publique' }))
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ auth })) }))

const { completeSignIn, signInWithGoogle, signInWithPassword, signUpWithPassword } = await import('./auth.js')

beforeEach(() => {
  Object.values(auth).forEach((fn) => fn.mockReset())
  sessionStorage.clear()
})

describe('auth service (Supabase)', () => {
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
})
