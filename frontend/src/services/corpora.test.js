import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCorpora } from './corpora.js'

vi.mock('./config.js', () => ({ API_BASE_URL: 'http://api.test', USE_MOCKS: false, AVAILABLE_CORPORA: ['GLOBAL_MULTI_CORPUS_RAG'] }))
vi.mock('./auth.js', () => ({ getAccessToken: vi.fn().mockResolvedValue(null) }))

afterEach(() => vi.restoreAllMocks())

describe('fetchCorpora (GET /api/v1/corpora)', () => {
  it('uses the server list when the endpoint answers', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ corpora: [{ id: 'PENAL_RAG', status: 'available' }] })),
    )
    const result = await fetchCorpora()
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/corpora')
    expect(result.source).toBe('server')
    expect(result.globalAvailable).toBe(false)
    expect(result.corpora).toEqual([expect.objectContaining({ id: 'PENAL_RAG', status: 'available' })])
  })

  it('falls back to the configuration while the endpoint does not exist', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
    const result = await fetchCorpora()
    expect(result).toMatchObject({ source: 'config', globalAvailable: true })
    expect(result.corpora.every(({ status }) => status === 'planned')).toBe(true)
  })

  it('reports other failures instead of claiming availability', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 503 }))
    await expect(fetchCorpora()).rejects.toMatchObject({ kind: 'server' })
  })
})
