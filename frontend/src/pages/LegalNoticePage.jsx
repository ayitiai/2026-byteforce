import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import { PageIntro, Section } from '../components/layout/Editorial.jsx'
import LegalDisclaimer from '../components/layout/LegalDisclaimer.jsx'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

export default function LegalNoticePage() {
  const t = useT()
  useDocumentTitle(t('Avertissement juridique'))
  return (
    <article className="space-y-12 sm:space-y-14">
      <PageIntro title={t('Avertissement juridique')} />

      <LegalDisclaimer />

      <Section headingId="notice-0" title={t('Ce que JuriPredict n’est pas')}>
        <p className="leading-7 text-fg-muted">
          {t('JuriPredict ne fournit pas de conseil juridique personnalisé et n’établit aucune relation avocat-client. Les analyses présentent des pistes possibles, jamais la prédiction certaine d’une décision.')}
        </p>
      </Section>

      <Section headingId="notice-1" title={t('Juridiction applicable')}>
        <p className="leading-7 text-fg-muted">
          {t('Les règles juridiques varient selon le pays, et parfois selon l’État, la province ou la région. Une information sur le droit haïtien ne s’applique pas automatiquement à une situation vécue dans un autre pays. Vérifiez toujours le droit en vigueur là où vous résidez.')}
        </p>
      </Section>

      <Section headingId="notice-2" title={t('Sources et mises à jour')}>
        <p className="leading-7 text-fg-muted">
          {t('Les liens vers des ressources externes sont fournis à titre indicatif. Leur contenu relève de leurs éditeurs. Une ressource marquée « lien vérifié » répondait à la date indiquée, sans garantie sur l’actualité de son contenu. Consultez la version officielle et la date des textes.')}
        </p>
      </Section>

      <Section headingId="notice-3" title={t('Données personnelles')}>
        <p className="leading-7 text-fg-muted">
          {t('N’indiquez pas de noms, d’adresses, de numéros de téléphone ou de dossier dans vos questions. L’historique de vos conversations est conservé dans votre navigateur.')}
        </p>
      </Section>

      <p className="text-sm leading-6 text-fg-muted">
        {t('Besoin d’aide ?')} <Link to="/ressources?type=legal-aid" className="font-semibold text-link hover:underline">{t('services d’assistance juridique')}</Link> {t('de votre pays peuvent vous orienter.')}
      </p>
    </article>
  )
}
