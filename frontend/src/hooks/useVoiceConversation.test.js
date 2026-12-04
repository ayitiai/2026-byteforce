import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerVoiceAdapter, unregisterVoiceAdapter } from '../lib/voiceAdapters.js'
import { createVoiceSession, isVoiceConfigured } from '../services/voice.js'
import { useConversations } from '../stores/conversations.store.js'
import { usePreferences } from '../stores/preferences.store.js'
import { useVoiceConversation } from './useVoiceConversation.js'

vi.mock('../services/voice.js', () => ({ isVoiceConfigured: vi.fn(), createVoiceSession: vi.fn(), transcribeAudio: vi.fn(), synthesizeSpeech: vi.fn() }))

let handlers
let controller

beforeEach(() => {
  localStorage.clear()
  useConversations.setState({ conversations: [], pending: {}, errors: {}, loadError: '' })
  usePreferences.setState({ responseLanguage: 'fr-FR', engine: 'rag' })
  vi.mocked(isVoiceConfigured).mockReturnValue(true)
  vi.mocked(createVoiceSession).mockResolvedValue({ provider: 'test-agent', url: 'wss://example.test' })
  controller = { setMuted: vi.fn(), end: vi.fn() }
  registerVoiceAdapter('test-agent', (session, sessionHandlers) => {
    handlers = sessionHandlers
    return controller
  })
})

afterEach(() => unregisterVoiceAdapter('test-agent'))

async function startSession(options = {}) {
  const hook = renderHook(() => useVoiceConversation({ conversationId: null, ...options }))
  await act(() => hook.result.current.start())
  return hook
}

describe('useVoiceConversation', () => {
  it('reports a missing voice service without requesting a session', async () => {
    vi.mocked(isVoiceConfigured).mockReturnValue(false)
    const { result } = await startSession()
    expect(result.current.status).toBe('not_configured')
    expect(createVoiceSession).not.toHaveBeenCalled()
  })

  it('records final transcripts in a new conversation, with agent citations', async () => {
    const onConversationCreated = vi.fn()
    const { result } = await startSession({ onConversationCreated })
    expect(createVoiceSession).toHaveBeenCalledWith(expect.objectContaining({ language: 'fr', engine: 'rag', jurisdictions: ['HT'] }))

    act(() => handlers.onStatus('listening'))
    act(() => handlers.onTranscript({ role: 'user', text: 'Quels sont mes droits', final: false }))
    expect(result.current.live.user).toBe('Quels sont mes droits')
    expect(useConversations.getState().conversations).toHaveLength(0)

    act(() => handlers.onTranscript({ role: 'user', text: 'Quels sont mes droits ?', final: true }))
    act(() => handlers.onTranscript({ role: 'assistant', text: 'Réponse de l’agent.', final: true }))
    act(() => handlers.onCitations([{ id: 's1', document_title: 'Constitution' }]))

    const [conversation] = useConversations.getState().conversations
    expect(onConversationCreated).toHaveBeenCalledWith(conversation.id)
    expect(conversation.title).toBe('Quels sont mes droits ?')
    expect(conversation.messages.map(({ role, channel }) => [role, channel])).toEqual([
      ['user', 'voice'],
      ['assistant', 'voice'],
    ])
    expect(conversation.messages[1].citations).toEqual([{ id: 's1', document_title: 'Constitution' }])
    expect(result.current.live.user).toBe('')
  })

  it('stores a pipeline answer with its sources and warnings, like a chat answer', async () => {
    await startSession()
    act(() => handlers.onTranscript({ role: 'user', text: 'Quel âge ?', final: true }))
    act(() => handlers.onTranscript({
      role: 'assistant',
      text: 'Il faut 35 ans [1].',
      final: true,
      answer: {
        content: 'Il faut 35 ans [1].',
        citations: [{ id: 's1' }],
        warnings: [{ type: 'not_in_force', message: 'Non en vigueur.' }],
        limitations: [],
        jurisdictions: ['HT'],
        engine: 'rag',
        language: 'fr',
      },
    }))
    const [conversation] = useConversations.getState().conversations
    expect(conversation.messages[1]).toMatchObject({
      role: 'assistant',
      channel: 'voice',
      content: 'Il faut 35 ans [1].',
      citations: [{ id: 's1' }],
      warnings: [{ type: 'not_in_force', message: 'Non en vigueur.' }],
      engine: 'rag',
    })
  })

  it('mutes the microphone and ends the session', async () => {
    const { result } = await startSession()
    act(() => handlers.onStatus('listening'))
    act(() => result.current.toggleMute())
    expect(controller.setMuted).toHaveBeenCalledWith(true)
    act(() => result.current.end())
    expect(controller.end).toHaveBeenCalled()
    expect(result.current.status).toBe('ended')
  })

  it('shows an error when the provider has no adapter', async () => {
    vi.mocked(createVoiceSession).mockResolvedValue({ provider: 'unknown-agent' })
    const { result } = await startSession()
    expect(result.current.status).toBe('error')
    expect(result.current.error).toMatch(/unknown-agent/)
  })
})
