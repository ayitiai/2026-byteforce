import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

/** Unknown URL: say so instead of silently showing the home page. */
export default function NotFoundPage() {
  const t = useT()

  useDocumentTitle(t('Page introuvable'))

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
      <p className="text-sm font-medium text-link">{t('Erreur 404')}</p>
      <h1 className="ed-title mt-4 text-fg">
        {t('Page introuvable')}
      </h1>
      <p className="ed-lead mt-5 text-fg-muted">
        {t('L’adresse demandée n’existe pas ou a été déplacée. Vérifiez le lien, ou repartez de l’accueil.')}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="btn btn-primary"
        >
          {t('Retour à l’accueil')}
        </Link>
        <Link
          to="/assistant"
          className="btn btn-secondary"
        >
          {t('Poser une question')}
        </Link>
      </div>
    </section>
  )
}
