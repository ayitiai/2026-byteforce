import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App.jsx'
import { useConversations } from '../../stores/conversations.store.js'
import { useLibrary } from '../../stores/library.store.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'
import { useUi } from '../../stores/ui.store.js'

// These flows check the answer notices, which are hidden by default
// (VITE_SHOW_ANSWER_NOTICES); show them here.
vi.mock('../../services/config.js', async (importOriginal) => ({ ...(await importOriginal()), SHOW_ANSWER_NOTICES: true }))
// The shell flows use the assistant, which guests cannot (ChatPage.access.test.jsx):
// keep sign-in off whatever a developer's .env says.
vi.mock('../../services/auth.js', async (importOriginal) => ({ ...(await importOriginal()), isAuthConfigured: () => false }))

const now = new Date().toISOString()
const yesterday = new Date(Date.now() - 864e5).toISOString()

function seed() {
  useConversations.setState({
    loadError: '',
    pending: {},
    errors: {},
    conversations: [
      { id: 'a', title: 'Garde à vue', updatedAt: now, pinned: false, archived: false, messages: [
        { id: 'm1', role: 'user', content: 'Quels droits ?', createdAt: now },
        { id: 'm2', role: 'assistant', content: 'Réponse du service', createdAt: now, citations: [] },
      ] },
      { id: 'b', title: 'Contrat de bail', updatedAt: yesterday, pinned: false, archived: false, messages: [
        { id: 'm3', role: 'user', content: 'Clause de résiliation', createdAt: yesterday },
      ] },
    ],
  })
}

// Routes are lazy-loaded: wait for the shell and the chat composer.
async function renderAt(path) {
  const user = userEvent.setup()
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('complementary', { name: 'Navigation principale' })
  await screen.findByLabelText('Votre question juridique')
  return { user, ...view }
}

beforeEach(() => {
  localStorage.clear()
  usePreferences.setState({ ...PREFERENCE_DEFAULTS, theme: 'light' })
  useLibrary.setState({ items: [] })
  useUi.setState({ mobileSidebarOpen: false, searchOpen: false, settingsOpen: false, conversationDialog: null })
  seed()
})

describe('application shell', () => {
  it('groups the history by date and opens a conversation', async () => {
    const { user } = await renderAt('/assistant')
    const history = screen.getByRole('navigation', { name: 'Historique des conversations' })
    expect(within(history).getByRole('region', { name: 'Aujourd’hui' })).toHaveTextContent('Garde à vue')
    expect(within(history).getByRole('region', { name: 'Hier' })).toHaveTextContent('Contrat de bail')

    await user.click(within(history).getByRole('link', { name: 'Garde à vue' }))
    expect(await screen.findByText('Réponse du service')).toBeInTheDocument()
  })

  it('collapses the sidebar to a rail and remembers it', async () => {
    const { user } = await renderAt('/assistant')
    await user.click(screen.getByRole('button', { name: 'Fermer la barre latérale' }))
    expect(usePreferences.getState().sidebarCollapsed).toBe(true)
    expect(screen.queryByRole('navigation', { name: 'Historique des conversations' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ouvrir la barre latérale' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('searches message contents with Ctrl+K and opens the result', async () => {
    const { user } = await renderAt('/assistant')
    await user.keyboard('{Control>}k{/Control}')
    const input = await screen.findByRole('combobox', { name: 'Rechercher dans les conversations' })
    await user.type(input, 'resiliation')
    const options = screen.getAllByRole('option')
    expect(options[1]).toHaveTextContent('Contrat de bail')
    await user.keyboard('{ArrowDown}{Enter}')
    expect(await screen.findByText('Clause de résiliation')).toBeInTheDocument()
  })

  it('renames and deletes a conversation through its menu', async () => {
    const { user } = await renderAt('/assistant/c/a')
    await user.click(screen.getByRole('button', { name: 'Actions pour Garde à vue' }))
    await user.click(screen.getByRole('menuitem', { name: 'Renommer' }))
    const input = screen.getByRole('textbox', { name: 'Titre de la conversation' })
    await user.clear(input)
    await user.type(input, 'Droits du gardé à vue{Enter}')
    expect(useConversations.getState().getConversation('a').title).toBe('Droits du gardé à vue')

    await user.click(screen.getByRole('button', { name: 'Actions pour Droits du gardé à vue' }))
    await user.click(screen.getByRole('menuitem', { name: 'Supprimer' }))
    const dialog = screen.getByRole('dialog', { name: 'Supprimer la conversation ?' })
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }))
    expect(useConversations.getState().getConversation('a')).toBeUndefined()
    expect(await screen.findByText('Posez votre question sur le droit haïtien')).toBeInTheDocument()
  })

  it('applies the theme chosen in settings', async () => {
    const { user, container } = await renderAt('/assistant')
    await user.click(screen.getByRole('button', { name: 'Paramètres' }))
    await user.click(await screen.findByRole('radio', { name: 'Sombre' }))
    expect(container.querySelector('[data-theme]')).toHaveAttribute('data-theme', 'dark')
    await act(async () => user.keyboard('{Escape}'))
    expect(screen.queryByRole('dialog', { name: 'Paramètres' })).not.toBeInTheDocument()
  })
})

describe('voice conversation', () => {
  it('opens from the empty composer and explains that the voice agent is not connected', async () => {
    const { user } = await renderAt('/assistant')
    await user.click(screen.getByRole('button', { name: 'Démarrer une conversation vocale' }))
    const dialog = await screen.findByRole('dialog', { name: 'Conversation vocale' })
    expect(within(dialog).getByText('Service vocal non connecté')).toBeInTheDocument()
    await user.click(within(dialog).getAllByRole('button', { name: 'Fermer' }).at(-1))
    expect(screen.queryByRole('dialog', { name: 'Conversation vocale' })).not.toBeInTheDocument()
  })

  it('replaces the voice button with send once text is typed', async () => {
    const { user } = await renderAt('/assistant')
    await user.type(screen.getByRole('textbox', { name: 'Votre question juridique' }), 'Bonjour')
    expect(screen.queryByRole('button', { name: 'Démarrer une conversation vocale' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Envoyer le message' })).toBeEnabled()
  })
})

describe('jurisdictions and citations', () => {
  it('keeps the input bar simple and offers integrated jurisdictions in the settings', async () => {
    const { user } = await renderAt('/assistant')
    expect(screen.queryByRole('button', { name: /Juridictions/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Paramètres' }))
    await user.click(screen.getByRole('tab', { name: 'Personnalisation' }))
    expect(screen.getByRole('checkbox', { name: /Haïti/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /France/ })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /Haïti/ }))
    expect(usePreferences.getState().jurisdictions).toEqual(['HT'])
  })

  it('shows every available citation field, limitations and jurisdictions', async () => {
    useConversations.getState().setMessages('a', (messages) => [
      ...messages,
      {
        id: 'm9',
        role: 'assistant',
        content: 'Réponse avec sources',
        createdAt: now,
        jurisdictions: ['HT'],
        limitations: ['Les textes récents ne sont pas encore intégrés.'],
        citations: [{ document: 'Code civil haïtien', article: '1168', jurisdiction: 'HT', version: 'Éd. 2020', date: '2020-05-01', source_url: 'https://example.org/cc' }],
      },
    ])
    await renderAt('/assistant/c/a')
    const sources = await screen.findByRole('region', { name: 'Sources juridiques' })
    expect(sources).toHaveTextContent('Code civil haïtien · Art. 1168')
    expect(sources).toHaveTextContent('Haïti')
    expect(sources).toHaveTextContent('Version : Éd. 2020')
    expect(sources).toHaveTextContent('1 mai 2020')
    expect(within(sources).getByRole('link', { name: /Consulter la source/ })).toHaveAttribute('href', 'https://example.org/cc')
    expect(screen.getByRole('complementary', { name: 'Limites de la réponse' })).toHaveTextContent('pas encore intégrés')
  })
})

describe('answer language and engine', () => {
  it('switches the assistant to the Kreyòl RAG and the pre-trained mode', async () => {
    const { user } = await renderAt('/assistant')
    await user.click(screen.getByRole('button', { name: 'JuriPredict Pro' }))
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(4)
    await user.click(screen.getByRole('menuitemradio', { name: 'Kreyòl ayisyen' }))
    expect(usePreferences.getState().responseLanguage).toBe('ht-HT')
    expect(screen.getByLabelText('Votre question juridique')).toHaveAttribute('placeholder', 'Poze yon kesyon sou lwa ayisyen yo…')

    await user.click(screen.getByRole('button', { name: 'JuriPredict Pro' }))
    expect(screen.queryByText(/RAG|entraîné/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('menuitemradio', { name: 'Standard' }))
    expect(usePreferences.getState().engine).toBe('pretrained')
    expect(screen.getByRole('button', { name: 'JuriPredict Standard' })).toBeInTheDocument()
  })

  it('flags pre-trained answers as not grounded in documents', async () => {
    useConversations.getState().setMessages('a', (messages) => [
      ...messages,
      { id: 'm10', role: 'assistant', content: 'Réponse du modèle', createdAt: now, engine: 'pretrained', language: 'fr', citations: [] },
    ])
    await renderAt('/assistant/c/a')
    expect(screen.getByText(/aucune source ne l’appuie/)).toBeInTheDocument()
  })
})

describe('ephemeral conversation', () => {
  it('switches the new conversation screen to ephemeral and hides the voice button', async () => {
    const { user } = await renderAt('/assistant')
    await user.click(screen.getByRole('button', { name: 'Conversation éphémère' }))
    expect(await screen.findByRole('heading', { name: 'Conversation éphémère' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quitter la conversation éphémère' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: 'Démarrer une conversation vocale' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Personnaliser' }))
    expect(screen.getByRole('switch', { name: 'Conversations éphémères' })).toHaveAttribute('aria-checked', 'true')
  })

  it('stays out of the history and search, without share or save actions', async () => {
    useConversations.setState((state) => ({
      conversations: [
        { id: 'e', title: 'Secret', updatedAt: now, pinned: false, archived: false, ephemeral: true, messages: [
          { id: 'e1', role: 'user', content: 'Question', createdAt: now },
          { id: 'e2', role: 'assistant', content: 'Réponse', createdAt: now, citations: [] },
        ] },
        ...state.conversations,
      ],
    }))
    const { user } = await renderAt('/assistant/c/e')
    expect(screen.getByText('Éphémère')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Secret' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Partager$/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Enregistrer' })).not.toBeInTheDocument()

    await user.click(within(screen.getByRole('complementary', { name: 'Navigation principale' })).getByRole('button', { name: /Nouvelle conversation/ }))
    await vi.waitFor(() => expect(useConversations.getState().getConversation('e')).toBeUndefined())
  })
})

describe('library', () => {
  it('saves an answer and finds it in the library', async () => {
    const { user } = await renderAt('/assistant/c/a')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(useLibrary.getState().items).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Enregistré' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('link', { name: 'Mes enregistrements' }))
    const search = await screen.findByRole('searchbox', { name: 'Rechercher dans mes enregistrements' })
    expect(screen.getByText('Réponse du service')).toBeInTheDocument()
    await user.type(search, 'introuvable')
    expect(screen.getByText('Aucun élément ne correspond.')).toBeInTheDocument()

    await user.clear(search)
    await user.click(screen.getByRole('button', { name: 'Retirer de mes enregistrements' }))
    expect(useLibrary.getState().items).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Annuler' }))
    expect(useLibrary.getState().items).toHaveLength(1)
  })
})

describe('skills', () => {
  it('opens a guide and prepares its question in the assistant', async () => {
    const { user } = await renderAt('/assistant')
    await user.click(screen.getByRole('link', { name: 'Guides' }))
    await user.click(await screen.findByRole('link', { name: /Rédiger un courrier juridique/ }))
    await user.click(await screen.findByRole('button', { name: /Essayer dans l’assistant/ }))
    expect(await screen.findByLabelText('Votre question juridique')).toHaveValue(
      'Aide-moi à rédiger un brouillon de courrier à [destinataire] au sujet de [objet]. Faits : [faits essentiels]. Ton souhaité : [neutre, ferme ou conciliant].',
    )
  })
})
