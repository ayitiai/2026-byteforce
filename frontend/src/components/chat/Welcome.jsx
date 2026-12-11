import { Link, useNavigate } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { useUi } from '../../stores/ui.store.js'
import { useAssistantAccess } from '../../hooks/useAssistantAccess.js'
import { sendMessage } from '../../hooks/useChat.js'
import { usePwa } from '../../lib/pwa.js'
import { useConversations } from '../../stores/conversations.store.js'
import { keepPendingQuestion } from '../../lib/pendingQuestion.js'

const SUGGESTIONS = [
  'Que prévoit la Constitution haïtienne concernant les droits fondamentaux ?',
  'Quelles sont les peines prévues pour le vol dans le Code pénal haïtien ?',
  "Comment la Constitution haïtienne protège-t-elle la liberté d'expression ?",
]

/** Phones only: the history is always visible beside the assistant on larger screens. */
function RecentConversations() {
  const t = useT()
  const conversations = useConversations((state) => state.conversations)
  const recent = conversations
    .filter(({ archived, ephemeral }) => !archived && !ephemeral)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 2)
  if (!recent.length) return null
  return (
    <section aria-labelledby="recent-heading" className="mt-6 md:hidden">
      <h2 id="recent-heading" className="text-sm font-medium text-fg-muted">{t('Reprendre')}</h2>
      <ul className="mt-1 divide-y divide-line">
        {recent.map(({ id, title }) => (
          <li key={id}>
            <Link to={`/assistant/c/${id}`} className="flex min-h-11 items-center rounded-lg px-2 text-sm text-fg hover:bg-hover">
              <span className="truncate">{title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Welcome({ composer, ephemeral }) {
  const t = useT()
  const navigate = useNavigate()
  const openSettings = useUi((state) => state.openSettings)

  const online = usePwa((state) => state.online)
  const { signInRequired } = useAssistantAccess()

  function handleSuggestion(text) {
    // A guest signs in first; the suggestion comes back in the composer afterwards.
    if (signInRequired) {
      keepPendingQuestion(t(text))
      navigate(`/connexion?next=${encodeURIComponent('/assistant')}`)
      return
    }
    const id = sendMessage({ content: t(text), ephemeral: ephemeral ?? false })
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
            className="font-medium text-link hover:underline"
          >
            {t('Personnaliser')}
          </button>
        </p>
        {composer}
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-(--jp-content-width) flex-col justify-center-safe px-4 pb-8 pt-6 sm:pb-12">
      <div className="mb-8 text-center">
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
          {t('Posez votre question sur le droit haïtien')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-fg-muted">
          {t('Les réponses s’appuient sur la Constitution et le Code pénal.')}
        </p>
      </div>

      {composer}

      <RecentConversations />

      <section aria-labelledby="suggestions-heading" className="mt-6">
        <h2 id="suggestions-heading" className="text-sm font-medium text-fg-muted">{t('Exemples de questions')}</h2>
        <ul className="mt-1 divide-y divide-line">
          {SUGGESTIONS.map((text) => (
            <li key={text}>
              <button
                type="button"
                onClick={() => handleSuggestion(text)}
                disabled={!online}
                className="min-h-11 w-full rounded-lg px-2 py-2.5 text-left text-sm leading-6 text-fg hover:bg-hover disabled:opacity-60"
              >
                {t(text)}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-5 text-sm text-fg-muted">
        {t('Vous préférez lire les textes ?')}{' '}
        <Link to="/base-juridique" className="font-semibold text-link hover:underline">{t('Recherche juridique')}</Link>
      </p>
    </div>
  )
}
