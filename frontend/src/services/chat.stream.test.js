import { ReadableStream } from 'node:stream/web'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccessToken } from './auth.js'
import { requestAnswer } from './chat.js'

vi.mock('./config.js', () => ({ API_BASE_URL: 'http://api.test', USE_MOCKS: false }))
vi.mock('./auth.js', () => ({ getAccessToken: vi.fn() }))
vi.mock('./runtimeOptions.js', () => ({ AI_STREAMING: true, ANSWER_TIMEOUT_MS: 30_000 }))

const FINAL = {
  status: 'success',
  answer: 'Le Président de la République choisit le Premier ministre [1].',
  jurisdictions: ['HT'],
  citations: [{ source_id: 'c1', article: 'Article 137', verified: false }],
  limitations: [],
  warnings: [{ type: 'amended_article', message: 'Article modifié en 2011.' }],
}

const sse = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`

/** A streamed HTTP response whose body arrives in the given chunks (optionally failing at the end). */
function streamResponse(chunks, { failAtEnd = false, status = 200 } = {}) {
  const encoder = new TextEncoder()
  const body = new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)))
      // A real connection drops after the bytes already received were delivered.
      if (failAtEnd) setTimeout(() => controller.error(new TypeError('network error')), 10)
      else controller.close()
    },
  })
  return new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } })
}

const ask = (overrides = {}) =>
  requestAnswer({ question: 'Qui choisit le Premier ministre ?', jurisdictions: ['HT'], language: 'fr', onProgress: vi.fn(), ...overrides })

beforeEach(() => vi.mocked(getAccessToken).mockResolvedValue('user-token'))
afterEach(() => vi.restoreAllMocks())

describe('requestAnswer with streaming (POST /api/v1/answers/stream)', () => {
  it('reports provisional progress, then returns only the validated final answer', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(streamResponse([
      sse('start', { request_id: 'r1' }),
      ': keep-alive\n\n',
      sse('stage', { stage: 'generating' }),
      // A token event split across network chunks.
      'event: token\ndata: {"text":"Le Président ',
      'choisit [S1"}\n\n',
      sse('token', { text: ']' }),
      sse('stage', { stage: 'validating_citations' }),
      sse('complete', FINAL),
    ]))
    const onProgress = vi.fn()

    const result = await ask({ onProgress })

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/v1/answers/stream')
    expect(options.headers).toMatchObject({ Authorization: 'Bearer user-token', Accept: 'text/event-stream' })
    expect(onProgress.mock.calls.map(([progress]) => progress)).toEqual([
      { stage: 'generating', text: '' },
      { stage: 'generating', text: 'Le Président choisit [S1' },
      { stage: 'generating', text: 'Le Président choisit [S1]' },
      { stage: 'validating_citations', text: 'Le Président choisit [S1]' },
    ])
    // The final answer comes from `complete`, not from the provisional tokens.
    expect(result.content).toBe(FINAL.answer)
    expect(result.citations).toEqual(FINAL.citations)
    expect(result.warnings).toEqual(FINAL.warnings)
  })

  it('returns an abstention (or a cached answer) sent as a single complete event', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(streamResponse([
      sse('start', { request_id: 'r' }),
      sse('complete', { status: 'partial', code: 'insufficient_evidence', answer: 'Aucune réponse fiable.', citations: [], jurisdictions: ['HT'], limitations: [] }),
    ]))
    const result = await ask()
    expect(result).toMatchObject({ content: 'Aucune réponse fiable.', partial: true, citations: [] })
  })

  it('turns a server error event into an error, never into an answer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(streamResponse([
      sse('token', { text: 'Début de réponse' }),
      sse('error', { code: 'llm_unavailable', message: 'Le modèle de langage local est indisponible.' }),
    ]))
    await expect(ask()).rejects.toMatchObject({ kind: 'server', code: 'llm_unavailable', message: 'Le modèle de langage local est indisponible.' })
  })

  it('rejects a stream that ends, or breaks, before the validated result', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(streamResponse([sse('token', { text: 'Début' })]))
    await expect(ask()).rejects.toMatchObject({ kind: 'stream_incomplete' })
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(streamResponse([sse('token', { text: 'Début' })], { failAtEnd: true }))
    await expect(ask()).rejects.toMatchObject({ kind: 'stream_incomplete' })
  })

  it('falls back to /answers when streaming is disabled on the server (404) or unreachable', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: 'streaming_disabled' }), { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(FINAL), { status: 200 }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response(JSON.stringify(FINAL), { status: 200 }))

    await expect(ask()).resolves.toMatchObject({ content: FINAL.answer })
    await expect(ask()).resolves.toMatchObject({ content: FINAL.answer })
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'http://api.test/api/v1/answers/stream',
      'http://api.test/api/v1/answers',
      'http://api.test/api/v1/answers/stream',
      'http://api.test/api/v1/answers',
    ])
  })

  it('does not fall back on an authentication failure', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }))
    await expect(ask()).rejects.toMatchObject({ kind: 'unauthorized' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('stops when the user cancels', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => {
      const abort = () => reject(new DOMException('aborted', 'AbortError'))
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort)
    }))
    const controller = new AbortController()
    const pending = ask({ signal: controller.signal })
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('uses the classic endpoint without a progress callback (e.g. voice conversations)', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(FINAL), { status: 200 }))
    await ask({ onProgress: undefined })
    expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/v1/answers')
  })
})
