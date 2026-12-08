import { describe, expect, it } from 'vitest'
import { articleHeading } from './articleHeading.js'

describe('articleHeading', () => {
  it('keeps a label that already names the article', () => {
    expect(articleHeading({ article_number: '28', title: 'Article 28' })).toBe('Article 28')
    expect(articleHeading({ article_number: '135', title: 'Article 135 (partie 1/2)' })).toBe('Article 135 (partie 1/2)')
  })

  it('shows the label alone when there is no article number', () => {
    expect(articleHeading({ article_number: '', title: 'Page PDF 12 (attribution par article non établie)' }))
      .toBe('Page PDF 12 (attribution par article non établie)')
    expect(articleHeading({ article_number: null, title: 'Préambule' })).toBe('Préambule')
  })

  it('prefixes the number when the title does not contain it', () => {
    expect(articleHeading({ article_number: '12', title: 'Liberté de culte' }, 'Atik')).toBe('Atik 12 — Liberté de culte')
    expect(articleHeading({ article_number: '12', title: '' })).toBe('Article 12')
    // « 1 » is not found inside « Article 12 ».
    expect(articleHeading({ article_number: '1', title: 'Article 12' })).toBe('Article 1 — Article 12')
  })
})
