import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LegalDocumentPage from './LegalDocumentPage.jsx'

function renderDocument(slug = 'constitution-haiti-1987-amendee-copie') {
  return render(<MemoryRouter initialEntries={[`/ressources/document/${slug}`]}><Routes><Route path="/ressources/document/:documentId" element={<LegalDocumentPage />} /></Routes></MemoryRouter>)
}

afterEach(() => vi.unstubAllGlobals())

describe('LegalDocumentPage', () => {
  it('checks the real PDF and displays the native browser viewer and controls', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/pdf' } })
    vi.stubGlobal('fetch', fetch)
    renderDocument()
    expect(await screen.findByTitle(/Visionneuse PDF/)).toHaveAttribute('src', expect.stringContaining('/resources/legal/haiti-constitution-1987-amended-copy.pdf#toolbar=1'))
    expect(fetch).toHaveBeenCalledWith('/resources/legal/haiti-constitution-1987-amended-copy.pdf', expect.objectContaining({ method: 'HEAD' }))
    expect(screen.getByRole('link', { name: /Télécharger/ })).toHaveAttribute('download', 'haiti-constitution-1987-amended-copy.pdf')
    expect(screen.getByText(/pagination et le zoom utilisent le lecteur PDF du navigateur/)).toBeInTheDocument()
  })

  it('reports a missing static file and offers retry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    renderDocument('code-penal-haiti-decret-2020-copie')
    expect(await screen.findByRole('alert')).toHaveTextContent('PDF est momentanément inaccessible')
    expect(screen.getByRole('button', { name: /Réessayer/ })).toBeInTheDocument()
  })

  it('rejects HTTP errors and non-PDF responses', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, headers: { get: () => 'text/plain' } })
      .mockResolvedValueOnce({ ok: true, headers: { get: () => 'text/html' } })
    vi.stubGlobal('fetch', fetch)

    const { unmount } = renderDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent('PDF est momentanément inaccessible')
    unmount()

    renderDocument('code-penal-haiti-decret-2020-copie')
    expect(await screen.findByRole('alert')).toHaveTextContent('PDF est momentanément inaccessible')
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('does not accept an unknown document id', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderDocument('unknown')
    expect(screen.getByRole('heading', { name: 'Document introuvable' })).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('opens a former address made of the document id at its slug address', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, headers: { get: () => 'application/pdf' } }))
    renderDocument('haiti-penal-code-supplied-copy')
    expect(await screen.findByRole('heading', { level: 1, name: /Code pénal haïtien/ })).toBeInTheDocument()
  })

  it('gives no page to a document that is not hosted on the site', () => {
    vi.stubGlobal('fetch', vi.fn())
    renderDocument('constitution-haiti-1987-amendee-moniteur-2012')
    expect(screen.getByRole('heading', { name: 'Document introuvable' })).toBeInTheDocument()
  })
})
