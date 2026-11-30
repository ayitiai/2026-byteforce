import { useEffect, useRef, useState } from 'react'
import { usePreferences } from '../stores/preferences.store.js'
import { toast } from '../stores/toast.store.js'
import { useT } from '../lib/i18n.js'

const ERROR_MESSAGES = {
  'not-allowed': ['Accès au micro refusé', 'Autorisez le micro dans les réglages du navigateur pour dicter votre question.'],
  'service-not-allowed': ['Dictée non autorisée', 'Ce navigateur n’autorise pas la reconnaissance vocale sur cette page.'],
  'audio-capture': ['Aucun micro détecté', 'Vérifiez qu’un micro est branché et disponible.'],
  network: ['Dictée indisponible', 'Le service de reconnaissance vocale du navigateur ne répond pas.'],
  'language-not-supported': ['Langue non prise en charge', 'La dictée n’est pas disponible dans la langue des réponses choisie.'],
  'no-speech': ['Aucune parole détectée', 'Parlez après avoir activé le micro, puis réessayez.'],
}

let privacyNoticeShown = false

function getRecognitionClass() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
}

export const dictationSupported = () => Boolean(getRecognitionClass())

/**
 * Voice dictation with the browser speech recognition engine.
 * onTranscript receives the full recognized text (final + interim) of the
 * current session; the caller decides how to merge it with the draft.
 */
export function useDictation({ onTranscript }) {
  const t = useT()
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef(null)
  const onTranscriptRef = useRef(onTranscript)
  const responseLanguage = usePreferences((state) => state.responseLanguage)

  useEffect(() => {
    onTranscriptRef.current = onTranscript
  }, [onTranscript])

  useEffect(() => () => recognitionRef.current?.abort(), [])

  /** Stops listening; words still being recognized are delivered. */
  function stop() {
    recognitionRef.current?.stop()
  }

  /** Stops immediately and discards pending results (on send or manual typing). */
  function cancel() {
    const recognition = recognitionRef.current
    if (!recognition) return
    recognitionRef.current = null
    recognition.abort()
    setListening(false)
  }

  function start() {
    const Recognition = getRecognitionClass()
    if (!Recognition || recognitionRef.current) return

    const recognition = new Recognition()
    recognition.lang = responseLanguage
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      // Ignore results that arrive after cancel().
      if (recognitionRef.current !== recognition) return
      const text = Array.from(event.results, (result) => result[0].transcript).join('')
      onTranscriptRef.current(text)
    }
    recognition.onerror = (event) => {
      if (event.error === 'aborted') return
      const [title, description] = ERROR_MESSAGES[event.error] ?? ['La dictée s’est interrompue', 'Réessayez dans un instant.']
      toast({ tone: event.error === 'no-speech' ? 'info' : 'warning', title: t(title), description: t(description) })
    }
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null
      setListening(false)
    }

    try {
      recognition.start()
    } catch (error) {
      console.error('Impossible de démarrer la dictée.', error)
      toast({ tone: 'warning', title: t('La dictée n’a pas pu démarrer') })
      return
    }
    recognitionRef.current = recognition
    setListening(true)

    if (!privacyNoticeShown) {
      privacyNoticeShown = true
      toast({
        title: t('Dictée activée'),
        description: t('La reconnaissance vocale est assurée par votre navigateur, qui peut transmettre l’audio à son éditeur. Évitez de dicter des données personnelles sensibles.'),
        duration: 8000,
      })
    }
  }

  return { supported: dictationSupported(), listening, start, stop, cancel }
}
