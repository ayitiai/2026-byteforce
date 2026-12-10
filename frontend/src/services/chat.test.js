import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccessToken } from './auth.js'
import { requestAnswer } from './chat.js'

vi.mock('./config.js', () => ({ API_BASE_URL: 'http://api.test', USE_MOCKS: false }))
vi.mock('./auth.js', () => ({ getAccessToken: vi.fn() }))

const respond = (status, body) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))

const ask = (overrides = {}) =>
  requestAnswer({ question: 'Qu’est-ce que la responsabilité civile ?', jurisdictions: ['HT'], language: 'fr', ...overrides })

const sentBody = (fetchMock) => JSON.parse(fetchMock.mock.calls[0][1].body)

beforeEach(() => vi.mocked(getAccessToken).mockResolvedValue(null))
afterEach(() => vi.restoreAllMocks())

describe('requestAnswer (POST /api/v1/answers)', () => {
  it('sends the shared contract fields and normalizes the response', async () => {
    const fetchMock = respond(200, {
      status: 'success',
      answer: 'Réponse fondée sur les documents.',
      jurisdictions: ['HT'],
      citations: [{ document: 'Code civil haïtien', article: '1168', source_url: 'https://example.org' }],
      limitations: ['Corpus partiel'],
    })

    const result = await ask({ conversationId: 'c1', engine: 'pretrained' })

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/v1/answers')
    expect(sentBody(fetchMock)).toMatchObject({
      question: 'Qu’est-ce que la responsabilité civile ?',
      jurisdictions: ['HT'],
      language: 'fr',
      conversation_id: 'c1',
      engine: 'pretrained',
    })
    expect(options.headers).not.toHaveProperty('Authorization')
    expect(result).toMatchObject({
      content: 'Réponse fondée sur les documents.',
      jurisdictions: ['HT'],
      limitations: ['Corpus partiel'],
      citations: [{ document: 'Code civil haïtien', article: '1168' }],
      warnings: [],
      corporaUsed: [],
      partial: false,
      demo: false,
    })
  })

  it('sends the search scope and filters with the Pro engine only', async () => {
    const fetchMock = respond(200, { status: 'success', answer: 'R', citations: [] })
    await ask({
      engine: 'rag',
      searchMode: 'targeted',
      corpora: ['PENAL_RAG', 'CONSTITUTIONAL_RAG'],
      filters: { document_type: ['code'], legal_status: [], date_range: null },
    })
    expect(sentBody(fetchMock)).toMatchObject({
      search_mode: 'targeted',
      corpora: ['PENAL_RAG', 'CONSTITUTIONAL_RAG'],
      filters: { document_type: ['code'] },
    })

    fetchMock.mockClear()
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: 'success', answer: 'R', citations: [] })))
    await ask({ engine: 'rag', searchMode: 'global', corpora: [], filters: { document_type: [], date_range: null } })
    const body = sentBody(fetchMock)
    expect(body).toMatchObject({ search_mode: 'global', corpora: [] })
    expect(body).not.toHaveProperty('filters')

    fetchMock.mockClear()
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ status: 'success', answer: 'R', citations: [] })))
    await ask({ engine: 'pretrained', searchMode: 'targeted', corpora: ['PENAL_RAG'] })
    expect(sentBody(fetchMock)).not.toHaveProperty('search_mode')
    expect(sentBody(fetchMock)).not.toHaveProperty('corpora')
  })

  it('reads multi-corpus sources, corpora used, warnings and processing', async () => {
    respond(200, {
      request_id: 'req-1',
      status: 'success',
      answer: 'Réponse transversale.',
      corpora_used: ['CONSTITUTIONAL_RAG', 'PENAL_RAG'],
      citations: [{ document: 'ignoré quand sources est fourni' }],
      sources: [
        { source_id: 's1', corpus_id: 'CONSTITUTIONAL_RAG', document_title: 'Constitution', article_number: '24' },
        { source_id: 's2', corpus_id: 'PENAL_RAG', document_title: 'Code pénal', article_number: '1' },
        'pas un objet',
      ],
      warnings: ['Texte ancien', { type: 'contradiction', message: 'Deux articles divergent.' }, { type: 'x' }],
      processing: { retrieval_mode: 'hybrid', retrieved_documents: 5 },
    })
    const result = await ask({ engine: 'rag', searchMode: 'global', corpora: [] })
    expect(result.requestId).toBe('req-1')
    expect(result.corporaUsed).toEqual(['CONSTITUTIONAL_RAG', 'PENAL_RAG'])
    expect(result.citations.map(({ source_id }) => source_id)).toEqual(['s1', 's2'])
    expect(result.warnings).toEqual([
      { type: 'general', message: 'Texte ancien' },
      { type: 'contradiction', message: 'Deux articles divergent.' },
    ])
    expect(result.processing).toEqual({ retrievalMode: 'hybrid', retrievedDocuments: 5 })
    expect(result.searchMode).toBe('global')
  })

  it('keeps a partial response with sources but no answer text', async () => {
    respond(200, { status: 'partial', answer: '', sources: [{ document_title: 'Constitution' }] })
    const result = await ask({ engine: 'rag' })
    expect(result).toMatchObject({ partial: true, content: '', citations: [{ document_title: 'Constitution' }] })
  })

  it('rejects an empty answer instead of inventing one', async () => {
    respond(200, { status: 'success', answer: '  ', citations: [] })
    await expect(ask()).rejects.toThrow('Le service n’a retourné aucune réponse.')
  })

  it('treats status "error" as a failure instead of showing an answer', async () => {
    respond(200, { status: 'error', message: 'Aucun document pertinent.' })
    await expect(ask()).rejects.toThrow('Aucun document pertinent.')
  })

  it('reports an unavailable corpus with its own error kind', async () => {
    respond(503, { detail: 'PENAL_RAG down', code: 'corpus_unavailable' })
    await expect(ask()).rejects.toMatchObject({ kind: 'corpus_unavailable', status: 503 })
    respond(200, { status: 'error', code: 'corpus_unavailable', message: 'Corpus indisponible.' })
    await expect(ask()).rejects.toMatchObject({ kind: 'corpus_unavailable', message: 'Corpus indisponible.' })
  })

  it('reports 4xx errors with the FastAPI detail', async () => {
    respond(422, { detail: 'Question vide.' })
    await expect(ask()).rejects.toThrow('La demande n’a pas pu être traitée. (erreur 422) Question vide.')
  })

  it('never shows server details of a 5xx error', async () => {
    respond(500, { detail: 'Traceback: secret stack' })
    const error = await ask().catch((caught) => caught)
    expect(error.message).toBe('Le service est momentanément indisponible. Réessayez dans un instant. (erreur 500)')
    expect(error.detail).toBe('Traceback: secret stack')
  })

  it('asks to reconnect on 401 and says when the endpoint is missing', async () => {
    respond(401, { detail: 'jwt expired' })
    await expect(ask()).rejects.toMatchObject({ kind: 'unauthorized', message: expect.stringMatching(/Reconnectez-vous/) })
    respond(404, {})
    await expect(ask()).rejects.toThrow('L’assistant n’est pas encore disponible. (erreur 404)')
  })

  it('sends the session token when the user is signed in', async () => {
    vi.mocked(getAccessToken).mockResolvedValue('token-123')
    const fetchMock = respond(200, { status: 'success', answer: 'R', citations: [] })
    await ask()
    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: 'Bearer token-123' })
  })

  it('never shows the internal vocabulary of the API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ detail: "L'API prend en charge les corpus PENAL." }), { status: 400 }))
    await expect(ask()).rejects.toMatchObject({ message: 'La demande n’a pas pu être traitée. (erreur 400)', detail: expect.stringContaining('API') })
  })

  it('reports an unreachable server', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(ask()).rejects.toThrow(/Le service est injoignable/)
  })

  it('stops quietly when the caller aborts', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => {
      const fail = () => reject(new DOMException('Aborted', 'AbortError'))
      if (signal.aborted) fail()
      signal.addEventListener('abort', fail)
    }))
    const controller = new AbortController()
    const promise = ask({ signal: controller.signal })
    controller.abort()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError', kind: 'aborted' })
  })
})

describe('toAnalysis (Claude analysis from the backend)', () => {
  it('keeps well-formed fields, drops malformed items and always requires human review', async () => {
    const { toAnalysis } = await import('./chat.js')
    expect(toAnalysis({
      legal_analysis: 'Analyse [1].',
      supporting_articles: [{ source_number: 1, document: 'Constitution', article: 'Article 135', claim: 'Avoir 35 ans' }, { source_number: 'x', claim: 'invalide' }],
      unsupported_claims: [{ text: 'Phrase sans source', reason: 'absente', status: 'TEMPORALLY_INVALID' }, { text: '' }],
      situation: 'PARTIAL',
      final_status: 'NOT_A_STATUS',
      limitations_to_disclose: ['Texte de 1987'],
      contradictions: [{ description: 'Durées différentes', source_numbers: [1, 'deux'] }],
      missing_information: ['Texte de 2011', 3],
      confidence_level: 'certain',
      requires_human_review: false,
      disclaimer: 'Analyse automatique.',
    })).toEqual({
      legalAnalysis: 'Analyse [1].',
      supporting: [{ sourceNumber: 1, document: 'Constitution', article: 'Article 135', claim: 'Avoir 35 ans', status: 'VERIFIED' }],
      unsupported: [{ claim: 'Phrase sans source', reason: 'absente', status: 'TEMPORALLY_INVALID' }],
      situation: 'PARTIAL',
      finalStatus: 'REQUIRES_REVISION',
      limitationsToDisclose: ['Texte de 1987'],
      contradictions: [{ description: 'Durées différentes', sourceNumbers: [1] }],
      missing: ['Texte de 2011'],
      confidence: 'low',
      requiresHumanReview: true,
      disclaimer: 'Analyse automatique.',
    })
    expect(toAnalysis({ legal_analysis: '' })).toBeUndefined()
    expect(toAnalysis(null)).toBeUndefined()
  })
})

describe('toReview (Claude quality review)', () => {
  it('clamps scores to 0-5, averages them and drops malformed values', async () => {
    const { toReview } = await import('./chat.js')
    expect(toReview({ scores: { relevance: 5, clarity: 9, citations: -2, reasoning: 'x' }, critical_errors: ['Article inventé'], weaknesses: [] }))
      .toEqual({ scores: { relevance: 5, citations: 0, clarity: 5 }, average: 3.3, criticalErrors: ['Article inventé'], weaknesses: [] })
    expect(toReview({ scores: {} })).toBeUndefined()
    expect(toReview(null)).toBeUndefined()
  })
})

describe('toAnswer — clarification request', () => {
  it('marks a clarification_required response', async () => {
    const { toAnswer } = await import('./chat.js')
    const answer = toAnswer({ status: 'partial', code: 'clarification_required', answer: 'Précisez ?', citations: [], limitations: [], jurisdictions: ['HT'] })
    expect(answer).toMatchObject({ content: 'Précisez ?', partial: true, clarification: true })
  })
})
