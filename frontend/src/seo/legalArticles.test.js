import { describe, expect, it } from 'vitest'
import { legalDocuments } from '../data/legalDocuments.js'
import { articlePath, publishedArticles, validateArticleFile } from './legalArticles.js'

const OFFICIAL = 'haiti-constitution-1987-amended-moniteur-2012'
const UNVERIFIED_COPY = 'haiti-penal-code-supplied-copy'
const today = '2026-12-14'
const options = { documents: legalDocuments, today }

const reviewed = (overrides = {}) => ({ status: 'reviewed', reviewer: 'Me A. Exemple', reviewedAt: '2026-12-10', comparedWith: OFFICIAL, page: 3, ...overrides })
const file = (articles) => ({
  text: { slug: 'constitution-haiti-1987', title: 'Constitution de la République d’Haïti (1987, amendée)', shortTitle: 'Constitution de 1987' },
  articles,
})

describe('legal article review files', () => {
  it('relies on a catalog where the official edition is verified and the penal code copy is not', () => {
    expect(legalDocuments.find(({ id }) => id === OFFICIAL).verificationStatus).toBe('verified')
    expect(legalDocuments.find(({ id }) => id === UNVERIFIED_COPY).verificationStatus).toBe('pending')
  })

  it('publishes reviewed articles only, without drafts or rejected ones', () => {
    const [text] = publishedArticles([{ name: 'c.json', data: file([
      { number: '1', text: 'Texte un.', review: reviewed() },
      { number: '2', text: 'Brouillon.', review: { status: 'to_review' } },
      { number: '3', text: 'Écarté.', review: { status: 'rejected', reviewer: 'X', notes: 'OCR illisible' } },
    ]) }], options)
    expect(text.articles.map(({ number }) => number)).toEqual(['1'])
    expect(JSON.stringify(text)).not.toMatch(/Brouillon|Écarté|OCR/)
  })

  it('publishes nothing for a file without a reviewed article', () => {
    expect(publishedArticles([{ name: 'c.json', data: file([{ number: '1', text: 'x', review: { status: 'to_review' } }]) }], options)).toEqual([])
    expect(publishedArticles([], options)).toEqual([])
  })

  it('refuses an article compared with a copy that is not a verified official edition', () => {
    const errors = validateArticleFile(file([{ number: '1', text: 'x', review: reviewed({ comparedWith: UNVERIFIED_COPY }) }]), options)
    expect(errors.join()).toMatch(/not a verified official edition/)
    expect(validateArticleFile(file([{ number: '1', text: 'x', review: reviewed({ comparedWith: 'inconnu' }) }]), options).join()).toMatch(/comparedWith/)
  })

  it('requires the reviewer, a past date and the page of the edition to publish', () => {
    const errorsFor = (review) => validateArticleFile(file([{ number: '1', text: 'x', review: reviewed(review) }]), options).join()
    expect(errorsFor({ reviewer: ' ' })).toMatch(/reviewer/)
    expect(errorsFor({ reviewedAt: '10/12/2026' })).toMatch(/reviewedAt/)
    expect(errorsFor({ reviewedAt: '2027-01-01' })).toMatch(/future/)
    expect(errorsFor({ page: undefined })).toMatch(/page/)
    expect(errorsFor({})).toBe('')
  })

  it('checks numbers, duplicates, empty texts and statuses', () => {
    const errors = validateArticleFile(file([
      { number: 'Art. 1', text: 'x', review: { status: 'to_review' } },
      { number: '8-1', text: 'x', review: { status: 'to_review' } },
      { number: '8-1', text: ' ', review: { status: 'done' } },
    ]), options).join('\n')
    expect(errors).toMatch(/Art\. 1: number/)
    expect(errors).toMatch(/8-1: listed twice/)
    expect(errors).toMatch(/8-1: text is empty/)
    expect(errors).toMatch(/review.status must be one of/)
  })

  it('stops the build on an invalid file instead of skipping it', () => {
    const broken = file([{ number: '1', text: 'x', review: reviewed({ reviewer: '' }) }])
    expect(() => publishedArticles([{ name: 'c.json', data: broken }], options)).toThrow(/c\.json: article 1: review\.reviewer/)
    const valid = file([])
    expect(() => publishedArticles([{ name: 'a.json', data: valid }, { name: 'b.json', data: valid }], options)).toThrow(/used by another file/)
  })

  it('builds URL-safe article addresses', () => {
    expect(articlePath('constitution-haiti-1987', '8-1')).toBe('/ressources/textes/constitution-haiti-1987/articles/8-1')
  })
})
