import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ARTICLE_PAGES, PUBLIC_PAGES, publicPage, sitemapXml, structuredData } from '../seo/meta.js'
import LegalArticlePage from './LegalArticlePage.jsx'

// A reviewed text as the build would bundle it (fictitious wording: tests only).
vi.mock('virtual:reviewed-articles', () => ({
  REVIEWED_TEXTS: [{
    slug: 'constitution-haiti-1987',
    title: 'Constitution de la République d’Haïti (1987, amendée)',
    shortTitle: 'Constitution de 1987',
    articles: [
      { number: '1', heading: null, text: 'Premier texte de test.', note: null, review: { reviewer: 'Me A. Exemple', reviewedAt: '2026-12-10', comparedWith: 'haiti-constitution-1987-amended-moniteur-2012', page: 3 } },
      { number: '1-1', heading: 'Titre de test', text: 'Second texte de test, un peu plus long que le premier pour la description.', note: 'Note de test.', review: { reviewer: 'Me A. Exemple', reviewedAt: '2026-12-11', comparedWith: 'haiti-constitution-1987-amended-moniteur-2012', page: 4 } },
    ],
  }],
}))

const PATH = '/ressources/textes/constitution-haiti-1987/articles'

function renderArticle(number) {
  return render(<MemoryRouter initialEntries={[`${PATH}/${number}`]}><Routes><Route path="/ressources/textes/:textSlug/articles/:articleNumber" element={<LegalArticlePage />} /></Routes></MemoryRouter>)
}

describe('reviewed article pages', () => {
  it('adds one indexable page per reviewed article, with its own title and description', () => {
    expect(ARTICLE_PAGES.map(({ path }) => path)).toEqual([`${PATH}/1`, `${PATH}/1-1`])
    expect(PUBLIC_PAGES).toEqual(expect.arrayContaining(ARTICLE_PAGES))
    for (const page of ARTICLE_PAGES) {
      expect(page.description.length).toBeGreaterThan(70)
      expect(page.description.length).toBeLessThanOrEqual(200)
    }
    expect(publicPage(`${PATH}/1`).title).toBe('Article 1, Constitution de 1987 · JuriPredict AI')
    expect(sitemapXml()).toContain(`<loc>https://juripredictai.com${PATH}/1-1</loc>`)
  })

  it('describes the page with a breadcrumb only, never as an official publication', () => {
    const json = JSON.stringify(structuredData(publicPage(`${PATH}/1`)))
    expect(structuredData(publicPage(`${PATH}/1`))['@graph'].map((item) => item['@type'])).toEqual(['BreadcrumbList'])
    expect(json).not.toMatch(/Legislation|GovernmentOrganization/)
  })

  it('shows the official wording apart, with its edition, statuses, review and official link', () => {
    renderArticle('1-1')
    expect(screen.getByRole('heading', { level: 1, name: 'Article 1-1' })).toBeInTheDocument()
    const wording = screen.getByText(/Second texte de test/)
    expect(wording).toHaveClass('legal-text')
    expect(wording).toHaveAttribute('lang', 'fr')
    expect(screen.getByText(/Moniteur no 96 du 19 juin 2012/).closest('dd')).toHaveTextContent('page 4')
    expect(screen.getByText('Source officielle vérifiée')).toBeInTheDocument()
    expect(screen.getByText(/En vigueur\. Ce statut concerne le texte entier/)).toBeInTheDocument()
    expect(screen.getByText(/comparée avec cette édition par Me A\. Exemple, le 11 décembre 2026/)).toBeInTheDocument()
    expect(screen.getByText('Note de test.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Consulter l’édition officielle/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/omrh\.gouv\.ht\//))
    expect(screen.getByRole('link', { name: /Article 1$/ })).toHaveAttribute('href', `${PATH}/1`)
  })

  it('answers an article that is not published with the not-found page', () => {
    renderArticle('2')
    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument()
  })
})
