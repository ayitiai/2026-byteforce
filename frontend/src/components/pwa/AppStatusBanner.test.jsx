import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { trackUpdates, usePwa } from '../../lib/pwa.js'
import { useConversations } from '../../stores/conversations.store.js'
import AppStatusBanner from './AppStatusBanner.jsx'

afterEach(() => {
  usePwa.setState({ online: true, updateReady: false, backOnline: false })
  useConversations.setState({ pending: {} })
})

function fakeRegistration(waiting) {
  const listeners = {}
  return {
    waiting,
    installing: null,
    addEventListener: (type, listener) => (listeners[type] = listener),
  }
}

function fakeContainer() {
  const listeners = []
  return {
    controller: {},
    addEventListener: (type, listener) => type === 'controllerchange' && listeners.push(listener),
    fireControllerChange: () => listeners.forEach((listener) => listener()),
  }
}

describe('AppStatusBanner', () => {
  it('renders nothing while online and up to date', () => {
    const { container } = render(<AppStatusBanner />)
    expect(container).toBeEmptyDOMElement()
  })

  it('tells the user when the device is offline', () => {
    usePwa.setState({ online: false })
    render(<AppStatusBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Vous êtes hors ligne')
  })

  it('says that the connection is back', () => {
    usePwa.setState({ backOnline: true })
    render(<AppStatusBanner />)
    expect(screen.getByRole('status')).toHaveTextContent('Connexion rétablie.')
  })

  it('applies a waiting update only when asked, by messaging the waiting worker', async () => {
    const waiting = { postMessage: vi.fn() }
    trackUpdates(fakeRegistration(waiting), fakeContainer())
    render(<AppStatusBanner />)
    expect(waiting.postMessage).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Mettre à jour/ }))
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(screen.queryByRole('button', { name: /Mettre à jour/ })).not.toBeInTheDocument()
  })

  it('never offers to reload while an answer is being written', () => {
    trackUpdates(fakeRegistration({ postMessage: vi.fn() }), fakeContainer())
    useConversations.setState({ pending: { c1: true } })
    render(<AppStatusBanner />)
    expect(screen.getByRole('button', { name: /Mettre à jour/ })).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('à la fin de la réponse en cours')
  })

  it('can be dismissed for this visit', async () => {
    trackUpdates(fakeRegistration({ postMessage: vi.fn() }), fakeContainer())
    render(<AppStatusBanner />)
    await userEvent.click(screen.getByRole('button', { name: 'Plus tard' }))
    expect(usePwa.getState().updateReady).toBe(false)
  })

  it('does not treat the very first install as an update', () => {
    const container = fakeContainer()
    container.controller = null
    trackUpdates(fakeRegistration({ postMessage: vi.fn() }), container)
    expect(usePwa.getState().updateReady).toBe(false)
  })

  it('reloads only the tab that requested the update, once', async () => {
    const reload = vi.fn()
    const container = fakeContainer()
    trackUpdates(fakeRegistration({ postMessage: vi.fn() }), container, reload)
    // Another tab activated the new version: this one keeps its page.
    container.fireControllerChange()
    expect(reload).not.toHaveBeenCalled()
    render(<AppStatusBanner />)
    await userEvent.click(screen.getByRole('button', { name: /Mettre à jour/ }))
    act(() => container.fireControllerChange())
    act(() => container.fireControllerChange())
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
