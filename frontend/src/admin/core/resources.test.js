import { afterEach, describe, expect, it, vi } from 'vitest'

async function loadResources({ token = 'token-1', mocks = false } = {}) {
  vi.resetModules()
  vi.doMock('../../services/config.js', async (original) => ({
    ...(await original()),
    API_BASE_URL: 'http://api.test',
    USE_MOCKS: mocks,
  }))
  vi.doMock('../../services/auth.js', () => ({ getAccessToken: vi.fn().mockResolvedValue(token) }))
  return import('./resources.js')
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.doUnmock('../../services/config.js')
  vi.doUnmock('../../services/auth.js')
})

describe('admin API client', () => {
  it('sends a verified-session bearer token and server-side query parameters', async () => {
    const fetchMock = vi.fn(async () => json({ items: [], total: 0, page: 2, pageSize: 5 }))
    vi.stubGlobal('fetch', fetchMock)
    const { createResource } = await loadResources()

    await expect(createResource('users').list({ search: 'a b', role: '', page: 2, pageSize: 5 }))
      .resolves.toMatchObject({ page: 2, pageSize: 5 })

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/v1/admin/users?search=a+b&page=2&pageSize=5')
    expect(options.headers.Authorization).toBe('Bearer token-1')
  })

  it('does not send a request when the session is absent or expired', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { createResource } = await loadResources({ token: null })

    await expect(createResource('users').list()).rejects.toMatchObject({ status: 401, message: expect.stringMatching(/session/i) })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('normalizes Nest 401, 403 and 404 responses without hiding access errors', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { createResource } = await loadResources()
    const users = createResource('users')

    fetchMock.mockResolvedValueOnce(json({ statusCode: 401, message: 'Unauthorized' }, 401))
    await expect(users.list()).rejects.toMatchObject({ status: 401, message: expect.stringMatching(/session/i) })
    fetchMock.mockResolvedValueOnce(json({ statusCode: 403, message: 'Forbidden' }, 403))
    await expect(users.list()).rejects.toMatchObject({ status: 403, message: expect.stringMatching(/permission/i) })
    fetchMock.mockResolvedValueOnce(json({ statusCode: 404, message: 'Not Found' }, 404))
    await expect(users.get('missing')).rejects.toMatchObject({ status: 404, message: expect.stringMatching(/pas disponible/i) })
  })

  it('uses CRUD HTTP verbs and reports missing mutation endpoints as real 404 errors', async () => {
    const fetchMock = vi.fn(async () => json({ statusCode: 404, message: 'Not Found' }, 404))
    vi.stubGlobal('fetch', fetchMock)
    const { createResource } = await loadResources({ mocks: true })
    const users = createResource('users')

    await expect(users.create({ email: 'person@example.test' })).rejects.toMatchObject({ status: 404 })
    await expect(users.update('u/1', { status: 'suspended' })).rejects.toMatchObject({ status: 404 })
    await expect(users.remove('u/1')).rejects.toMatchObject({ status: 404 })
    expect(fetchMock.mock.calls.map(([, options]) => options.method)).toEqual(['POST', 'PATCH', 'DELETE'])
    expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/v1/admin/users/u%2F1')
  })

  it('preserves server validation messages and handles network failures', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { ApiError, createResource } = await loadResources()
    fetchMock.mockResolvedValueOnce(json({ statusCode: 400, message: ['email must be an email'] }, 400))
    await expect(createResource('users').create({ email: 'bad' })).rejects.toThrow('email must be an email')
    fetchMock.mockRejectedValueOnce(new TypeError('network'))
    await expect(createResource('users').list()).rejects.toBeInstanceOf(ApiError)
  })

  it('omits a JSON content type for multipart uploads', async () => {
    const fetchMock = vi.fn(async () => json({ id: 'doc-1' }, 201))
    vi.stubGlobal('fetch', fetchMock)
    const { createResource } = await loadResources()
    const body = new FormData()
    body.append('file', new Blob(['document']))

    await createResource('documents').create(body)

    expect(fetchMock.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer token-1' })
    expect(fetchMock.mock.calls[0][1].body).toBe(body)
  })
})
