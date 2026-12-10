import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import { AlertCircle } from 'lucide-react'
import QualificationCard from '../components/analysis/QualificationCard.jsx'
import ScenarioTabs from '../components/analysis/ScenarioTabs.jsx'
import LegalDisclaimer from '../components/layout/LegalDisclaimer.jsx'
import { useAnalysis } from '../context/useAnalysis.js'
import { analyzeCaseMock } from '../services/api.js'

function AiBadge() {
  const t = useT()
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary-soft px-2.5 py-1 text-xs font-medium text-fg">
      {t('Généré par l’IA')}
    </span>
  )
}

export default function ResultPage() {
  const t = useT()
  const { facts, setFacts, result, setResult, status } = useAnalysis()
  const [newFact, setNewFact] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (status === 'loading') return <p role="status" className="mx-auto max-w-2xl rounded-xl bg-surface p-8 text-center">{t('Analyse en cours…')}</p>
  if (status === 'error') return <section role="alert" className="mx-auto max-w-2xl rounded-xl border border-danger/30 bg-surface p-8 text-center"><h1 className="font-semibold text-fg">{t('L’analyse n’a pas abouti')}</h1><p className="mt-2 text-sm text-fg-muted">{t('Réessayez depuis le formulaire de description.')}</p><Link to="/" className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary">{t('Retour')}</Link></section>
  if (!result) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface p-8 text-center">
        <h1 className="text-xl font-semibold text-fg">{t('Aucune analyse en cours')}</h1>
        <p className="mt-2 text-sm text-fg-muted">
          {t('Décrivez une situation pour consulter les pistes juridiques.')}
        </p>
        <Link
          to="/assistant"
          className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover"
        >
          {t('Commencer une analyse')}
        </Link>
      </section>
    )
  }

  async function addFact(event) {
    event.preventDefault()
    const updatedFacts = `${facts} ${newFact}`.trim()
    if (!newFact.trim() || loading) return

    setLoading(true)
    setError('')
    try {
      const updatedResult = await analyzeCaseMock(updatedFacts)
      setFacts(updatedFacts)
      setResult(updatedResult)
      setNewFact('')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : t('La réanalyse a échoué. Réessayez.'),
      )
    } finally {
      setLoading(false)
    }
  }

  const qualifications = result.possible_qualifications ?? []
  const scenarios = result.scenarios ?? []
  const limitations = result.limitations ?? []
  const clarificationQuestions = result.clarification_questions ?? []

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-link">
          {t('Étape 2 · Comprendre et vérifier')}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg">
          {t('Résultat de l’analyse')}
        </h1>
      </header>

      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-fg">{t('Faits fournis')}</h2>
          <span className="text-xs text-fg-muted">{t('Votre description')}</span>
        </div>
        <p className="mt-3 whitespace-pre-wrap rounded-xl bg-surface-2 p-4 text-sm leading-6 text-fg">
          {facts}
        </p>
        <form onSubmit={addFact} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="new-fact">
            {t('Ajouter un fait')}
          </label>
          <input
            id="new-fact"
            value={newFact}
            onChange={(event) => setNewFact(event.target.value)}
            placeholder={t('Ajouter un fait (ex. : la personne aurait utilisé la violence)')}
            className="min-w-0 flex-1 rounded-xl border border-line-strong px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={!newFact.trim() || loading}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t(loading ? 'Réanalyse…' : 'Ajouter et réanalyser')}
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {t(error)}
          </p>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="analysis-heading">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="analysis-heading" className="text-xl font-semibold text-fg">
            {t('Analyse IA')}
          </h2>
          <AiBadge />
        </div>
        <p className="rounded-xl border border-primary/20 bg-primary-soft p-4 text-sm leading-6 text-fg">
          {result.case_summary}
        </p>
        {qualifications.length > 0 ? (
          <>
            <h3 className="pt-1 text-sm font-semibold uppercase tracking-wide text-fg-muted">
              {t('Qualifications possibles')}
            </h3>
            {qualifications.map((qualification, index) => (
              <QualificationCard
                key={`${qualification.name}-${index}`}
                qualification={qualification}
                index={index}
              />
            ))}
          </>
        ) : (
          <p className="flex gap-2 rounded-xl border border-warning/30 bg-warning-soft p-4 text-sm leading-6 text-fg">
            <AlertCircle className="mt-1 shrink-0 text-warning" size={17} aria-hidden="true" />
            {t('Les documents disponibles ne permettent pas d’établir cette information avec suffisamment de certitude.')}
          </p>
        )}
      </section>

      {clarificationQuestions.length > 0 && (
        <section className="rounded-xl border border-primary bg-primary-soft p-5">
          <h2 className="font-semibold text-fg">{t('Précisions utiles')}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg">
            {clarificationQuestions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-fg">{t('Scénarios possibles')}</h2>
          <AiBadge />
        </div>
        {scenarios.length > 0 ? (
          <ScenarioTabs scenarios={scenarios} />
        ) : (
          <p className="rounded-xl bg-surface p-4 text-sm text-fg-muted">
            {t('Aucun scénario n’est disponible pour cette analyse.')}
          </p>
        )}
      </section>

      {limitations.length > 0 && (
        <section className="rounded-xl border border-warning/30 bg-warning-soft p-5 text-sm">
          <h2 className="font-semibold text-fg">{t('Limites de l’analyse')}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-6 text-fg">
            {limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        </section>
      )}

      <LegalDisclaimer />
    </div>
  )
}
