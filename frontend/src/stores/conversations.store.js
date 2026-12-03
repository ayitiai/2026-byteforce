import { create } from 'zustand'
import { usePreferences } from './preferences.store.js'

// Same key and array format as the previous assistant page: existing local
// history is read as-is. Replace with a conversation service once the backend
// stores conversations (see README-INTEGRATION.md).
export const CONVERSATIONS_KEY = 'juripredict.conversations.v1'

function loadConversations() {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY)
    if (!raw) return { conversations: [], loadError: '' }
    const value = JSON.parse(raw)
    if (!Array.isArray(value)) throw new Error('Format de données invalide.')
    return { conversations: value, loadError: '' }
  } catch (error) {
    console.error(`Impossible de lire ${CONVERSATIONS_KEY}.`, error)
    return {
      conversations: [],
      loadError: 'Certaines conversations enregistrées n’ont pas pu être lues. Elles ne seront pas écrasées.',
    }
  }
}

export function formatConversationTitle(message) {
  const firstLine = message.trim().split('\n')[0]
  return firstLine.length > 48 ? `${firstLine.slice(0, 48).trim()}…` : firstLine
}

const now = () => new Date().toISOString()

function mapConversation(conversations, id, update) {
  return conversations.map((conversation) =>
    conversation.id === id ? update(conversation) : conversation,
  )
}

export const useConversations = create((set, get) => ({
  ...loadConversations(),
  // Per-conversation request state: { [conversationId]: true }
  pending: {},
  // Per-conversation progressive answer: { [conversationId]: { stage, text } }.
  // Provisional and never persisted; cleared when the request ends.
  streams: {},
  // Per-conversation error message: { [conversationId]: string }
  errors: {},
  // Error category (services/http.js ApiError.kind), used to offer the right action.
  errorKinds: {},
  persistError: '',

  getConversation: (id) => get().conversations.find((conversation) => conversation.id === id),

  createConversation: ({ title = 'Nouvelle conversation', messages = [], ephemeral = false } = {}) => {
    const conversation = {
      id: crypto.randomUUID(),
      title,
      messages,
      updatedAt: now(),
      pinned: false,
      archived: false,
      ...(ephemeral ? { ephemeral: true } : {}),
    }
    set({ conversations: [conversation, ...get().conversations] })
    return conversation
  },

  // Metadata changes (rename, pin, archive) do not reorder the history.
  updateConversation: (id, updates) =>
    set({
      conversations: mapConversation(get().conversations, id, (conversation) => ({
        ...conversation,
        ...updates,
      })),
    }),

  setMessages: (id, update) =>
    set({
      conversations: mapConversation(get().conversations, id, (conversation) => ({
        ...conversation,
        messages: update(conversation.messages),
        updatedAt: now(),
      })),
    }),

  updateMessage: (conversationId, messageId, updates) =>
    set({
      conversations: mapConversation(get().conversations, conversationId, (conversation) => ({
        ...conversation,
        messages: conversation.messages.map((message) =>
          message.id === messageId ? { ...message, ...updates } : message,
        ),
      })),
    }),

  deleteConversation: (id) => {
    const { [id]: _pending, ...pending } = get().pending
    const { [id]: _stream, ...streams } = get().streams ?? {}
    const { [id]: _error, ...errors } = get().errors
    const { [id]: _kind, ...errorKinds } = get().errorKinds ?? {}
    set({
      conversations: get().conversations.filter((conversation) => conversation.id !== id),
      pending,
      streams,
      errors,
      errorKinds,
    })
  },

  clearConversations: () => set({ conversations: [], pending: {}, streams: {}, errors: {}, errorKinds: {}, loadError: '' }),

  setStream: (id, value) => {
    const { [id]: _previous, ...streams } = get().streams ?? {}
    set({ streams: value ? { ...streams, [id]: value } : streams })
  },

  setPending: (id, value) => {
    const { [id]: _previous, ...pending } = get().pending
    set({ pending: value ? { ...pending, [id]: true } : pending })
  },

  setError: (id, message, kind) => {
    const { [id]: _previous, ...errors } = get().errors
    const { [id]: _previousKind, ...errorKinds } = get().errorKinds ?? {}
    set({
      errors: message ? { ...errors, [id]: message } : errors,
      errorKinds: message && kind ? { ...errorKinds, [id]: kind } : errorKinds,
    })
  },

  dismissLoadError: () => set({ loadError: '' }),
}))

function persistConversations() {
  const { conversations, loadError } = useConversations.getState()
  const { history } = usePreferences.getState()
  try {
    if (!history) {
      localStorage.removeItem(CONVERSATIONS_KEY)
    } else if (!loadError) {
      // Ephemeral conversations only live in memory.
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations.filter(({ ephemeral }) => !ephemeral)))
    }
    if (useConversations.getState().persistError) {
      useConversations.setState({ persistError: '' })
    }
  } catch (error) {
    console.error('Impossible de sauvegarder les conversations.', error)
    useConversations.setState({
      persistError: 'La sauvegarde locale a échoué. Vérifiez l’espace disponible du navigateur.',
    })
  }
}

useConversations.subscribe((state, previous) => {
  if (state.conversations !== previous.conversations) persistConversations()
})

usePreferences.subscribe((state, previous) => {
  if (state.history !== previous.history) persistConversations()
})
