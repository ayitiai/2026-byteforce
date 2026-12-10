import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import HomePage from './HomePage.jsx'

const access = vi.hoisted(() => ({ value: { ready: true, signInRequired: true } }))
vi.mock('../hooks/useAssistantAccess.js', () => ({ useAssistantAccess: () => access.value }))

const renderHome = () => render(<MemoryRouter><HomePage /></MemoryRouter>)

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

  it('separates what the assistant answers on from what can only be read', () => {
    renderHome()
    const answers = screen.getByRole('heading', { name: 'L’assistant répond sur' }).parentElement
    expect(answers).toHaveTextContent('Constitution')
    expect(answers).toHaveTextContent('Code pénal')
    expect(answers).not.toHaveTextContent(/Code civil|France/)
  })
})
