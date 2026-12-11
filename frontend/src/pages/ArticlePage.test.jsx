import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getArticle } from '../services/api.js'
import ArticlePage from './ArticlePage.jsx'

vi.mock('../services/api.js', () => ({ getArticle: vi.fn(), explainText: vi.fn() }))

const article = { id: 'a1', document_title: 'Code pénal', article_number: '1', title: '', content: 'Contenu de test.' }

function renderArticle(changes) {
  getArticle.mockResolvedValue({ ...article, ...changes })
  render(
    <MemoryRouter initialEntries={['/base-juridique/a1']}>
      <Routes><Route path="/base-juridique/:id" element={<ArticlePage />} /></Routes>
    </MemoryRouter>,
  )
}

describe('ArticlePage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('never calls an unverified text official, and shows why it may not apply', async () => {
    renderArticle({ verified: false, verification_status: 'unverified', applicability_note: 'Texte non en vigueur.' })
    expect(await screen.findByRole('heading', { name: 'Texte disponible — non vérifié' })).toBeVisible()
    expect(screen.queryByText('Texte officiel')).not.toBeInTheDocument()
    expect(screen.getByText('Texte non en vigueur.')).toBeVisible()
  })

  it('treats a text without verification data as unverified', async () => {
    renderArticle({})
    expect(await screen.findByRole('heading', { name: 'Texte disponible — non vérifié' })).toBeVisible()
  })

  it.each([[{ verified: true }], [{ verification_status: 'verified' }]])('calls a verified text official (%o)', async (changes) => {
    renderArticle(changes)
    expect(await screen.findByRole('heading', { name: 'Texte officiel' })).toBeVisible()
  })
})
