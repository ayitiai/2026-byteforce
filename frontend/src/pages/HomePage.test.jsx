import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import HomePage from './HomePage.jsx'

const access = vi.hoisted(() => ({ value: { ready: true, signInRequired: true } }))
vi.mock('../hooks/useAssistantAccess.js', () => ({ useAssistantAccess: () => access.value }))

function Where() {
  const { pathname, search, hash } = useLocation()
  return <output>{pathname + search + hash}</output>
}

const renderHome = () => render(<MemoryRouter><HomePage /><Where /></MemoryRouter>)

describe('HomePage', () => {
  it('tells guests, before they send, that an answer needs an account', () => {
    access.value = { ready: true, signInRequired: true }
    renderHome()
    expect(screen.getByText(/Un compte est nécessaire/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute('href', '/inscription')
  })

  it('does not say so to someone signed in', () => {
    access.value = { ready: true, signInRequired: false }
    renderHome()
    expect(screen.queryByText(/Un compte est nécessaire/)).not.toBeInTheDocument()
  })

  it('has one main action and one way to look around', async () => {
    renderHome()
    expect(screen.getByRole('link', { name: 'Accéder à JuriPredict AI' })).toHaveAttribute('href', '/assistant')
    await userEvent.setup().click(screen.getByRole('link', { name: 'Découvrir la plateforme' }))
    expect(screen.getByText('/#fonctionnalites')).toBeInTheDocument()
    expect(document.getElementById('fonctionnalites')).toBeInTheDocument()
  })

  it('searches from the home page, and leads to the field when it is empty', async () => {
    renderHome()
    const user = userEvent.setup()
    const field = screen.getByLabelText('Rechercher dans les articles')
    await user.click(screen.getByRole('button', { name: 'Rechercher' }))
    expect(field).toHaveFocus()
    await user.type(field, 'liberté d’expression{Enter}')
    expect(screen.getByText(`/base-juridique?q=${encodeURIComponent('liberté d’expression')}`)).toBeInTheDocument()
  })

  it('names the founders exactly', () => {
    renderHome()
    const founders = screen.getByRole('heading', { name: 'ByteForce, l’équipe fondatrice' }).closest('section')
    expect(founders).toHaveTextContent('Desulma JhonsleyCEO & FounderRalph MeusCo-FounderGassendy J. ReneCo-Founder')
  })

  it('separates what the assistant answers on from what can only be read', () => {
    renderHome()
    const answers = screen.getByRole('heading', { name: 'L’assistant répond sur' }).parentElement
    expect(answers).toHaveTextContent('Constitution')
    expect(answers).toHaveTextContent('Code pénal')
    expect(answers).not.toHaveTextContent(/Code civil|France/)
  })
})
