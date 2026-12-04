import { AlertTriangle, AudioLines, Mic, MicOff, PhoneOff, Plug, RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVoiceConversation } from '../../hooks/useVoiceConversation.js'
import { cx } from '../../lib/cx.js'
import { answerLanguage, engineSummary } from '../../lib/engines.js'
import { useT } from '../../lib/i18n.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { useUi } from '../../stores/ui.store.js'
import Button from '../ui/Button.jsx'
import Dialog from '../ui/Dialog.jsx'
import IconButton from '../ui/IconButton.jsx'

const STATUS_LABELS = {
  idle: 'Préparation…',
  connecting: 'Connexion au service vocal…',
  listening: 'Je vous écoute',
  thinking: 'Analyse de votre question…',
  speaking: 'JuriPredict répond',
  ended: 'Conversation terminée',
  error: 'Conversation interrompue',
  not_configured: 'Service vocal non connecté',
}

const ACTIVE = new Set(['listening', 'thinking', 'speaking'])

function Orb({ status, level }) {
  const offline = status === 'not_configured' || status === 'error' || status === 'ended'
  const amplitude = status === 'speaking' ? level.output : status === 'listening' ? level.input : 0
  return (
    <div className="relative grid size-44 place-items-center sm:size-52" aria-hidden="true">
      {!offline && (
        <span
          className={cx(
            'absolute inset-0 rounded-full bg-primary/15',
            (status === 'connecting' || status === 'thinking') && 'animate-pulse',
          )}
          style={{ transform: `scale(${1 + amplitude * 0.25})`, transition: 'transform 120ms linear' }}
        />
      )}
      <span
        className={cx(
          'grid size-32 place-items-center rounded-full shadow-pop transition-colors duration-300 sm:size-36',
          offline ? 'bg-surface-2 text-fg-subtle' : 'bg-linear-to-br from-primary to-secondary text-on-primary',
        )}
        style={{ transform: `scale(${1 + amplitude * 0.12})`, transition: 'transform 120ms linear' }}
      >
        {status === 'error' ? <AlertTriangle size={38} /> : status === 'not_configured' ? <Plug size={38} /> : <AudioLines size={42} />}
      </span>
    </div>
  )
}

function VoiceSession({ conversationId, onConversationCreated, onClose }) {
  const t = useT()
  const voice = useVoiceConversation({ conversationId, onConversationCreated })
  const { status, error, muted, live, level } = voice
  const active = ACTIVE.has(status)
  const inSession = active || status === 'connecting'

  // Start once when the panel opens; the hook ends the session on unmount.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void voice.start(), [])

  function close() {
    voice.end()
    onClose()
  }

  return (
    <div className="flex h-full flex-col items-center">
      <div className="flex w-full max-w-xl flex-1 flex-col items-center justify-center-safe gap-6 px-4 py-6 text-center">
        <Orb status={status} level={level} />
        <p className="text-xl font-semibold text-fg" aria-live="polite">
          {t(muted && active ? 'Micro coupé' : STATUS_LABELS[status])}
        </p>

        {status === 'not_configured' && (
          <p className="max-w-md text-sm leading-relaxed text-fg-muted">
            {t('La conversation vocale sera disponible une fois l’agent vocal de JuriPredict connecté. En attendant, utilisez le bouton micro du champ de saisie pour dicter votre question.')}
          </p>
        )}
        {status === 'error' && (
          <div className="flex flex-col items-center gap-3">
            <p role="alert" className="max-w-md text-sm leading-relaxed text-fg-muted">{t(error)}</p>
            <Button size="sm" onClick={() => voice.start()}>
              <RefreshCw size={14} aria-hidden="true" /> {t('Réessayer')}
            </Button>
          </div>
        )}

        {(live.user || live.assistant) && (
          <div className="w-full space-y-2 text-left text-sm leading-relaxed" aria-live="polite">
            {live.user && (
              <p className="ml-auto max-w-[85%] rounded-2xl bg-surface-2 px-3.5 py-2 text-fg">{live.user}</p>
            )}
            {live.assistant && <p className="max-w-[85%] text-fg-muted">{live.assistant}</p>}
          </div>
        )}
      </div>

      <div className="flex w-full flex-col items-center gap-4 border-t border-line px-4 pb-6 pt-5">
        <div className="flex items-center gap-4">
          {inSession && (
            <IconButton
              label={t(muted ? 'Réactiver le micro' : 'Couper le micro')}
              tooltipPlacement="top"
              size="lg"
              disabled={!active}
              aria-pressed={muted}
              onClick={voice.toggleMute}
              className={cx('size-14 rounded-full border border-line', muted && 'bg-danger-soft! text-danger!')}
            >
              {muted ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}
            </IconButton>
          )}
          {inSession ? (
            <Button variant="danger" className="h-14 rounded-full px-6" onClick={close} data-autofocus>
              <PhoneOff size={20} aria-hidden="true" /> {t('Terminer')}
            </Button>
          ) : (
            <Button className="h-12 rounded-full px-6" onClick={close} data-autofocus>
              {t('Fermer')}
            </Button>
          )}
        </div>
        {status !== 'not_configured' && (
          <p className="max-w-md text-center text-xs leading-relaxed text-fg-subtle">
            {t('Les réponses vocales sont informatives et ne constituent pas un avis juridique. La transcription est enregistrée dans la conversation.')}{' '}
            {t('Voix de synthèse : votre question est transcrite et la réponse lue par un service vocal externe (OpenAI en français, Lambbi en créole) ; la réponse elle-même vient des sources de JuriPredict.')}
          </p>
        )}
      </div>
    </div>
  )
}

/** Full-screen voice panel, mounted once in the shell so the session survives navigation. */
export default function VoiceConversation() {
  const t = useT()
  const navigate = useNavigate()
  const voiceSession = useUi((state) => state.voiceSession)
  const closeVoiceSession = useUi((state) => state.closeVoiceSession)
  const engine = usePreferences((state) => state.engine)
  const language = answerLanguage(usePreferences((state) => state.responseLanguage))

  return (
    <Dialog
      open={Boolean(voiceSession)}
      onClose={closeVoiceSession}
      size="full"
      title={t('Conversation vocale')}
      description={t(engineSummary(engine, language.code))}
      bodyClassName="flex flex-col p-0"
    >
      {voiceSession && (
        <VoiceSession
          conversationId={voiceSession.conversationId}
          onConversationCreated={(id) => navigate(`/assistant/c/${id}`)}
          onClose={closeVoiceSession}
        />
      )}
    </Dialog>
  )
}
