import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'

/** Unknown URL: say so instead of silently showing the home page. */
export default function NotFoundPage() {
  const t = useT()

  useEffect(() => {
    const previous = document.title
    document.title = `${t('Page introuvable')} · JuriPredict`
    return () => {
      document.title = previous
    }
  }, [t])

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-info">{t('Erreur 404')}</p>
      <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        {t('Page introuvable')}
      </h1>
      <p className="mt-4 leading-7 text-slate-300">
        {t('L’adresse demandée n’existe pas ou a été déplacée. Vérifiez le lien, ou repartez de l’accueil.')}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center rounded-xl bg-info px-5 py-2.5 text-sm font-semibold text-navy transition hover:bg-info-hover"
        >
          {t('Retour à l’accueil')}
        </Link>
        <Link
          to="/assistant"
          className="inline-flex items-center rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/8"
        >
          {t('Poser une question')}
        </Link>
      </div>
    </section>
  )
}
