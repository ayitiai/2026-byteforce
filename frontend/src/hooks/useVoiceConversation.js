import { useEffect, useRef, useState } from 'react'
import { answerLanguage } from '../lib/engines.js'
import { sanitizeJurisdictions } from '../lib/jurisdictions.js'
import { getVoiceAdapter } from '../lib/voiceAdapters.js'
import { answerFields } from './useChat.js'
import { createVoiceSession, isVoiceConfigured } from '../services/voice.js'
import { formatConversationTitle, useConversations } from '../stores/conversations.store.js'
import { usePreferences } from '../stores/preferences.store.js'

const EMPTY_LIVE = { user: '', assistant: '' }

/**
 * Drives a voice agent session and records its final transcripts in the
 * conversation (messages flagged `channel: 'voice'`).
 *
 * status: 'idle' | 'not_configured' | 'connecting' | 'listening' | 'thinking'
 *       | 'speaking' | 'ended' | 'error'
 */
export function useVoiceConversation({ conversationId, onConversationCreated }) {
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [muted, setMuted] = useState(false)
  const [live, setLive] = useState(EMPTY_LIVE)
  const [level, setLevel] = useState({ input: 0, output: 0 })
  const sessionRef = useRef(null)
  const conversationIdRef = useRef(conversationId)
  const onCreatedRef = useRef(onConversationCreated)

  useEffect(() => {
    onCreatedRef.current = onConversationCreated
  }, [onConversationCreated])

  useEffect(
    () => () => {
      sessionRef.current?.close()
      sessionRef.current = null
    },
    [],
  )

  function ensureConversation(firstText) {
    const store = useConversations.getState()
    if (conversationIdRef.current && store.getConversation(conversationIdRef.current)) {
      return conversationIdRef.current
    }
    const conversation = store.createConversation({
      title: firstText ? formatConversationTitle(firstText) : 'Conversation vocale',
    })
    conversationIdRef.current = conversation.id
    onCreatedRef.current?.(conversation.id)
    return conversation.id
  }

  function recordMessage(session, role, text, answer) {
    const content = text.trim()
    if (!content) return
    const id = ensureConversation(role === 'user' ? content : '')
    // A pipeline answer keeps the same fields as a chat answer (citations, warnings…).
    const message = role === 'assistant' && answer
      ? { ...answerFields(answer), id: crypto.randomUUID(), content, channel: 'voice', createdAt: new Date().toISOString() }
      : {
          id: crypto.randomUUID(),
          role,
          content,
          channel: 'voice',
          createdAt: new Date().toISOString(),
          ...(role === 'assistant' ? { citations: session.pendingCitations } : {}),
        }
    if (role === 'assistant') {
      session.pendingCitations = []
      session.lastAssistant = { conversationId: id, messageId: message.id }
    }
    const store = useConversations.getState()
    if (!store.getConversation(id).messages.length && role === 'user') {
      store.updateConversation(id, { title: formatConversationTitle(content) })
    }
    store.setMessages(id, (messages) => [...messages, message])
  }

  async function start() {
    if (sessionRef.current) return
    setError('')
    setLive(EMPTY_LIVE)
    setMuted(false)
    if (!isVoiceConfigured()) {
      setStatus('not_configured')
      return
    }

    const abortController = new AbortController()
    const session = {
      closed: false,
      controller: null,
      pendingCitations: [],
      lastAssistant: null,
      close() {
        this.closed = true
        abortController.abort()
        this.controller?.end()
      },
    }
    sessionRef.current = session
    setStatus('connecting')

    const fail = (message) => {
      if (session.closed) return
      session.close()
      sessionRef.current = null
      setError(message)
      setStatus('error')
    }

    try {
      const { engine, responseLanguage, style, audience, jurisdictions } = usePreferences.getState()
      const details = await createVoiceSession({
        conversationId: conversationIdRef.current ?? null,
        jurisdictions: sanitizeJurisdictions(jurisdictions),
        language: answerLanguage(responseLanguage).code,
        engine,
        preferences: { response_language: responseLanguage, style, audience },
        signal: abortController.signal,
      })
      if (session.closed) return

      const connect = getVoiceAdapter(details.provider)
      if (!connect) {
        fail(`Le fournisseur vocal « ${details.provider} » n’est pas encore pris en charge par cette version de l’interface.`)
        return
      }

      session.controller = connect(details, {
        onStatus: (next) => !session.closed && setStatus(next),
        onTranscript: ({ role, text, final, answer }) => {
          if (session.closed || (role !== 'user' && role !== 'assistant')) return
          if (final) {
            recordMessage(session, role, text, answer)
            setLive((current) => ({ ...current, [role]: '' }))
          } else {
            setLive((current) => ({ ...current, [role]: text }))
          }
        },
        onCitations: (citations) => {
          if (session.closed || !Array.isArray(citations)) return
          const last = session.lastAssistant
          if (last) {
            useConversations.getState().updateMessage(last.conversationId, last.messageId, { citations })
          } else {
            session.pendingCitations = citations
          }
        },
        onLevel: (next) => !session.closed && setLevel({ input: next.input ?? 0, output: next.output ?? 0 }),
        onError: (message) => fail(message || 'La conversation vocale s’est interrompue.'),
        onEnd: () => {
          if (session.closed) return
          session.closed = true
          sessionRef.current = null
          setStatus('ended')
        },
      })
    } catch (requestError) {
      if (!session.closed) console.error('Échec de la session vocale.', requestError)
      fail(requestError instanceof Error ? requestError.message : 'Le service vocal est indisponible.')
    }
  }

  function end() {
    sessionRef.current?.close()
    sessionRef.current = null
    setLive(EMPTY_LIVE)
    setLevel({ input: 0, output: 0 })
    setStatus('ended')
  }

  function toggleMute() {
    const next = !muted
    sessionRef.current?.controller?.setMuted(next)
    setMuted(next)
  }

  return { status, error, muted, live, level, start, end, toggleMute }
}
