import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from './http.js'

vi.mock('./config.js', () => ({ API_BASE_URL: 'http://api.test', USE_MOCKS: false }))
vi.mock('./auth.js', () => ({ getAccessToken: vi.fn().mockRejectedValue(new Error('auth down')) }))

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('apiRequest', () => {
  it('sends JSON, still works when the auth service fails, and parses the body', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"ok":true}'))
    await expect(apiRequest('/api/v1/x', { method: 'POST', body: { a: 1 } })).resolves.toEqual({ ok: true })
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/v1/x')
    expect(options.body).toBe('{"a":1}')
    expect(options.headers).toMatchObject({ 'Content-Type': 'application/json' })
    expect(options.headers).not.toHaveProperty('Authorization')
    expect(options.redirect).toBe('error')
  })

  it.each(['//attacker.example/path', 'https://attacker.example/path'])('rejects non-relative API path %s before fetch', async (path) => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    await expect(apiRequest(path)).rejects.toMatchObject({ kind: 'invalid_request' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lets the browser set the multipart boundary for FormData', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
    const form = new FormData()
    form.append('question', 'Q')
    await apiRequest('/api/v1/x', { method: 'POST', body: form })
    expect(fetchMock.mock.calls[0][1].body).toBe(form)
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Content-Type')
  })

  it('resolves to null on 204 and rejects a non-JSON body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 204 }))
    await expect(apiRequest('/x')).resolves.toBeNull()
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('<html>'))
    await expect(apiRequest('/x')).rejects.toMatchObject({ kind: 'invalid_response' })
  })

  it.each([
    [400, 'invalid_request'],
    [403, 'forbidden'],
    [413, 'payload_too_large'],
    [429, 'rate_limited'],
    [502, 'server'],
  ])('maps HTTP %i to %s', async (status, kind) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status }))
    await expect(apiRequest('/x')).rejects.toMatchObject({ kind, status, message: expect.stringContaining(`(erreur ${status})`) })
  })

  it('times out with a retryable error', async () => {
    vi.useFakeTimers()
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => {
      const fail = () => reject(new DOMException('Aborted', 'AbortError'))
      if (signal.aborted) fail()
      signal.addEventListener('abort', fail)
    }))
    const promise = apiRequest('/x', { timeout: 5000 })
    const assertion = expect(promise).rejects.toMatchObject({ kind: 'timeout', message: 'Le service met trop de temps à répondre. Réessayez dans un instant.' })
    await vi.advanceTimersByTimeAsync(5000)
    await assertion
  })
})
