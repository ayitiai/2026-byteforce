import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAccessToken } from './auth.js'
import { requestAnswer } from './chat.js'

vi.mock('./config.js', () => ({ API_BASE_URL: 'http://api.test', USE_MOCKS: false }))
vi.mock('./auth.js', () => ({ getAccessToken: vi.fn() }))
vi.mock('./runtimeOptions.js', () => ({ AI_STREAMING: true, ANSWER_TIMEOUT_MS: 30_000 }))

const RESULT = {
  status: 'success',
  answer: 'Le document décrit un bail ; l’article 4 [1] prévoyait une interprétation stricte.',
  jurisdictions: ['HT'],
  citations: [{ source_id: 'c1', article: '4', verified: false }],
  limitations: ['Le document fourni a été lu comme contexte ; il n’est pas une source juridique et n’a pas été conservé.'],
  warnings: [{ type: 'not_in_force', message: 'Code pénal de 2020 non en vigueur.' }],
}
const contract = new File(['Contrat de bail'], 'contrat.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
const ask = (files, overrides = {}) =>
  requestAnswer({ question: 'Ce bail est-il conforme ?', jurisdictions: ['HT'], language: 'fr', files, onProgress: vi.fn(), ...overrides })

beforeEach(() => vi.mocked(getAccessToken).mockResolvedValue('user-token'))
afterEach(() => vi.restoreAllMocks())

describe('requestAnswer with a document', () => {
  it('sends the document for analysis (never through the streaming route) and returns the validated answer', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(RESULT), { status: 200 }))
    const result = await ask([{ file: contract }])
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('http://api.test/api/v1/documents/analyze')
    expect(options.headers).toMatchObject({ Authorization: 'Bearer user-token' })
    expect(options.headers).not.toHaveProperty('Content-Type') // the browser sets the multipart boundary
    expect(options.body.get('question')).toBe('Ce bail est-il conforme ?')
    expect(options.body.get('language')).toBe('fr')
    expect(options.body.get('file').name).toBe('contrat.docx')
    expect(result).toMatchObject({ content: RESULT.answer, citations: RESULT.citations, warnings: RESULT.warnings })
  })

  it('accepts one document per question', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    await expect(ask([{ file: contract }, { file: contract }])).rejects.toMatchObject({ kind: 'invalid_request' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the server explanation when the document cannot be analysed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(
      JSON.stringify({ code: 'too_many_pages', message: 'Le document dépasse 50 pages : envoyez seulement les pages utiles.' }), { status: 400 }))
    await expect(ask([{ file: contract }])).rejects.toMatchObject({ kind: 'invalid_request' })
  })
})
