import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadAuth({ session, refreshResult }) {
  vi.resetModules()
  const getSession = vi.fn().mockResolvedValue({ data: { session }, error: null })
  const refreshSession = vi.fn().mockResolvedValue(refreshResult)
  vi.doMock('./config.js', () => ({ SUPABASE_URL: 'https://auth.test', SUPABASE_ANON_KEY: 'public-anon-key' }))
  vi.doMock('@supabase/supabase-js', () => ({
    createClient: vi.fn(() => ({ auth: { getSession, refreshSession, onAuthStateChange: vi.fn() } })),
  }))
  return { ...(await import('./auth.js')), getSession, refreshSession }
}

afterEach(() => {
  vi.doUnmock('./config.js')
  vi.doUnmock('@supabase/supabase-js')
  vi.restoreAllMocks()
})

describe('Supabase access token', () => {
  it('returns a current session token without refreshing it', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    const auth = await loadAuth({ session: { access_token: 'current', expires_at: 2_000 } })

    await expect(auth.getAccessToken()).resolves.toBe('current')
    expect(auth.refreshSession).not.toHaveBeenCalled()
  })

  it('refreshes a near-expiry session before returning a token', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    const auth = await loadAuth({
      session: { access_token: 'expired-soon', expires_at: 1_020 },
      refreshResult: { data: { session: { access_token: 'refreshed' } }, error: null },
    })

    await expect(auth.getAccessToken()).resolves.toBe('refreshed')
    expect(auth.refreshSession).toHaveBeenCalledOnce()
  })

  it('returns no token when Supabase cannot refresh an expired session', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    const auth = await loadAuth({
      session: { access_token: 'expired', expires_at: 1_020 },
      refreshResult: { data: { session: null }, error: new Error('refresh failed') },
    })

    await expect(auth.getAccessToken()).resolves.toBeNull()
  })
})
