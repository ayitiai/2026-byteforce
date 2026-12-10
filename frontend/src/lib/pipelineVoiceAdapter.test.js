import { describe, expect, it, vi } from 'vitest'
import { connectPipeline, spokenAnswer } from './pipelineVoiceAdapter.js'

// Answer notices can be hidden (VITE_SHOW_ANSWER_NOTICES='false'); these tests
// cover both states.
const flags = vi.hoisted(() => ({ notices: true }))
vi.mock('../services/config.js', async (importOriginal) => ({
  ...(await importOriginal()),
  get SHOW_ANSWER_NOTICES() { return flags.notices },
}))
import { getVoiceAdapter } from './voiceAdapters.js'

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

function setup({ session = {}, answer, transcript = 'Quel âge pour être président ?', synthesize } = {}) {
  let time = 0
  let level = 0
  let tick = null
  const recorders = []
  const track = { enabled: true, stop: vi.fn() }
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] }
  const deps = {
    getUserMedia: vi.fn().mockResolvedValue(stream),
    createRecorder: () => {
      const recorder = {
        state: 'inactive',
        mimeType: 'audio/webm',
        start() { this.state = 'recording' },
        stop() {
          this.state = 'inactive'
          this.ondataavailable?.({ data: new Blob(['audio'], { type: 'audio/webm' }) })
          this.onstop?.()
        },
      }
      recorders.push(recorder)
      return recorder
    },
    createMeter: () => ({ level: () => level, close: vi.fn() }),
    setInterval: (fn) => { tick = fn; return 1 },
    clearInterval: vi.fn(),
    now: () => time,
    transcribe: vi.fn().mockResolvedValue({ text: transcript }),
    answer: vi.fn().mockResolvedValue(answer ?? {
      content: 'Il faut avoir 35 ans [1].',
      citations: [{ id: 's1' }],
      warnings: [{ type: 'not_in_force', message: 'Ce texte n’est pas en vigueur.' }],
    }),
    synthesize: synthesize ?? vi.fn().mockResolvedValue(new Blob(['RIFF'])),
    play: vi.fn().mockResolvedValue(),
    speakWithBrowser: vi.fn().mockResolvedValue(),
  }
  const handlers = { onStatus: vi.fn(), onTranscript: vi.fn(), onLevel: vi.fn(), onError: vi.fn(), onCitations: vi.fn(), onEnd: vi.fn() }
  const controller = connectPipeline({ provider: 'juripredict-pipeline', language: 'fr', tts: 'openai', ...session }, handlers, deps)
  const advance = (ms, nextLevel) => {
    level = nextLevel
    for (let elapsed = 0; elapsed < ms; elapsed += 100) {
      time += 100
      tick()
    }
  }
  return { deps, handlers, controller, advance, recorders, track }
}

describe('juripredict-pipeline voice adapter', () => {
  it('is registered for the provider returned by the voice session', () => {
    expect(getVoiceAdapter('juripredict-pipeline')).toBe(connectPipeline)
  })

  it('records until a pause, then transcribes, answers through the RAG and reads the answer', async () => {
    const { deps, handlers, advance, recorders } = setup()
    await flush()
    expect(handlers.onStatus).toHaveBeenLastCalledWith('listening')

    advance(1_000, 0.2) // speaking
    advance(1_500, 0) // pause: end of the question
    await flush()
    await flush()

    expect(deps.transcribe).toHaveBeenCalledWith(expect.any(Blob), expect.objectContaining({ language: 'fr', channel: 'conversation' }))
    expect(deps.answer).toHaveBeenCalledWith(expect.objectContaining({ question: 'Quel âge pour être président ?', language: 'fr' }))
    expect(handlers.onTranscript).toHaveBeenCalledWith({ role: 'user', text: 'Quel âge pour être président ?', final: true })
    expect(handlers.onTranscript).toHaveBeenCalledWith(expect.objectContaining({
      role: 'assistant', final: true, text: 'Il faut avoir 35 ans [1].', answer: expect.objectContaining({ citations: [{ id: 's1' }] }),
    }))
    // The warnings are read with the answer.
    expect(deps.synthesize).toHaveBeenCalledWith('Il faut avoir 35 ans [1]. Attention : Ce texte n’est pas en vigueur.', expect.objectContaining({ language: 'fr' }))
    expect(deps.play).toHaveBeenCalled()
    // Then it listens again with a new recording.
    expect(handlers.onStatus).toHaveBeenLastCalledWith('listening')
    expect(recorders).toHaveLength(2)
  })

  it('falls back to the browser voice when the server voice fails', async () => {
    const synthesize = vi.fn().mockRejectedValue(Object.assign(new Error('crédit épuisé'), { kind: 'server' }))
    const { deps, advance } = setup({ session: { language: 'ht', tts: 'lambbi' }, synthesize })
    await flush()
    advance(1_000, 0.2)
    advance(1_500, 0)
    await flush()
    await flush()
    expect(deps.speakWithBrowser).toHaveBeenCalledWith('Il faut avoir 35 ans [1].', 'ht', expect.anything())
  })

  it('ignores silence and noise shorter than a word, and listens again', async () => {
    const { deps, advance, recorders } = setup()
    await flush()
    advance(200, 0.2) // a click, not speech
    advance(2_000, 0)
    advance(30_000, 0)
    await flush()
    expect(deps.transcribe).not.toHaveBeenCalled()
    expect(recorders.length).toBeGreaterThan(1)
  })

  it('reports an answer failure and releases the microphone on end', async () => {
    const { deps, handlers, controller, advance, track } = setup()
    deps.answer.mockRejectedValue(new Error('Le service de réponse est indisponible.'))
    await flush()
    advance(1_000, 0.2)
    advance(1_500, 0)
    await flush()
    await flush()
    expect(handlers.onError).toHaveBeenCalledWith('Le service de réponse est indisponible.')
    controller.end()
    expect(track.stop).toHaveBeenCalled()
  })

  it('mutes by disabling the microphone track', async () => {
    const { controller, track } = setup()
    await flush()
    controller.setMuted(true)
    expect(track.enabled).toBe(false)
  })

  it('reads warnings only in French (Creole answers are read as written)', () => {
    const answer = { content: 'Repons.', warnings: [{ message: 'Avertissement.' }] }
    expect(spokenAnswer(answer, 'fr')).toBe('Repons. Attention : Avertissement.')
    expect(spokenAnswer(answer, 'ht')).toBe('Repons.')
  })

  it('reads only the answer when notices are hidden', () => {
    flags.notices = false
    try {
      expect(spokenAnswer({ content: 'Repons.', warnings: [{ message: 'Avertissement.' }] }, 'fr')).toBe('Repons.')
    } finally {
      flags.notices = true
    }
  })
})
