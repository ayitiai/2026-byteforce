import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { REVIEWED_TEXTS } from 'virtual:reviewed-articles'
import { legalDocuments, LEGAL_STATUS_LABELS, VERIFICATION_STATUS_LABELS } from '../data/legalDocuments.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useT } from '../lib/i18n.js'
import { articlePath } from '../seo/legalArticles.js'
import NotFoundPage from './NotFoundPage.jsx'

// One article of an official text, published only once a reviewer has compared
// it with a verified official edition (src/seo/legalArticles.js). The official
// wording stays in French, in the serif reserved for official texts.

const reviewDate = (date) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function ArticleView({ text, article, previous, next }) {
  const t = useT()
  const edition = legalDocuments.find(({ id }) => id === article.review.comparedWith)
  const title = t('Article {number}', { number: article.number })
  useDocumentTitle(`${title}, ${text.shortTitle}`)
  const neighbour = 'tap gap-1.5 rounded font-semibold text-link hover:underline'
  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <Link to="/ressources" className="tap gap-2 rounded-lg text-sm font-semibold text-link hover:underline"><ArrowLeft size={17} aria-hidden="true" /> {t('Retour aux textes')}</Link>
      <header>
        <p lang="fr" className="text-sm font-semibold text-link">{text.title}</p>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{title}</h1>
        {article.heading && <p lang="fr" className="mt-3 text-fg-muted">{article.heading}</p>}
      </header>

      <section aria-labelledby="article-text">
        <h2 id="article-text" className="sr-only">{t('Texte officiel')}</h2>
        <div lang="fr" className="legal-text whitespace-pre-line rounded-lg border border-line bg-surface p-5 leading-8 text-fg sm:p-6">{article.text}</div>
      </section>

      <section aria-labelledby="article-source" className="border-t border-line pt-8">
        <h2 id="article-source" className="font-heading text-xl font-semibold tracking-tight text-fg">{t('Source et relecture')}</h2>
        <dl className="mt-4 divide-y divide-line text-sm leading-6">
          <div className="py-3 first:pt-0">
            <dt className="font-medium text-fg">{t('Édition officielle comparée')}</dt>
            <dd className="mt-1 text-fg-muted"><span lang="fr">{edition.title} · {edition.version}</span> · {t('page {page}', { page: article.review.page })}</dd>
          </div>
          <div className="py-3">
            <dt className="font-medium text-fg">{t('Vérification de la copie')}</dt>
            <dd className="mt-1 text-fg-muted">{t(VERIFICATION_STATUS_LABELS[edition.verificationStatus])}</dd>
          </div>
          <div className="py-3">
            <dt className="font-medium text-fg">{t('Statut juridique du texte')}</dt>
            <dd className="mt-1 text-fg-muted">{t(LEGAL_STATUS_LABELS[edition.legalStatus])}. {t('Ce statut concerne le texte entier : vérifiez que l’article n’a pas été modifié depuis cette édition.')}</dd>
          </div>
          <div className="py-3">
            <dt className="font-medium text-fg">{t('Relecture')}</dt>
            <dd className="mt-1 text-fg-muted">{t('Transcription comparée avec cette édition par {reviewer}, le {date}.', { reviewer: article.review.reviewer, date: reviewDate(article.review.reviewedAt) })}</dd>
          </div>
          {article.note && (
            <div className="py-3">
              <dt className="font-medium text-fg">{t('Note de relecture')}</dt>
              <dd lang="fr" className="mt-1 text-fg-muted">{article.note}</dd>
            </div>
          )}
        </dl>
        <a href={edition.sourcePdfUrl ?? edition.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold text-fg hover:border-primary">
          <ExternalLink size={16} aria-hidden="true" /> {t('Consulter l’édition officielle')}
        </a>
      </section>

      {(previous || next) && (
        <nav aria-label={t('Articles voisins')} className="flex flex-wrap justify-between gap-4 border-t border-line pt-6">
          {previous ? <Link to={articlePath(text.slug, previous.number)} className={neighbour}><ArrowLeft size={16} aria-hidden="true" /> {t('Article {number}', { number: previous.number })}</Link> : <span />}
          {next && <Link to={articlePath(text.slug, next.number)} className={neighbour}>{t('Article {number}', { number: next.number })} <ArrowRight size={16} aria-hidden="true" /></Link>}
        </nav>
      )}

      <p className="text-sm leading-6 text-fg-muted">
        {t('La relecture porte sur la transcription de l’article ; elle ne dit pas comment il s’applique à une situation.')} {t('JuriPredict informe mais ne remplace pas un avocat.')}{' '}
        <Link to="/methodologie" className="font-semibold text-link hover:underline">{t('Méthodologie et limites')}</Link>
      </p>
    </article>
  )
}

export default function LegalArticlePage() {
  const { textSlug, articleNumber } = useParams()
  const text = REVIEWED_TEXTS.find(({ slug }) => slug === textSlug)
  const index = text?.articles.findIndex(({ number }) => number === articleNumber) ?? -1
  // Not reviewed (or not existing): the same page as any unknown address.
  if (index < 0) return <NotFoundPage />
  return <ArticleView text={text} article={text.articles[index]} previous={text.articles[index - 1]} next={text.articles[index + 1]} />
}
