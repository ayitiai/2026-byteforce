import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SiteFooter from '../components/layout/SiteFooter.jsx'
import { openMailApp } from '../lib/supportMessage.js'
import SupportPage from './SupportPage.jsx'

vi.mock('../lib/supportMessage.js', async (importOriginal) => ({
  ...(await importOriginal()),
  openMailApp: vi.fn(),
}))

function renderWithRouter(ui) {
  const user = userEvent.setup()
  render(<MemoryRouter>{ui}</MemoryRouter>)
  return user
}

describe('SupportPage', () => {
  beforeEach(() => vi.mocked(openMailApp).mockClear())

  it('says honestly that the support address is not active yet', () => {
    renderWithRouter(<SupportPage />)
    expect(screen.getByText(/support@juripredictai\.com n’est pas encore active/)).toBeInTheDocument()
  })

  it('does not open the mail app while fields are invalid, and focuses the first error', async () => {
    const user = renderWithRouter(<SupportPage />)
    await user.click(screen.getByRole('button', { name: 'Préparer le courriel' }))
    expect(openMailApp).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Nom')).toHaveFocus()
    expect(screen.getByLabelText('Nom')).toHaveAccessibleDescription('Indiquez votre nom.')
  })

  it('prepares the email in the visitor’s mail app', async () => {
    const user = renderWithRouter(<SupportPage />)
    await user.type(screen.getByLabelText('Nom'), 'Marie Joseph')
    await user.type(screen.getByLabelText('Votre courriel'), 'marie@example.org')
    await user.selectOptions(screen.getByLabelText('Sujet'), 'bug')
    await user.type(screen.getByLabelText('Message'), 'La page des ressources ne se charge pas sur mon téléphone.')
    await user.click(screen.getByRole('button', { name: 'Préparer le courriel' }))

    expect(openMailApp).toHaveBeenCalledTimes(1)
    const url = vi.mocked(openMailApp).mock.calls[0][0]
    expect(url).toMatch(/^mailto:support@juripredictai\.com\?subject=/)
    expect(decodeURIComponent(url)).toContain('Signaler un problème technique — Marie Joseph')
    expect(screen.getByText(/Votre messagerie devrait s’ouvrir/)).toBeInTheDocument()
  })
})

describe('SiteFooter', () => {
  it('links to the support page and to the official social accounts in a new tab', () => {
    renderWithRouter(<SiteFooter />)
    const info = screen.getByRole('navigation', { name: 'Informations' })
    expect(within(info).getByRole('link', { name: 'Contact et support' })).toHaveAttribute('href', '/support')
    expect(screen.getByRole('link', { name: /Un projet de l’équipe\s*ByteForce/ })).toHaveAttribute('href', '/a-propos#byteforce')
    for (const [name, href] of [
      ['LinkedIn', 'https://www.linkedin.com/company/byteforce-juripredictai/'],
      ['Facebook', 'https://www.facebook.com/share/1CDsCcmFEU/'],
      ['Instagram', 'https://www.instagram.com/byteforce2026/'],
    ]) {
      const link = within(info).getByRole('link', { name: `${name} (nouvel onglet)` })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
  })
})
