import { corpusRequestFields, sanitizeCorpusSelection } from '../lib/corpora.js'
import { answerLanguage, isEngineAvailable } from '../lib/engines.js'
import { sanitizeJurisdictions } from '../lib/jurisdictions.js'
import { translateNow } from '../lib/i18n.js'
import { requestAnswer } from '../services/chat.js'
import {
  formatConversationTitle,
  useConversations,
} from '../stores/conversations.store.js'
import { usePreferences } from '../stores/preferences.store.js'
import { useCorpora } from '../stores/corpora.store.js'
import { toast } from '../stores/toast.store.js'

// Requests live outside React so they survive navigation between conversations.
const controllers = new Map()

export function chatPreferences(ephemeral) {
  const { engine, responseLanguage, style, audience, jurisdictions, ephemeralPersonalization, corpusSelection } = usePreferences.getState()
  // Unavailable corpora are dropped; with none left the search is global.
  const scope = corpusRequestFields(sanitizeCorpusSelection(corpusSelection, useCorpora.getState().corpora))
  const language = answerLanguage(responseLanguage).code
  return {
    jurisdictions: sanitizeJurisdictions(jurisdictions),
    searchMode: scope.search_mode,
    corpora: scope.corpora,
    // Contract language ('fr' | 'ht'); it also selects the French or Kreyòl RAG.
    language,
    // A saved engine that this deployment does not offer (e.g. Standard when only
    // the RAG is deployed) falls back to Pro instead of failing with a 503.
    engine: isEngineAvailable(engine, language) ? engine : 'rag',
    ...(ephemeral ? { ephemeral: true } : {}),
    preferences: ephemeral && !ephemeralPersonalization
      ? {}
      : { response_language: responseLanguage, style, audience },
  }
}

/** Stored fields of an assistant message, from a normalized answer (services/chat.js). */
export function answerFields(result) {
  return {
    id: result.id ?? crypto.randomUUID(),
    role: 'assistant',
    content: result.content,
    citations: result.citations,
    limitations: result.limitations,
    jurisdictions: result.jurisdictions,
    engine: result.engine,
    language: result.language,
    // Multi-corpus fields: kept only when the service sent them.
    ...(result.warnings?.length ? { warnings: result.warnings } : {}),
    ...(result.searchMode ? { searchMode: result.searchMode } : {}),
    ...(result.corporaRequested?.length ? { corporaRequested: result.corporaRequested } : {}),
    ...(result.corporaUsed?.length ? { corporaUsed: result.corporaUsed } : {}),
    ...(result.processing ? { processing: result.processing } : {}),
    ...(result.requestId ? { requestId: result.requestId } : {}),
    ...(result.originalContent ? { originalContent: result.originalContent } : {}),
    ...(result.analysis ? { analysis: result.analysis } : {}),
    ...(result.review ? { review: result.review } : {}),
    ...(result.postprocessing ? { postprocessing: result.postprocessing } : {}),
    ...(result.partial ? { partial: true } : {}),
    ...(result.clarification ? { clarification: true } : {}),
    ...(result.abstained ? { abstained: true } : {}),
    ...(result.demo ? { demo: true } : {}),
  }
}

function toStoredAttachment({ id, name, size, type }) {
  return { id, name, size, type }
}

/**
 * Request fields for a reply. `overrides.language` ('fr' | 'ht') answers in that
 * language for this request only, without changing the saved preference.
 */
function replyFields(conversationId, { language, regenerate: fresh } = {}) {
  const fields = chatPreferences(useConversations.getState().getConversation(conversationId)?.ephemeral)
  if (language && language !== fields.language) {
    fields.language = language
    if (fields.preferences?.response_language) {
      fields.preferences = { ...fields.preferences, response_language: language === 'ht' ? 'ht-HT' : 'fr-FR' }
    }
  }
  return fresh ? { ...fields, regenerate: true } : fields
}

async function requestReply(conversationId, userMessage, files, overrides) {
  const store = useConversations.getState()
  const controller = new AbortController()
  controllers.set(conversationId, controller)
  store.setPending(conversationId, true)
  store.setError(conversationId, '')

  try {
    const result = await requestAnswer({
      conversationId,
      question: userMessage.content,
      files,
      signal: controller.signal,
      // Provisional progress (streaming only); replaced by the validated answer below.
      onProgress: (progress) => useConversations.getState().setStream(conversationId, progress),
      ...replyFields(conversationId, overrides),
    })
    useConversations.getState().setMessages(conversationId, (messages) => [
      ...messages,
      {
        ...answerFields(result),
        // Regenerated answers fold their warnings (already shown on the first answer).
        ...(overrides?.regenerate ? { regenerated: true } : {}),
        createdAt: new Date().toISOString(),
      },
    ])
  } catch (error) {
    if (error.name !== 'AbortError') {
      console.error('Échec de la requête de conversation.', error)
    }
    useConversations.getState().setError(
      conversationId,
      error.name === 'AbortError'
        ? 'Vous avez arrêté la réponse. Rien n’a été reçu.'
        : error instanceof Error
          ? error.message
          : 'Le service de conversation est indisponible.',
      error?.name === 'AbortError' ? 'aborted' : error?.kind,
    )
  } finally {
    controllers.delete(conversationId)
    useConversations.getState().setStream(conversationId, null)
    useConversations.getState().setPending(conversationId, false)
  }
}

/**
 * Sends a user message. Creates the conversation when needed and returns its id
 * synchronously so the caller can navigate while the reply is requested.
 * When editMessageId is given, that message and everything after it are replaced.
 */
export function sendMessage({ conversationId, content, attachments = [], editMessageId, ephemeral = false }) {
  const store = useConversations.getState()
  const text = content.trim()
  if (!text && !attachments.length) return conversationId
  if (conversationId && store.pending[conversationId]) return conversationId

  const message = {
    id: crypto.randomUUID(),
    role: 'user',
    content: text,
    attachments: attachments.map(toStoredAttachment),
    createdAt: new Date().toISOString(),
  }
  const title = text ? formatConversationTitle(text) : 'Document à examiner'
  const existing = conversationId && store.getConversation(conversationId)

  let id = conversationId
  if (!existing) {
    id = store.createConversation({ title, messages: [message], ephemeral }).id
  } else {
    if (!existing.messages.length) store.updateConversation(id, { title })
    store.setMessages(id, (messages) => {
      const editIndex = editMessageId
        ? messages.findIndex((item) => item.id === editMessageId)
        : -1
      return editIndex >= 0
        ? [...messages.slice(0, editIndex), message]
        : [...messages, message]
    })
  }

  requestReply(id, message, attachments)
  return id
}

/**
 * Requests a fresh answer to the last user message, dropping the answers after
 * it. The backend bypasses its answer cache, so the model writes again.
 * `language` ('fr' | 'ht') regenerates in that language for this answer only.
 */
export function regenerate(conversationId, { language } = {}) {
  const store = useConversations.getState()
  const conversation = store.getConversation(conversationId)
  if (!conversation || store.pending[conversationId]) return

  const index = conversation.messages.findLastIndex((message) => message.role === 'user')
  if (index < 0) return
  const userMessage = conversation.messages[index]
  if (userMessage.attachments?.length) {
    toast({
      tone: 'warning',
      title: translateNow('Pièces jointes non renvoyées'),
      description: translateNow('Les fichiers ne sont pas conservés après l’envoi ; seule la question est renvoyée.'),
    })
  }
  store.setMessages(conversationId, (messages) => messages.slice(0, index + 1))
  requestReply(conversationId, userMessage, [], { regenerate: true, language })
}

/** Forgets every ephemeral conversation except the one on screen. */
export function purgeEphemeralConversations(activeId) {
  const store = useConversations.getState()
  store.conversations
    .filter(({ id, ephemeral }) => ephemeral && id !== activeId)
    .forEach(({ id }) => {
      stopGeneration(id)
      store.deleteConversation(id)
    })
}

export function stopGeneration(conversationId) {
  controllers.get(conversationId)?.abort()
}

export function useChatState(conversationId) {
  const pending = useConversations((state) => Boolean(conversationId && state.pending[conversationId]))
  const error = useConversations((state) => (conversationId ? state.errors[conversationId] ?? '' : ''))
  const errorKind = useConversations((state) => (conversationId ? state.errorKinds?.[conversationId] ?? '' : ''))
  return { pending, error, errorKind }
}
