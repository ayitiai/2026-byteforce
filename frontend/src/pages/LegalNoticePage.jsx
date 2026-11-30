import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import LegalDisclaimer from '../components/layout/LegalDisclaimer.jsx'

export default function LegalNoticePage() {
  const t = useT()
  return (
    <article className="mx-auto max-w-4xl space-y-8">
      <header className="rounded-[2rem] bg-[#0B1930] px-6 py-10 text-white shadow-[0_20px_50px_rgba(11,25,48,0.18)] sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#12C7B0]">{t('Informations')}</p>
        <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">{t('Avertissement juridique')}</h1>
      </header>

      <div className="rounded-[1.75rem] border border-[#dfe7f2] bg-white p-2 shadow-sm sm:p-3">
        <LegalDisclaimer />
      </div>

      <section className="space-y-5 rounded-[1.75rem] border border-[#dfe7f2] bg-white p-6 leading-8 text-slate-600 shadow-sm sm:p-8">
        <div>
          <h2 className="font-heading text-xl font-bold text-[#0B1930]">{t('Ce que JuriPredict n’est pas')}</h2>
          <p className="mt-2">
            {t('JuriPredict ne fournit pas de conseil juridique personnalisé et n’établit aucune relation avocat-client. Les analyses présentent des pistes possibles, jamais la prédiction certaine d’une décision.')}
          </p>
        </div>
        <div>
          <h2 className="font-heading text-xl font-bold text-[#0B1930]">{t('Juridiction applicable')}</h2>
          <p className="mt-2">
            {t('Les règles juridiques varient selon le pays, et parfois selon l’État, la province ou la région. Une information sur le droit haïtien ne s’applique pas automatiquement à une situation vécue dans un autre pays. Vérifiez toujours le droit en vigueur là où vous résidez.')}
          </p>
        </div>
        <div>
          <h2 className="font-heading text-xl font-bold text-[#0B1930]">{t('Sources et mises à jour')}</h2>
          <p className="mt-2">
            {t('Les liens vers des ressources externes sont fournis à titre indicatif. Leur contenu relève de leurs éditeurs. Une ressource marquée « lien vérifié » répondait à la date indiquée, sans garantie sur l’actualité de son contenu. Consultez la version officielle et la date des textes.')}
          </p>
        </div>
        <div>
          <h2 className="font-heading text-xl font-bold text-[#0B1930]">{t('Données personnelles')}</h2>
          <p className="mt-2">
            {t('N’indiquez pas de noms, d’adresses, de numéros de téléphone ou de dossier dans vos questions. Dans cette version, les conversations sont conservées dans votre navigateur.')}
          </p>
        </div>
      </section>

      <p className="text-sm leading-6 text-slate-500">
        {t('Besoin d’aide ?')} <Link to="/ressources?type=legal-aid" className="font-semibold text-[#2457E6] hover:underline">{t('services d’assistance juridique')}</Link> {t('de votre pays peuvent vous orienter.')}
      </p>
    </article>
  )
}
