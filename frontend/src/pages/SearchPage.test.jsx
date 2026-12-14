import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getArticle, searchArticles } from '../services/api.js'
import ArticlePage from './ArticlePage.jsx'
import SearchPage from './SearchPage.jsx'

vi.mock('../services/api.js', () => ({ getArticle: vi.fn(), explainText: vi.fn(), searchArticles: vi.fn() }))

const article = { id: 'a1', document_title: 'Code pénal', article_number: '1', title: '', content: 'Contenu de test.' }

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/base-juridique" element={<SearchPage />} />
        <Route path="/base-juridique/:id" element={<ArticlePage />} />
      </Routes>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

describe('SearchPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    searchArticles.mockResolvedValue([article])
    getArticle.mockResolvedValue(article)
  })

  it('comes back from an article to the same results and filter', async () => {
    const user = renderAt('/base-juridique?q=vol&texte=penal')
    await user.click(await screen.findByRole('link', { name: 'Lire l’article' }))
    await user.click(await screen.findByRole('link', { name: 'Retour à la recherche' }))
    expect(await screen.findByText(/pour « vol »/)).toBeInTheDocument()
    expect(screen.getByLabelText('Filtrer par document')).toHaveValue('penal')
    expect(searchArticles).toHaveBeenLastCalledWith('vol', { jurisdiction: 'HT', corpora: ['PENAL_RAG'] })
  })

  it('runs an example search', async () => {
    const user = renderAt('/base-juridique')
    expect(searchArticles).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'vol' }))
    expect(await screen.findByText(/pour « vol »/)).toBeInTheDocument()
    expect(screen.getByLabelText('Rechercher dans les articles')).toHaveValue('vol')
  })

  it('does not search a text the service has not indexed', () => {
    renderAt('/base-juridique?q=vente&texte=civil')
    expect(screen.getByText('Code civil : consultation seulement')).toBeInTheDocument()
    expect(searchArticles).not.toHaveBeenCalled()
  })

  it('says a long first search is normal, after a few seconds only', () => {
    vi.useFakeTimers()
    try {
      searchArticles.mockReturnValue(new Promise(() => {}))
      renderAt('/base-juridique?q=vol')
      expect(screen.queryByText(/peut prendre plus de temps/)).not.toBeInTheDocument()
      act(() => vi.advanceTimersByTime(5000))
      expect(screen.getByText(/peut prendre plus de temps/)).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('leads to the field when nothing is typed', async () => {
    const user = renderAt('/base-juridique')
    await user.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(screen.getByLabelText('Rechercher dans les articles')).toHaveFocus()
    expect(searchArticles).not.toHaveBeenCalled()
  })

  it('offers a way out of an empty filtered result', async () => {
    searchArticles.mockResolvedValue([])
    const user = renderAt('/base-juridique?q=vol&texte=penal')
    await user.click(await screen.findByRole('button', { name: 'Chercher dans tous les documents' }))
    expect(screen.getByLabelText('Filtrer par document')).toHaveValue('all')
    expect(searchArticles).toHaveBeenLastCalledWith('vol', { jurisdiction: 'HT', corpora: [] })
  })

  it('does not present an empty result as an absence of law', async () => {
    searchArticles.mockResolvedValue([])
    renderAt('/base-juridique?q=xyz')
    expect(await screen.findByText('Aucun article trouvé pour « xyz »')).toBeInTheDocument()
    expect(screen.getByText(/ne veut pas dire que la loi n’en parle pas/)).toBeInTheDocument()
  })
})
