import { describe, expect, it, vi } from 'vitest'
import { requestAnswer } from './chat.js'

vi.mock('./config.js', () => ({ API_BASE_URL: 'http://api.test', USE_MOCKS: true, SUPABASE_URL: '', SUPABASE_ANON_KEY: '' }))

describe('requestAnswer in simulation mode', () => {
  it('returns a labeled demonstration answer without calling the backend', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const result = await requestAnswer({ question: 'Test', jurisdictions: ['HT'], language: 'fr' })
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(result.demo).toBe(true)
    expect(result.content).toMatch(/démonstration/)
    expect(result.citations[0]).toMatchObject({ article_number: 'XXX', corpus_id: 'CONSTITUTIONAL_RAG', verified: false })
    expect(result.limitations.length).toBeGreaterThan(0)
  })

  it('answers in Kreyòl and never cites sources in pre-trained mode', async () => {
    const result = await requestAnswer({ question: 'Tès', jurisdictions: ['HT'], language: 'ht', engine: 'pretrained' })
    expect(result.content).toMatch(/Repons demonstrasyon/)
    expect(result).toMatchObject({ engine: 'pretrained', language: 'ht', citations: [], corporaUsed: [] })
  })

  it('cites one example source per targeted corpus, never verified', async () => {
    const result = await requestAnswer({
      question: 'Test',
      jurisdictions: ['HT'],
      language: 'fr',
      engine: 'rag',
      searchMode: 'targeted',
      corpora: ['PENAL_RAG', 'CONSTITUTIONAL_RAG'],
    })
    expect(result.corporaUsed).toEqual(['PENAL_RAG', 'CONSTITUTIONAL_RAG'])
    expect(result.citations.map(({ corpus_id }) => corpus_id)).toEqual(['PENAL_RAG', 'CONSTITUTIONAL_RAG'])
    expect(result.citations.every(({ verified, article_number }) => verified === false && article_number === 'XXX')).toBe(true)
  })
})
