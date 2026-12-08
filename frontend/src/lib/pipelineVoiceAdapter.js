import { chatPreferences } from '../hooks/useChat.js'
import { requestAnswer } from '../services/chat.js'
import { SHOW_ANSWER_NOTICES } from '../services/config.js'
import { synthesizeSpeech, transcribeAudio } from '../services/voice.js'

/**
 * Voice adapter for the `juripredict-pipeline` provider (POST /api/v1/voice/session).
 *
 * Each turn: record until the speaker pauses → server transcription
 * (Creole: Lambbi, French: OpenAI, local Whisper as fallback) → the regular
 * JuriPredict answer (corpus search, citation checks, warnings) → the answer
 * read aloud (server voice, browser voice as fallback) → listen again.
 * No speech provider writes the answer. The microphone is closed while the
 * answer is prepared and read, so the answer is never re-recorded.
 */

const TICK_MS = 100
const SPEECH_LEVEL = 0.035 // RMS above which the microphone hears speech
const END_OF_SPEECH_MS = 1_400 // pause that ends the question
const IDLE_RESTART_MS = 30_000 // silence: drop the recording and listen again
const MIN_SPEECH_MS = 400

function preferredMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
    .find((type) => MediaRecorder.isTypeSupported?.(type)) ?? ''
}

function errorMessage(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback
}

const browserDeps = {
  getUserMedia: (constraints) => navigator.mediaDevices.getUserMedia(constraints),
  createRecorder: (stream) => {
    const mimeType = preferredMimeType()
    return new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
  },
  createMeter(stream) {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext
    const context = new AudioContextClass()
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    context.createMediaStreamSource(stream).connect(analyser)
    const data = new Uint8Array(analyser.fftSize)
    return {
      level() {
        analyser.getByteTimeDomainData(data)
        let sum = 0
        for (const value of data) sum += ((value - 128) / 128) ** 2
        return Math.sqrt(sum / data.length)
      },
      close: () => context.close().catch(() => {}),
    }
  },
  setInterval: (fn, ms) => window.setInterval(fn, ms),
  clearInterval: (id) => window.clearInterval(id),
  now: () => Date.now(),
  transcribe: transcribeAudio,
  answer: requestAnswer,
  synthesize: synthesizeSpeech,
  play(blob, signal) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      const done = (error) => {
        audio.pause()
        URL.revokeObjectURL(url)
        if (error) reject(error)
        else resolve()
      }
      signal.addEventListener('abort', () => done(), { once: true })
      audio.onended = () => done()
      audio.onerror = () => done(new Error('Lecture audio impossible.'))
      audio.play().catch(done)
    })
  },
  speakWithBrowser(text, language, signal) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return resolve()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = language === 'ht' ? 'ht-HT' : 'fr-FR'
      utterance.onend = () => resolve()
      utterance.onerror = () => resolve()
      signal.addEventListener('abort', () => {
        window.speechSynthesis.cancel()
        resolve()
      }, { once: true })
      window.speechSynthesis.speak(utterance)
    })
  },
}

/** What is read aloud: the answer, then (French) its warnings when notices are shown. */
export function spokenAnswer(answer, language) {
  const warnings = SHOW_ANSWER_NOTICES && language === 'fr'
    ? (answer.warnings ?? []).map((warning) => warning?.message).filter((message) => typeof message === 'string' && message.trim())
    : []
  return [answer.content, ...warnings.map((message) => `Attention : ${message}`)].join(' ')
}

export function connectPipeline(session, handlers, deps = browserDeps) {
  const language = session.language === 'ht' ? 'ht' : 'fr'
  const maxTurnMs = (Number(session.max_turn_seconds) || 60) * 1000
  const state = {
    ended: false,
    muted: false,
    phase: 'connecting',
    stream: null,
    meter: null,
    timer: null,
    recorder: null,
    chunks: [],
    turn: null, // { startedAt, speechMs, silenceSince, discard }
    work: null, // AbortController of the transcription/answer/voice in progress
  }

  function setPhase(phase) {
    state.phase = phase
    handlers.onStatus(phase)
  }

  function stopRecorder(discard) {
    if (!state.recorder || state.recorder.state === 'inactive') return
    state.turn.discard = discard
    state.recorder.stop()
  }

  function listen() {
    if (state.ended) return
    setPhase('listening')
    state.chunks = []
    state.turn = { startedAt: deps.now(), speechMs: 0, silenceSince: null, discard: false }
    const recorder = deps.createRecorder(state.stream)
    state.recorder = recorder
    const turn = state.turn
    recorder.ondataavailable = (event) => {
      if (event.data?.size) state.chunks.push(event.data)
    }
    recorder.onstop = () => {
      if (state.ended || state.recorder !== recorder) return
      state.recorder = null
      if (turn.discard) {
        listen()
        return
      }
      const blob = new Blob(state.chunks, { type: recorder.mimeType || state.chunks[0]?.type || 'audio/webm' })
      void answerTurn(blob)
    }
    recorder.start()
  }

  function tick() {
    if (state.ended || !state.meter) return
    const level = state.muted ? 0 : state.meter.level()
    handlers.onLevel?.({ input: state.phase === 'listening' ? Math.min(1, level * 6) : 0, output: state.phase === 'speaking' ? 0.5 : 0 })
    if (state.phase !== 'listening' || !state.turn || state.muted) return
    const now = deps.now()
    const turn = state.turn
    if (level >= SPEECH_LEVEL) {
      turn.speechMs += TICK_MS
      turn.silenceSince = null
    } else if (turn.speechMs > 0) {
      turn.silenceSince ??= now
    }
    // A click or a cough is not a question: speech must last a moment.
    const spoke = turn.speechMs >= MIN_SPEECH_MS
    if (spoke && turn.silenceSince !== null && now - turn.silenceSince >= END_OF_SPEECH_MS) stopRecorder(false)
    else if (spoke && now - turn.startedAt >= maxTurnMs) stopRecorder(false)
    else if (!spoke && now - turn.startedAt >= IDLE_RESTART_MS) stopRecorder(true)
  }

  async function speak(text, signal) {
    if (session.tts && session.tts !== 'browser') {
      try {
        const blob = await deps.synthesize(text, { language, signal })
        if (!signal.aborted) await deps.play(blob, signal)
        return
      } catch (error) {
        if (signal.aborted || error?.kind === 'aborted') return
        // Server voice unavailable (credit, network): the browser voice reads it.
      }
    }
    await deps.speakWithBrowser(text, language, signal)
  }

  async function answerTurn(blob) {
    const work = new AbortController()
    state.work = work
    setPhase('thinking')
    try {
      const transcription = await deps.transcribe(blob, { language, channel: 'conversation', signal: work.signal })
      if (state.ended) return
      const question = typeof transcription?.text === 'string' ? transcription.text.trim() : ''
      if (!question) {
        listen() // nothing understood: listen again
        return
      }
      handlers.onTranscript({ role: 'user', text: question, final: true })
      const answer = await deps.answer({
        question,
        ...chatPreferences(false),
        language,
        signal: work.signal,
        onProgress: ({ text }) => {
          if (!state.ended && text) handlers.onTranscript({ role: 'assistant', text, final: false })
        },
      })
      if (state.ended) return
      handlers.onTranscript({ role: 'assistant', text: answer.content, final: true, answer })
      setPhase('speaking')
      await speak(spokenAnswer(answer, language), work.signal)
      if (state.ended) return
      state.work = null
      listen()
    } catch (error) {
      if (state.ended || work.signal.aborted) return
      handlers.onError(errorMessage(error, 'La conversation vocale s’est interrompue.'))
    }
  }

  function end() {
    if (state.ended) return
    state.ended = true
    deps.clearInterval(state.timer)
    state.work?.abort()
    if (state.recorder && state.recorder.state !== 'inactive') state.recorder.stop()
    state.stream?.getTracks().forEach((track) => track.stop())
    state.meter?.close()
  }

  void (async () => {
    try {
      state.stream = await deps.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      if (state.ended) {
        state.stream.getTracks().forEach((track) => track.stop())
        return
      }
      state.meter = deps.createMeter(state.stream)
      state.timer = deps.setInterval(tick, TICK_MS)
      listen()
    } catch (error) {
      if (state.ended) return
      handlers.onError(error?.name === 'NotAllowedError'
        ? 'L’accès au microphone a été refusé. Autorisez-le dans le navigateur pour parler à JuriPredict.'
        : errorMessage(error, 'Le microphone est indisponible.'))
    }
  })()

  return {
    setMuted(muted) {
      state.muted = muted
      state.stream?.getAudioTracks().forEach((track) => {
        track.enabled = !muted
      })
    },
    end,
  }
}
