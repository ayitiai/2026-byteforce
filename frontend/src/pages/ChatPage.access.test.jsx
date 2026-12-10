import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ChatPage from './ChatPage.jsx'
import { readPendingQuestion } from '../lib/pendingQuestion.js'
import { useConversations } from '../stores/conversations.store.js'
import { useSession } from '../stores/session.store.js'

// Sign-in is configured (as on the deployed site) and answers are not simulated.
vi.mock('../services/auth.js', async (importOriginal) => ({ ...(await importOriginal()), isAuthConfigured: () => true }))
vi.mock('../services/config.js', async (importOriginal) => ({ ...(await importOriginal()), USE_MOCKS: false }))
const sendMessage = vi.fn(() => 'new-conversation')
vi.mock('../hooks/useChat.js', async (importOriginal) => ({ ...(await importOriginal()), sendMessage: (...args) => sendMessage(...args) }))

function Where() {
  const location = useLocation()
  return <output data-testid="where">{location.pathname}{location.search}</output>
}

function renderAssistant(entry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/assistant" element={<ChatPage />} />
        <Route path="/assistant/c/:conversationId" element={<ChatPage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  sessionStorage.clear()
  sendMessage.mockClear()
  useConversations.setState({ conversations: [], pending: {}, errors: {}, loadError: '' })
})

describe('assistant access for guests', () => {
  it('asks a guest to sign in instead of showing the composer', () => {
    useSession.setState({ user: null, ready: true })
    renderAssistant('/assistant')
    expect(screen.getByRole('heading', { name: 'Connectez-vous pour poser une question' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Votre question juridique')).toBeNull()
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/connexion?next=%2Fassistant')
    expect(screen.getByRole('link', { name: 'Créer un compte' })).toHaveAttribute('href', '/inscription')
  })

  it('shows a guest the sign-in block at once, before the session check answers', () => {
    useSession.setState({ user: null, ready: false })
    renderAssistant('/assistant')
    expect(screen.getByRole('heading', { name: 'Connectez-vous pour poser une question' })).toBeInTheDocument()
  })

  it('shows the composer at once when this browser holds a session', () => {
    localStorage.setItem('sb-project-auth-token', 'x')
    try {
      useSession.setState({ user: null, ready: false })
      renderAssistant('/assistant')
      expect(screen.getByLabelText('Votre question juridique')).toBeInTheDocument()
    } finally {
      localStorage.removeItem('sb-project-auth-token')
    }
  })

  it('keeps a question handed over by the home page instead of sending it', () => {
    useSession.setState({ user: null, ready: true })
    renderAssistant({ pathname: '/assistant', state: { prompt: 'Durée du mandat ?', send: true } })
    expect(sendMessage).not.toHaveBeenCalled()
    expect(readPendingQuestion()).toBe('Durée du mandat ?')
    expect(screen.getByText(/Votre question est conservée/)).toBeInTheDocument()
  })

  it('waits for the session check before sending a handed-over question', () => {
    useSession.setState({ user: null, ready: false })
    renderAssistant({ pathname: '/assistant', state: { prompt: 'Durée du mandat ?', send: true } })
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('sends a handed-over question for a signed-in user', () => {
    useSession.setState({ user: { id: 'u1', email: 'a@example.test' }, ready: true })
    renderAssistant({ pathname: '/assistant', state: { prompt: 'Durée du mandat ?', send: true } })
    expect(sendMessage).toHaveBeenCalledWith({ content: 'Durée du mandat ?', ephemeral: false })
    expect(screen.getByTestId('where')).toHaveTextContent('/assistant/c/new-conversation')
  })

  it('puts the kept question back in the composer after sign-in, and forgets it once sent', async () => {
    sessionStorage.setItem('juripredict.pendingQuestion', 'Durée du mandat ?')
    useSession.setState({ user: { id: 'u1', email: 'a@example.test' }, ready: true })
    renderAssistant('/assistant')
    const composer = screen.getByLabelText('Votre question juridique')
    expect(composer).toHaveValue('Durée du mandat ?')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le message' }))
    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ content: 'Durée du mandat ?' }))
    expect(readPendingQuestion()).toBe('')
  })

  it('sends a guest who picks a suggestion to sign-in, keeping the suggestion', async () => {
    useSession.setState({ user: null, ready: true })
    renderAssistant('/assistant')
    await userEvent.click(screen.getByRole('button', { name: /droits fondamentaux/ }))
    expect(sendMessage).not.toHaveBeenCalled()
    expect(readPendingQuestion()).toMatch(/droits fondamentaux/)
    expect(screen.getByTestId('where')).toHaveTextContent('/connexion?next=%2Fassistant')
  })
})
