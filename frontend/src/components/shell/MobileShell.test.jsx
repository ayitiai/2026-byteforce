import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App.jsx'
import { usePwa } from '../../lib/pwa.js'
import { useConversations } from '../../stores/conversations.store.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'
import { useUi } from '../../stores/ui.store.js'

vi.mock('../../services/auth.js', async (importOriginal) => ({ ...(await importOriginal()), isAuthConfigured: () => false }))
vi.mock('../../services/config.js', async (importOriginal) => ({ ...(await importOriginal()), SHOW_ANSWER_NOTICES: true }))

const desktopMatchMedia = window.matchMedia
const now = new Date().toISOString()

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
}

beforeEach(() => {
  // A phone: narrow screen, finger.
  window.matchMedia = (query) => ({ matches: /coarse/.test(query), media: query, addEventListener() {}, removeEventListener() {} })
  sessionStorage.clear()
  localStorage.clear()
  usePreferences.setState({ ...PREFERENCE_DEFAULTS, theme: 'light' })
  useUi.setState({ mobileSidebarOpen: false, settingsOpen: false, installOpen: false })
  useConversations.setState({
    loadError: '', pending: {}, errors: {},
    conversations: [{ id: 'a', title: 'Garde à vue', updatedAt: now, pinned: false, archived: false, messages: [
      { id: 'm1', role: 'user', content: 'Quels droits ?', createdAt: now },
    ] }],
  })
})

afterEach(() => {
  window.matchMedia = desktopMatchMedia
  usePwa.setState({ online: true, backOnline: false, standalone: false, installed: false, guide: null })
})

describe('phone navigation', () => {
  it('reaches the main sections in one touch', async () => {
    renderAt('/assistant')
    const sections = await screen.findByRole('navigation', { name: 'Sections' })
    expect(within(sections).getAllByRole('link').map((link) => link.textContent)).toEqual(['Assistant', 'Recherche', 'Textes', 'Enregistrés'])
    expect(within(sections).getByRole('link', { name: 'Assistant' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(within(sections).getByRole('link', { name: 'Enregistrés' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Mes enregistrements' })).toBeInTheDocument()
  })

  it('leaves the whole screen to an open conversation', async () => {
    renderAt('/assistant/c/a')
    await screen.findByLabelText('Votre question juridique')
    expect(screen.queryByRole('navigation', { name: 'Sections' })).not.toBeInTheDocument()
  })

  it('offers the latest conversations on the welcome screen', async () => {
    renderAt('/assistant')
    const recent = await screen.findByRole('region', { name: 'Reprendre' })
    expect(within(recent).getByRole('link', { name: 'Garde à vue' })).toHaveAttribute('href', '/assistant/c/a')
  })

  it('shows public pages inside the installed app, without the website footer', async () => {
    usePwa.setState({ standalone: true, installed: true })
    renderAt('/ressources')
    expect(await screen.findByRole('heading', { level: 1, name: 'Textes et ressources' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('keeps the website header and footer in a browser', async () => {
    renderAt('/ressources')
    expect(await screen.findByRole('heading', { level: 1, name: 'Textes et ressources' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })
})

describe('installing from the menu', () => {
  it('explains the steps for this device', async () => {
    usePwa.setState({ guide: 'ios-safari' })
    renderAt('/assistant')
    await screen.findByLabelText('Votre question juridique')
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir la navigation' }))
    await userEvent.click(screen.getByRole('button', { name: 'Installer l’application' }))
    expect(screen.getByRole('dialog', { name: 'Installer JuriPredict' })).toHaveTextContent('bouton Partager de Safari')
  })

  it('is not offered once installed', async () => {
    usePwa.setState({ guide: 'ios-safari', installed: true })
    renderAt('/assistant')
    await screen.findByLabelText('Votre question juridique')
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir la navigation' }))
    expect(screen.queryByRole('button', { name: 'Installer l’application' })).not.toBeInTheDocument()
  })
})

describe('question being typed', () => {
  it('survives a reload', async () => {
    const view = renderAt('/assistant')
    await userEvent.type(await screen.findByLabelText('Votre question juridique'), 'Quelles peines pour vol')
    view.unmount()
    renderAt('/assistant')
    expect(await screen.findByLabelText('Votre question juridique')).toHaveValue('Quelles peines pour vol')
  })

  it('is never kept for an ephemeral conversation', async () => {
    renderAt('/assistant?ephemere=1')
    await userEvent.type(await screen.findByLabelText('Votre question juridique'), 'Question privée')
    expect(sessionStorage.length).toBe(0)
  })

  it('stays in the field offline instead of being sent', async () => {
    usePwa.setState({ online: false })
    renderAt('/assistant')
    const field = await screen.findByLabelText('Votre question juridique')
    await userEvent.type(field, 'Quelles peines')
    expect(screen.getByRole('button', { name: 'Envoi impossible hors ligne' })).toBeDisabled()
    expect(field).toHaveValue('Quelles peines')
  })
})

describe('answer announcement', () => {
  it('says once that the answer arrived, with its reliability state', async () => {
    useConversations.setState({ pending: { a: true } })
    renderAt('/assistant/c/a')
    await screen.findByLabelText('Votre question juridique')
    act(() => {
      useConversations.setState((state) => ({
        pending: {},
        conversations: state.conversations.map((conversation) => ({
          ...conversation,
          messages: [...conversation.messages, { id: 'm2', role: 'assistant', content: 'Texte', createdAt: now, citations: [] }],
        })),
      }))
    })
    expect(screen.getAllByText('Réponse reçue. Sans source documentaire.')).toHaveLength(1)
  })
})
