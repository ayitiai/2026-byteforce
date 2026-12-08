import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { describeAppError, isChunkLoadError } from '../../lib/appErrors.js'
import RouteErrorBoundary from './RouteErrorBoundary.jsx'

function Thrower({ error }) {
  throw error
}

afterEach(() => vi.restoreAllMocks())

describe('app error classification', () => {
  it('recognises lazy chunk failures from every major browser', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /assets/AboutPage-1.js'))).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  it('says offline, outdated or unexpected', () => {
    const chunk = new TypeError('Failed to fetch dynamically imported module')
    expect(describeAppError(chunk, false)).toBe('offline')
    expect(describeAppError(chunk, true)).toBe('outdated')
    expect(describeAppError(new Error('boom'), true)).toBe('unexpected')
  })
})

describe('RouteErrorBoundary', () => {
  it('replaces a crashed page with an explanation and a reload action instead of a blank screen', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <RouteErrorBoundary resetKey="/a">
        <Thrower error={new Error('boom')} />
      </RouteErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cette page n’a pas pu s’afficher' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Recharger la page/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/')
  })

  it('logs only the error name and message, never component data', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <RouteErrorBoundary resetKey="/a">
        <Thrower error={new Error('boom')} />
      </RouteErrorBoundary>,
    )
    expect(log).toHaveBeenCalledWith('Route rendering failed:', 'Error', 'boom')
  })

  it('explains that an unvisited page is not available offline', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    render(
      <RouteErrorBoundary resetKey="/a">
        <Thrower error={new TypeError('Failed to fetch dynamically imported module')} />
      </RouteErrorBoundary>,
    )
    expect(screen.getByRole('heading', { name: 'Cette page n’est pas encore disponible hors ligne' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Réessayer/ })).toBeInTheDocument()
  })

  it('recovers when the route changes', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { rerender } = render(
      <RouteErrorBoundary resetKey="/a">
        <Thrower error={new Error('boom')} />
      </RouteErrorBoundary>,
    )
    rerender(
      <RouteErrorBoundary resetKey="/b">
        <p>Autre page</p>
      </RouteErrorBoundary>,
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Autre page')).toBeInTheDocument()
  })
})
