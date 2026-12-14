import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import LegalDocumentLibrary from './LegalDocumentLibrary.jsx'

function renderLibrary() {
  return render(<MemoryRouter><LegalDocumentLibrary /></MemoryRouter>)
}

describe('LegalDocumentLibrary', () => {
  it('lists the real PDFs with separate verification and legal status labels', () => {
    renderLibrary()
    expect(screen.getAllByRole('heading', { name: /Constitution de 1987 amendée/ })).toHaveLength(2)
    expect(screen.getByRole('heading', { name: /Code pénal haïtien/ })).toBeInTheDocument()
    expect(screen.getAllByText('Copie à authentifier')).toHaveLength(2)
    expect(screen.getAllByText('En vigueur')).toHaveLength(3)
    expect(screen.getByRole('heading', { name: /édition officielle du Moniteur/ })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Consulter le PDF officiel' })[0]).toHaveAttribute('href', 'https://omrh.gouv.ht/Media/Publications/1-Constitution/Constitution1987Amend%C3%A9eJuin2012.pdf')
    expect(screen.getByRole('heading', { name: /Code fiscal haïtien — Moniteur spécial no 48-A/ })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Consulter le PDF officiel' })[1]).toHaveAttribute('href', 'https://dgi.gouv.ht/wp-content/uploads/2026/10/Code-Fiscal.pdf')
    expect(screen.getByRole('heading', { name: /Code civil d’Haïti — édition numérisée de 1864/ })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Consulter le PDF/ })[0]).toHaveAttribute('href', 'https://omrh.gouv.ht/Media/Publications/1-Constitution/Constitution1987Amend%C3%A9eJuin2012.pdf')
    expect(screen.getAllByRole('link', { name: /Télécharger/ })[0]).toHaveAttribute('href', '/resources/legal/haiti-constitution-1987-amended-copy.pdf')
    const constitutionCard = screen.getByRole('heading', { name: 'Constitution de 1987 amendée — copie fournie' }).closest('article')
    const penalCodeCard = screen.getByRole('heading', { name: /Code pénal haïtien/ }).closest('article')
    expect(within(constitutionCard).getByText(/l’assistant ne répond pas à partir de ce document/)).toBeInTheDocument()
    expect(within(penalCodeCard).getByText(/l’assistant ne répond pas à partir de ce document/)).toBeInTheDocument()
  })

  it('searches and filters the catalog without an AI service', () => {
    renderLibrary()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher dans la bibliothèque documentaire' }), { target: { value: '2022' } })
    expect(screen.getByRole('heading', { name: /Code pénal haïtien/ })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Constitution de 1987 amendée/ })).not.toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher dans la bibliothèque documentaire' }), { target: { value: '' } })
    fireEvent.change(screen.getByLabelText('Type de document'), { target: { value: 'constitution' } })
    const results = screen.getByRole('heading', { name: 'Textes juridiques haïtiens' }).closest('section')
    expect(within(results).getAllByRole('heading', { name: /Constitution de 1987 amendée/ })).toHaveLength(2)
    expect(within(results).queryByRole('heading', { name: /Code pénal haïtien/ })).not.toBeInTheDocument()
  })

  it('shows an empty state for an unmatched search', () => {
    renderLibrary()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher dans la bibliothèque documentaire' }), { target: { value: 'aucun résultat' } })
    expect(screen.getByText('Aucun document correspondant')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Réinitialiser les filtres' }))
    expect(screen.getByRole('heading', { name: /Code pénal haïtien/ })).toBeInTheDocument()
  })

  it('finds records by their linked institution/source label', () => {
    renderLibrary()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher dans la bibliothèque documentaire' }), { target: { value: 'MEF' } })
    expect(screen.getAllByRole('heading', { name: /Constitution de 1987/ })).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: /Code pénal/ })).not.toBeInTheDocument()
  })
})

