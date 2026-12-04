import { useEffect, useState } from 'react'
import { useT } from '../../lib/i18n.js'
import { stripSourceMarkers } from '../../lib/streaming.js'

const STREAM_STAGES = {
  translating_question: 'Traduction de la question pour la recherche…',
  retrieving: 'Recherche des articles…',
  retrieved: 'Articles retrouvés ; le modèle local les lit avant d’écrire…',
  generating: 'Le modèle local lit les articles avant d’écrire…',
  generated: 'Vérification des citations…',
  validating_citations: 'Vérification des citations…',
  translating_answer: 'Traduction de la réponse en créole (peut prendre plusieurs minutes)…',
}

function useElapsedSeconds() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])
  return seconds
}

// Progressive answer (streaming). Always labelled provisional: the validated
// answer, with its verified citations and warnings, replaces it when complete.
export default function StreamingAnswer({ stream }) {
  const t = useT()
  const seconds = useElapsedSeconds()
  const writing = stream.stage === 'generating' && stream.text
  const phase = writing ? t('Réponse en cours de génération…') : t(STREAM_STAGES[stream.stage] ?? 'En attente de la réponse du service…')
  return (
    <div data-testid="streaming-answer" className="animate-fade-in rounded-2xl border border-dashed border-line p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">
        {t('Réponse en cours de génération — texte provisoire, citations non vérifiées')}
      </p>
      <p className="mt-1 flex items-center gap-2 text-sm text-fg-muted">
        <span role="status">{phase}</span>
        <span aria-hidden="true" className="tabular-nums">{t('{seconds} s', { seconds })}</span>
      </p>
      {stream.text && (
        <p className="mt-3 whitespace-pre-wrap break-words text-base leading-7 text-fg-muted">
          {stripSourceMarkers(stream.text)}
          <span aria-hidden="true" className="ml-0.5 animate-pulse">▍</span>
        </p>
      )}
    </div>
  )
}

