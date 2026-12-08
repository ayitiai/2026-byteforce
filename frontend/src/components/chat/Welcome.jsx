import {
  ArrowRight,
  BookOpen,
  FileText,
  Gavel,
  Globe2,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { useUi } from '../../stores/ui.store.js'
import { useAssistantAccess } from '../../hooks/useAssistantAccess.js'
import { sendMessage } from '../../hooks/useChat.js'
import { keepPendingQuestion } from '../../lib/pendingQuestion.js'

function greeting(date = new Date()) {
  const h = date.getHours()
  return h >= 18 || h < 4 ? 'Bonsoir' : 'Bonjour'
}

const SUGGESTIONS = [
  {
    icon: Scale,
    text: 'Que prévoit la Constitution haïtienne concernant les droits fondamentaux ?',
  },
  {
    icon: Gavel,
    text: 'Quelles sont les peines prévues pour le vol dans le Code pénal haïtien ?',
  },
  {
    icon: ShieldCheck,
    text: 'Quels droits a une personne pendant une procédure judiciaire ?',
  },
  {
    icon: FileText,
    text: "Comment la Constitution haïtienne protège-t-elle la liberté d'expression ?",
  },
]

const QUICK_LINKS = [
  { icon: BookOpen, label: 'Base juridique', to: '/base-juridique' },
  { icon: Globe2, label: 'Ressources', to: '/ressources' },
]

export default function Welcome({ composer, ephemeral }) {
  const t = useT()
  const navigate = useNavigate()
  const openSettings = useUi((state) => state.openSettings)

  const { signInRequired } = useAssistantAccess()

  function handleSuggestion(text) {
    // A guest signs in first; the suggestion comes back in the composer afterwards.
    if (signInRequired) {
      keepPendingQuestion(t(text))
      navigate(`/connexion?next=${encodeURIComponent('/assistant')}`)
      return
    }
    const id = sendMessage({ content: text, ephemeral: ephemeral ?? false })
    if (id) navigate(`/assistant/c/${id}`)
  }

  if (ephemeral) {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-(--jp-content-width) flex-col justify-center-safe px-4 pb-16 pt-4">
        <h1 className="mb-3 animate-rise-in text-center text-2xl font-semibold tracking-tight text-balance text-fg sm:text-3xl">
          {t('Conversation éphémère')}
        </h1>
        <p className="-mt-1 mb-7 text-center text-sm leading-relaxed text-fg-muted">
          {t(
            "Elle n'apparaîtra pas dans votre historique et disparaîtra dès que vous la quitterez.",
          )}{' '}
          <button
            type="button"
            onClick={() => openSettings('personalization')}
            className="font-medium text-primary hover:underline"
          >
            {t('Personnaliser')}
          </button>
        </p>
        {composer}
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-(--jp-content-width) flex-col justify-center-safe px-4 pb-12 pt-6">
      {/* Greeting & tagline */}
      <div className="mb-8 animate-rise-in text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-medium text-fg-muted">
          <Sparkles size={13} className="text-info" aria-hidden="true" />
          <span>JuriPredict AI · {t('Droit haïtien')}</span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance text-fg sm:text-3xl">
          {t('{greeting}. Quelle question juridique examinons-nous ?', {
            greeting: t(greeting()),
          })}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          {t(
            'Posez une question sur la Constitution ou le Code pénal haïtiens.',
          )}
        </p>
      </div>

      {/* Composer */}
      <div className="animate-pop-in">{composer}</div>

      {/* Suggestion chips */}
      <div className="mt-5 animate-fade-in" style={{ animationDelay: '80ms' }}>
        <p className="mb-2.5 text-center text-xs font-medium uppercase tracking-wide text-fg-subtle">
          {t('Suggestions')}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map(({ icon: Icon, text }) => (
            <button
              key={text}
              type="button"
              onClick={() => handleSuggestion(text)}
              className="group flex items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 text-left text-sm text-fg-muted shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-hover hover:text-fg hover:shadow-md"
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <Icon size={14} aria-hidden="true" />
              </span>
              <span className="leading-snug">{t(text)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Quick links to resources */}
      <div
        className="mt-5 flex flex-wrap justify-center gap-2 animate-fade-in"
        style={{ animationDelay: '160ms' }}
      >
        {QUICK_LINKS.map(({ icon: Icon, label, to }) => (
          <Link
            key={to}
            to={to}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium text-fg-muted transition hover:border-primary/30 hover:bg-hover hover:text-fg"
          >
            <Icon size={14} className="text-primary" aria-hidden="true" />
            {t(label)}
            <ArrowRight size={12} aria-hidden="true" className="text-fg-subtle" />
          </Link>
        ))}
      </div>
    </div>
  )
}
