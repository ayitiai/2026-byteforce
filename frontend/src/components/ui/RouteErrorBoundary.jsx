import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react'
import { Component } from 'react'
import { describeAppError } from '../../lib/appErrors.js'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'

const COPY = {
  offline: {
    title: 'Cette page n’est pas encore disponible hors ligne',
    body: 'Elle n’a pas été ouverte depuis votre dernière connexion. Reconnectez-vous à Internet, puis réessayez.',
    action: 'Réessayer',
  },
  outdated: {
    title: 'Une nouvelle version de JuriPredict est disponible',
    body: 'Cette page a changé depuis votre dernière visite. Rechargez pour obtenir la version à jour.',
    action: 'Recharger la page',
  },
  unexpected: {
    title: 'Cette page n’a pas pu s’afficher',
    body: 'Une erreur inattendue s’est produite. Vos conversations enregistrées sur cet appareil ne sont pas affectées.',
    action: 'Recharger la page',
  },
}

function ErrorScreen({ kind, className }) {
  const t = useT()
  const copy = COPY[kind]
  const Icon = kind === 'offline' ? WifiOff : AlertTriangle
  return (
    <div role="alert" className={cx('flex flex-1 flex-col items-center justify-center px-6 py-16 text-center', 'text-fg', className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-warning-soft text-fg">
        <Icon size={22} aria-hidden="true" />
      </span>
      <h1 className="mt-5 max-w-md text-balance font-heading text-xl font-bold tracking-tight">{t(copy.title)}</h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-fg-muted">{t(copy.body)}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover"
        >
          <RefreshCw size={16} aria-hidden="true" /> {t(copy.action)}
        </button>
        {/* A plain link, not the router: the router tree is what failed. */}
        <a href="/" className="inline-flex h-11 items-center px-3 text-sm font-semibold text-link underline-offset-4 hover:underline">
          {t('Retour à l’accueil')}
        </a>
      </div>
    </div>
  )
}

/**
 * Keeps a failing route from blanking the whole app. A lazy chunk that cannot
 * load stays failed for this page load (React caches the rejected import), so
 * the only real recovery is a reload: the action says so instead of pretending
 * to retry in place. `resetKey` (the pathname) clears the error on navigation.
 */
export default class RouteErrorBoundary extends Component {
  state = { error: null, resetKey: this.props.resetKey }

  static getDerivedStateFromError(error) {
    return { error }
  }

  static getDerivedStateFromProps(props, state) {
    if (props.resetKey !== state.resetKey) return { error: null, resetKey: props.resetKey }
    return null
  }

  componentDidCatch(error) {
    // Name and message only: never the component props, which can hold a question.
    console.error('Route rendering failed:', error?.name, error?.message)
  }

  render() {
    if (!this.state.error) return this.props.children
    return <ErrorScreen kind={describeAppError(this.state.error)} className={this.props.className} />
  }
}
