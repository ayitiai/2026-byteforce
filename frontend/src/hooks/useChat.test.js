import { beforeEach, describe, expect, it, vi } from 'vitest'
import { corporaFromConfig } from '../lib/corpora.js'
import { requestAnswer } from '../services/chat.js'
import { CONVERSATIONS_KEY, useConversations } from '../stores/conversations.store.js'
import { useCorpora } from '../stores/corpora.store.js'
import { usePreferences } from '../stores/preferences.store.js'
import { purgeEphemeralConversations, regenerate, sendMessage, stopGeneration } from './useChat.js'

vi.mock('../services/chat.js', () => ({ requestAnswer: vi.fn() }))

const conversation = (id) => useConversations.getState().getConversation(id)

beforeEach(() => {
  vi.mocked(requestAnswer).mockReset()
  localStorage.clear()
  useConversations.setState({ conversations: [], pending: {}, streams: {}, errors: {}, errorKinds: {}, loadError: '' })
  usePreferences.setState({ history: true, engine: 'pretrained', responseLanguage: 'ht-HT' })
})

describe('streaming progress', () => {
  it('keeps provisional progress apart from messages and replaces it with the validated answer', async () => {
    let finish
    vi.mocked(requestAnswer).mockImplementation(({ onProgress }) => new Promise((resolve) => {
      onProgress({ stage: 'generating', text: 'Texte provisoire [S1' })
      finish = resolve
    }))

    const id = sendMessage({ content: 'Qui choisit le Premier ministre ?' })
    await vi.waitFor(() => expect(useConversations.getState().streams[id]).toBeDefined())
    expect(useConversations.getState().streams[id]).toEqual({ stage: 'generating', text: 'Texte provisoire [S1' })
    // The provisional text is never stored as a message.
    expect(conversation(id).messages.filter((m) => m.role === 'assistant')).toEqual([])

    finish({ id: 'final', content: 'Réponse validée [1].', citations: [{ source_id: 'c1' }], limitations: [], jurisdictions: ['HT'] })
    await vi.waitFor(() => expect(useConversations.getState().pending[id]).toBeUndefined())
    expect(useConversations.getState().streams[id]).toBeUndefined()
    const assistant = conversation(id).messages.filter((m) => m.role === 'assistant')
    expect(assistant.map((m) => m.content)).toEqual(['Réponse validée [1].'])
  })

  it('leaves no provisional text behind when the stream fails', async () => {
    vi.mocked(requestAnswer).mockImplementation(async ({ onProgress }) => {
      onProgress({ stage: 'generating', text: 'Début' })
      const error = new Error('La réponse a été interrompue avant d’être vérifiée.')
      error.kind = 'stream_incomplete'
      throw error
    })
    const id = sendMessage({ content: 'Question ?' })
    await vi.waitFor(() => expect(useConversations.getState().pending[id]).toBeUndefined())
    expect(useConversations.getState().streams[id]).toBeUndefined()
    expect(conversation(id).messages.filter((m) => m.role === 'assistant')).toEqual([])
    expect(useConversations.getState().errors[id]).toBe('La réponse a été interrompue avant d’être vérifiée.')
    expect(useConversations.getState().errorKinds[id]).toBe('stream_incomplete')
  })
})

describe('sendMessage', () => {
  it('creates a titled conversation, sends preferences and stores the reply', async () => {
    vi.mocked(requestAnswer).mockResolvedValue({
      id: 'r1',
      content: 'Réponse',
      citations: [],
      limitations: ['Corpus partiel'],
      jurisdictions: ['HT'],
    })

    const id = sendMessage({ content: '  Question sur le bail\nsuite  ' })

    expect(conversation(id).title).toBe('Question sur le bail')
    expect(useConversations.getState().pending[id]).toBe(true)
    expect(requestAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: id,
        question: 'Question sur le bail\nsuite',
        jurisdictions: ['HT'],
        language: 'ht',
        engine: 'pretrained',
      }),
    )

    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))
    expect(conversation(id).messages[1]).toMatchObject({
      id: 'r1',
      role: 'assistant',
      content: 'Réponse',
      limitations: ['Corpus partiel'],
      jurisdictions: ['HT'],
    })
    expect(useConversations.getState().pending[id]).toBeUndefined()
    expect(JSON.parse(localStorage.getItem(CONVERSATIONS_KEY))[0].id).toBe(id)
  })

  it('records the service error without inventing a reply', async () => {
    vi.mocked(requestAnswer).mockRejectedValue(new Error('Erreur 503'))
    const id = sendMessage({ content: 'Question' })
    await vi.waitFor(() => expect(useConversations.getState().errors[id]).toBe('Erreur 503'))
    expect(conversation(id).messages).toHaveLength(1)
  })

  it('replaces an edited message and the answers after it', async () => {
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    const id = sendMessage({ content: 'Première' })
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))
    const firstId = conversation(id).messages[0].id

    sendMessage({ conversationId: id, content: 'Corrigée', editMessageId: firstId })
    expect(conversation(id).messages.map((message) => message.content)).toEqual(['Corrigée'])
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))
  })

  it('reports an aborted request as stopped', async () => {
    vi.mocked(requestAnswer).mockImplementation(
      ({ signal }) =>
        new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(Object.assign(new Error('stop'), { name: 'AbortError' }))),
        ),
    )
    const id = sendMessage({ content: 'Question' })
    stopGeneration(id)
    await vi.waitFor(() => expect(useConversations.getState().errors[id]).toMatch(/Vous avez arrêté/))
  })
})

describe('regenerate', () => {
  it('drops the last answer and asks again for the last user message', async () => {
    vi.mocked(requestAnswer).mockResolvedValueOnce({ content: 'Ancienne' }).mockResolvedValueOnce({ content: 'Nouvelle' })
    const id = sendMessage({ content: 'Question' })
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))

    regenerate(id)
    expect(conversation(id).messages).toHaveLength(1)
    await vi.waitFor(() => expect(conversation(id).messages.at(-1).content).toBe('Nouvelle'))
    expect(vi.mocked(requestAnswer).mock.calls[1][0].question).toBe('Question')
    // A regeneration asks for a fresh generation; a first answer does not.
    expect(vi.mocked(requestAnswer).mock.calls[0][0].regenerate).toBeUndefined()
    expect(vi.mocked(requestAnswer).mock.calls[1][0].regenerate).toBe(true)
    // Only the regenerated answer is marked, so the UI folds its warnings.
    expect(conversation(id).messages.at(-1).regenerated).toBe(true)
  })

  it('does not mark a first answer as regenerated', async () => {
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    const id = sendMessage({ content: 'Question' })
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))
    expect(conversation(id).messages.at(-1).regenerated).toBeUndefined()
  })

  it('regenerates in Kreyòl for this answer only, without changing the saved preference', async () => {
    usePreferences.setState({ responseLanguage: 'fr-FR' })
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    const id = sendMessage({ content: 'Question' })
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))

    regenerate(id, { language: 'ht' })
    await vi.waitFor(() => expect(requestAnswer).toHaveBeenCalledTimes(2))
    const call = vi.mocked(requestAnswer).mock.calls[1][0]
    expect(call).toMatchObject({ question: 'Question', language: 'ht', regenerate: true })
    expect(call.preferences.response_language).toBe('ht-HT')
    expect(usePreferences.getState().responseLanguage).toBe('fr-FR')
  })
})

describe('ephemeral conversations', () => {
  it('are never written to local storage and tell the service not to keep them', async () => {
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    sendMessage({ content: 'Conversation normale' })
    const id = sendMessage({ content: 'Question éphémère', ephemeral: true })
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))

    expect(conversation(id).ephemeral).toBe(true)
    expect(requestAnswer).toHaveBeenLastCalledWith(expect.objectContaining({ ephemeral: true }))
    const stored = JSON.parse(localStorage.getItem(CONVERSATIONS_KEY))
    expect(stored.map(({ title }) => title)).toEqual(['Conversation normale'])
  })

  it('can skip the personalization', () => {
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    usePreferences.setState({ ephemeralPersonalization: false })
    sendMessage({ content: 'Question', ephemeral: true })
    expect(requestAnswer).toHaveBeenLastCalledWith(expect.objectContaining({ preferences: {} }))
    usePreferences.setState({ ephemeralPersonalization: true })
  })

  it('are erased when the user leaves them', async () => {
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    const normal = sendMessage({ content: 'Normale' })
    const id = sendMessage({ content: 'Éphémère', ephemeral: true })
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))

    purgeEphemeralConversations(id)
    expect(conversation(id)).toBeDefined()
    purgeEphemeralConversations(undefined)
    expect(conversation(id)).toBeUndefined()
    expect(conversation(normal)).toBeDefined()
  })
})

describe('history preference', () => {
  it('removes stored conversations when history is disabled', async () => {
    vi.mocked(requestAnswer).mockResolvedValue({ content: 'R' })
    sendMessage({ content: 'Question' })
    expect(localStorage.getItem(CONVERSATIONS_KEY)).not.toBeNull()
    usePreferences.getState().setPreference('history', false)
    expect(localStorage.getItem(CONVERSATIONS_KEY)).toBeNull()
  })
})

describe('corpus scope', () => {
  it('sends the selected corpora, dropping unavailable ones, and stores what the service used', async () => {
    useCorpora.setState({ ...corporaFromConfig(['GLOBAL_MULTI_CORPUS_RAG', 'PENAL_RAG']), status: 'ready' })
    usePreferences.setState({ engine: 'rag', corpusSelection: { mode: 'targeted', corpora: ['PENAL_RAG', 'CONSTITUTIONAL_RAG'] } })
    vi.mocked(requestAnswer).mockResolvedValue({
      content: 'Réponse',
      citations: [{ corpus_id: 'PENAL_RAG', document_title: 'Code pénal' }],
      limitations: [],
      warnings: [{ type: 'contradiction', message: 'Divergence' }],
      jurisdictions: ['HT'],
      searchMode: 'targeted',
      corporaRequested: ['PENAL_RAG'],
      corporaUsed: ['PENAL_RAG'],
      requestId: 'req-9',
      partial: false,
    })

    const id = sendMessage({ content: 'Question pénale' })
    expect(requestAnswer).toHaveBeenCalledWith(expect.objectContaining({ searchMode: 'targeted', corpora: ['PENAL_RAG'] }))
    await vi.waitFor(() => expect(conversation(id).messages).toHaveLength(2))
    expect(conversation(id).messages[1]).toMatchObject({
      corporaUsed: ['PENAL_RAG'],
      corporaRequested: ['PENAL_RAG'],
      warnings: [{ type: 'contradiction', message: 'Divergence' }],
      requestId: 'req-9',
    })
    expect(conversation(id).messages[1]).not.toHaveProperty('partial')
  })

  it('keeps the error kind so the page can offer the right action', async () => {
    vi.mocked(requestAnswer).mockRejectedValue(Object.assign(new Error('Session expirée'), { kind: 'unauthorized' }))
    const id = sendMessage({ content: 'Question' })
    await vi.waitFor(() => expect(useConversations.getState().errorKinds[id]).toBe('unauthorized'))
  })
})
