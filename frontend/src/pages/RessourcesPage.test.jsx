import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { SOCIAL_LINKS } from '../data/socialLinks.js'
import App from '../App.jsx'
import RessourcesPage from './RessourcesPage.jsx'

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

function renderAt(path) {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ressources" element={<RessourcesPage />} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>,
  )
  return user
}

describe('RessourcesPage', () => {
  it('opens on the Haitian texts, with a single search, and switches to the directory', async () => {
    const user = renderAt('/ressources')
    expect(screen.getByRole('heading', { name: 'Textes juridiques haïtiens' })).toBeInTheDocument()
    expect(screen.getAllByRole('searchbox')).toHaveLength(1)
    expect(screen.getByRole('link', { name: /Textes haïtiens/ })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: /Annuaire par pays/ }))
    expect(screen.getByRole('radiogroup', { name: 'Pays ou juridiction' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Textes juridiques haïtiens' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('searchbox')).toHaveLength(1)
  })

  it('guides a resident through country, province and domain', async () => {
    const user = renderAt('/ressources?vue=annuaire')
    await user.click(screen.getByRole('radio', { name: /Canada/ }))
    expect(screen.getByText(/concernent le droit applicable dans ce pays/)).toHaveTextContent('Canada')
    await user.click(screen.getByRole('radio', { name: 'Québec' }))
    await user.selectOptions(screen.getByLabelText('Domaine juridique'), 'labor-abroad')

    expect(screen.getByTestId('location')).toHaveTextContent('/ressources?pays=CA&region=QC&domaine=labor-abroad')
    const cards = within(screen.getByRole('region', { name: 'Résultats' })).getAllByRole('article')
    expect(cards.length).toBeGreaterThan(0)
    cards.forEach((card) => expect(card).toHaveTextContent('Canada'))
    expect(screen.getByRole('heading', { name: /CNESST/ })).toBeInTheDocument()
  })

  it('shows an actionable empty state and resets the filters', async () => {
    const user = renderAt('/ressources?pays=US&domaine=privacy')
    expect(screen.getByText('Aucune ressource ne correspond')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Toutes les ressources : États-Unis' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/ressources?pays=US')
    expect(within(screen.getByRole('region', { name: 'Résultats' })).getAllByRole('article')).toHaveLength(10)

    await user.click(screen.getByRole('button', { name: 'Tout effacer' }))
    // Still in the directory: clearing the filters must not switch views.
    expect(screen.getByTestId('location').textContent).toBe('/ressources?vue=annuaire')
    expect(screen.getByRole('radiogroup', { name: 'Pays ou juridiction' })).toBeInTheDocument()
  })

  it('labels the verification status of each resource', () => {
    renderAt('/ressources?pays=CA&region=QC')
    const cnesst = screen.getByRole('heading', { name: /CNESST/ }).closest('article')
    expect(within(cnesst).getByText('Lien non vérifié')).toBeInTheDocument()
    const educaloi = screen.getByRole('heading', { name: 'Éducaloi' }).closest('article')
    expect(within(educaloi).getByText(/Lien vérifié le 1 novembre 2026/)).toBeInTheDocument()
    expect(within(educaloi).getByRole('link', { name: /Consulter la ressource/ })).toHaveAttribute('href', 'https://educaloi.qc.ca/')
  })
})

describe('site footer', () => {
  it('only links to routes that exist', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/a-propos']}>
        <App />
      </MemoryRouter>,
    )
    const known = ['/', '/assistant', '/ressources', '/base-juridique', '/a-propos', '/avertissement-juridique', '/methodologie', '/support']
    const social = SOCIAL_LINKS.map(({ url }) => url)
    const links = within(container.querySelector('footer')).getAllByRole('link')
    expect(links.length).toBeGreaterThan(15)
    links.forEach((link) => {
      const href = link.getAttribute('href')
      // External links are only the official social accounts, opened in a new tab.
      if (/^https?:/.test(href)) {
        expect(social, href).toContain(href)
        expect(link).toHaveAttribute('target', '_blank')
        return
      }
      const { pathname } = new URL(href, 'http://localhost')
      expect(known, href).toContain(pathname)
    })
    // Pages that do not exist yet are not listed at all (no « bientôt » placeholder).
    expect(within(container.querySelector('footer')).queryByText(/bientôt/i)).toBeNull()
  })
})
