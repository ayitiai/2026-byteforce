import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { synthesizeSpeech } from '../services/voice.js'
import { usePreferences } from '../stores/preferences.store.js'
import { useUi } from '../stores/ui.store.js'
import { stopSpeaking, toggleReadAloud } from './speech.js'

vi.mock('../services/runtimeOptions.js', () => ({ VOICE_TTS: 'server' }))
vi.mock('../services/voice.js', () => ({ synthesizeSpeech: vi.fn() }))
vi.mock('../stores/toast.store.js', () => ({ toast: vi.fn() }))

class FakeAudio {
  static instances = []
  constructor(src) {
    this.src = src
    this.paused = true
    FakeAudio.instances.push(this)
  }
  play() { this.paused = false; return Promise.resolve() }
  pause() { this.paused = true }
}

const speak = vi.fn()
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  FakeAudio.instances = []
  vi.stubGlobal('Audio', FakeAudio)
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() })
  vi.stubGlobal('SpeechSynthesisUtterance', class Utterance {
    constructor(text) { this.text = text }
  })
  URL.createObjectURL = vi.fn(() => 'blob:audio')
  URL.revokeObjectURL = vi.fn()
  vi.mocked(synthesizeSpeech).mockReset()
  speak.mockReset()
  useUi.setState({ speakingMessageId: null })
  usePreferences.setState({ responseLanguage: 'fr-FR' })
})
afterEach(() => {
  stopSpeaking()
  vi.unstubAllGlobals()
})

describe('read aloud', () => {
  it('plays Creole answers with the server voice', async () => {
    vi.mocked(synthesizeSpeech).mockResolvedValue(new Blob(['RIFF'], { type: 'audio/wav' }))
    toggleReadAloud({ id: 'm1', content: 'Repons lan [1].', language: 'ht' })
    await flush()
    expect(synthesizeSpeech).toHaveBeenCalledWith('Repons lan [1].', expect.objectContaining({ signal: expect.any(AbortSignal) }))
    expect(FakeAudio.instances[0].paused).toBe(false)
    expect(useUi.getState().speakingMessageId).toBe('m1')
    expect(speak).not.toHaveBeenCalled()
  })

  it('stops the server voice on a second click', async () => {
    vi.mocked(synthesizeSpeech).mockResolvedValue(new Blob(['RIFF']))
    const message = { id: 'm1', content: 'Repons', language: 'ht' }
    toggleReadAloud(message)
    await flush()
    toggleReadAloud(message)
    expect(FakeAudio.instances[0].paused).toBe(true)
    expect(useUi.getState().speakingMessageId).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:audio')
  })

  it('falls back to the browser voice when the Creole voice fails', async () => {
    vi.mocked(synthesizeSpeech).mockRejectedValue(Object.assign(new Error('indisponible'), { kind: 'server' }))
    toggleReadAloud({ id: 'm1', content: 'Repons', language: 'ht' })
    await flush()
    expect(speak).toHaveBeenCalledTimes(1)
    expect(useUi.getState().speakingMessageId).toBe('m1')
  })

  it('keeps French answers on the browser voice', () => {
    toggleReadAloud({ id: 'm2', content: 'Réponse', language: 'fr' })
    expect(synthesizeSpeech).not.toHaveBeenCalled()
    expect(speak).toHaveBeenCalledTimes(1)
  })
})
