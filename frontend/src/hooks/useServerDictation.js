import { useEffect, useRef, useState } from 'react'
import { usePreferences } from '../stores/preferences.store.js'
import { toast } from '../stores/toast.store.js'
import { useT } from '../lib/i18n.js'
import { transcribeAudio } from '../services/voice.js'

const MAX_RECORDING_MS = 60_000

function preferredMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
    .find((type) => MediaRecorder.isTypeSupported?.(type)) ?? ''
}

export const serverDictationSupported = () =>
  typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

/**
 * Dictation through the backend's local speech-to-text (POST /api/v1/voice/transcribe).
 * Same interface as useDictation: { supported, listening, transcribing, start, stop, cancel }.
 * The audio is recorded in the browser, sent once when recording stops, and
 * onTranscript receives the transcribed text. Nothing is sent to a browser vendor.
 */
export function useServerDictation({ onTranscript }) {
  const t = useT()
  const [listening, setListening] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const recorderRef = useRef(null)
  const abortRef = useRef(null)
  const timerRef = useRef(null)
  const onTranscriptRef = useRef(onTranscript)
  const responseLanguage = usePreferences((state) => state.responseLanguage)

  useEffect(() => {
    onTranscriptRef.current = onTranscript
  }, [onTranscript])

  useEffect(() => () => {
    clearTimeout(timerRef.current)
    abortRef.current?.abort()
    const recorder = recorderRef.current
    recorderRef.current = null
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }, [])

  function releaseStream(recorder) {
    recorder.stream.getTracks().forEach((track) => track.stop())
  }

  async function start() {
    if (recorderRef.current || transcribing) return
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      const denied = error?.name === 'NotAllowedError'
      toast({
        tone: 'warning',
        title: t(denied ? 'Accès au micro refusé' : 'Aucun micro détecté'),
        description: t(denied
          ? 'Autorisez le micro dans les réglages du navigateur pour dicter votre question.'
          : 'Vérifiez qu’un micro est branché et disponible.'),
      })
      return
    }
    const mimeType = preferredMimeType()
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    const chunks = []
    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunks.push(event.data)
    }
    recorder.onstop = async () => {
      clearTimeout(timerRef.current)
      releaseStream(recorder)
      setListening(false)
      // cancel() clears the ref before stopping: discard that recording.
      if (recorderRef.current !== recorder) return
      recorderRef.current = null
      const blob = new Blob(chunks, { type: (recorder.mimeType || mimeType || 'audio/webm').split(';')[0] })
      if (!blob.size) return
      const controller = new AbortController()
      abortRef.current = controller
      setTranscribing(true)
      try {
        const language = responseLanguage?.startsWith('ht') ? 'ht' : 'fr'
        const result = await transcribeAudio(blob, { language, signal: controller.signal })
        const text = typeof result?.text === 'string' ? result.text.trim() : ''
        if (text) onTranscriptRef.current(text)
        else toast({ tone: 'info', title: t('Aucune parole détectée'), description: t('Parlez après avoir activé le micro, puis réessayez.') })
      } catch (error) {
        if (error?.kind !== 'aborted') {
          toast({ tone: 'warning', title: t('La transcription a échoué'), description: error?.message ?? t('Réessayez dans un instant.') })
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null
        setTranscribing(false)
      }
    }
    recorderRef.current = recorder
    recorder.start()
    setListening(true)
    timerRef.current = setTimeout(() => stop(), MAX_RECORDING_MS)
  }

  /** Stops recording and sends the audio for transcription. */
  function stop() {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }

  /** Discards the current recording or pending transcription. */
  function cancel() {
    abortRef.current?.abort()
    const recorder = recorderRef.current
    recorderRef.current = null
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    setListening(false)
  }

  return { supported: serverDictationSupported(), listening, transcribing, start, stop, cancel }
}
