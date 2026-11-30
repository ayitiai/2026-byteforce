import { describe, expect, it } from 'vitest'
import { documentUrl, formatReference, formatReferences, normalizeCitation, safeExternalUrl } from './citations.js'

const source = {
  source_id: 'source-001',
  corpus_id: 'CONSTITUTIONAL_RAG',
  document_title: 'Constitution haïtienne',
  document_type: 'constitution',
  article_number: '24',
  section: 'Titre III',
  content_excerpt: 'Extrait du document...',
  page: 12,
  document_version: 'Version 1987 amendée',
  legal_status: 'to_be_verified',
  source_reference: 'Le Moniteur',
  source_url: 'https://example.org/constitution.pdf',
  relevance_score: 0.92,
  publication_date: '1987-03-29',
  effective_date: '1987-04-01',
}

describe('normalizeCitation', () => {
  it('reads the multi-corpus source shape', () => {
    expect(normalizeCitation(source)).toMatchObject({
      id: 'source-001',
      corpusId: 'CONSTITUTIONAL_RAG',
      document: 'Constitution haïtienne',
      article: '24',
      section: 'Titre III',
      page: '12',
      version: 'Version 1987 amendée',
      legalStatus: 'to_be_verified',
      reference: 'Le Moniteur',
      excerpt: 'Extrait du document...',
      relevanceScore: 0.92,
      verified: false,
    })
  })

  it('keeps each date with its own meaning', () => {
    const c = normalizeCitation({ ...source, amendment_date: '2012-06-19', indexed_at: '2026-11-01' })
    expect(c).toMatchObject({
      publicationDate: '1987-03-29',
      effectiveDate: '1987-04-01',
      amendmentDate: '2012-06-19',
      indexedAt: '2026-11-01',
      date: '',
    })
    // Older stored messages: published_at is a publication date, never "the" date.
    expect(normalizeCitation({ document: 'X', published_at: '2020-01-01' })).toMatchObject({ publicationDate: '2020-01-01', date: '' })
  })

  it('never infers a legal status', () => {
    expect(normalizeCitation({ document: 'X' }).legalStatus).toBe('')
    expect(normalizeCitation({ document: 'X', legal_status: 'vigueur?' }).legalStatus).toBe('unknown')
    expect(normalizeCitation({ document: 'X', legal_status: 'repealed' }).legalStatus).toBe('repealed')
  })

  it('accepts verified only from the backend', () => {
    expect(normalizeCitation({ verified: 'true' }).verified).toBe(false)
    expect(normalizeCitation({ verification_status: 'verified' }).verified).toBe(true)
  })
})

describe('source links and references', () => {
  it('only renders http(s) links', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBe('')
    expect(safeExternalUrl('data:text/html,x')).toBe('')
    expect(safeExternalUrl('/relative')).toBe('')
    expect(safeExternalUrl('https://example.org/a')).toBe('https://example.org/a')
    expect(documentUrl({ source_url: 'javascript:alert(1)' })).toBe('')
  })

  it('opens a PDF at the cited page', () => {
    expect(documentUrl(source)).toBe('https://example.org/constitution.pdf#page=12')
    expect(documentUrl({ ...source, source_url: 'https://example.org/page.html' })).toBe('https://example.org/page.html')
  })

  it('formats copyable references from the fields actually sent', () => {
    expect(formatReference(source, { corpusName: () => 'Constitution' })).toBe(
      'Constitution haïtienne, art. 24, Titre III, p. 12, version : Version 1987 amendée, corpus : Constitution, réf. Le Moniteur — https://example.org/constitution.pdf',
    )
    expect(formatReferences([{ document: 'Code pénal' }, {}])).toBe('[1] Code pénal\n[2] Document non précisé')
  })
})
