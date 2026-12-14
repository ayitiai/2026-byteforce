import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import MethodologyPage from './MethodologyPage.jsx'

describe('MethodologyPage', () => {
  it('states the method and its limits, and sends corrections to the Contact page', () => {
    const { container } = render(<MemoryRouter><MethodologyPage /></MemoryRouter>)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Signalez une erreur via la page Contact' })).toHaveAttribute('href', '/support')
    expect(container).toHaveTextContent('La copie du Code pénal utilisée est en attente d’authentification.')
    expect(container).toHaveTextContent('Le mode Standard répond sans consulter les textes')
  })

  it('makes no promise of delay, accuracy or completeness', () => {
    const { container } = render(<MemoryRouter><MethodologyPage /></MemoryRouter>)
    expect(container.textContent).not.toMatch(/délai|sous \d|heures|jours|garanti|certifi|exhausti|toujours exact/i)
  })
})
