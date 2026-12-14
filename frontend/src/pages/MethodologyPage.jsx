import { Link } from 'react-router-dom'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useT } from '../lib/i18n.js'

// How answers are built and what is verified, stated from what the product
// actually does (corpus, engines, statuses, review of article pages). No
// promise of delay, accuracy or completeness: keep it that way when editing.

function Part({ id, title, children }) {
  return (
    <section aria-labelledby={id} className="border-t border-line pt-8">
      <h2 id={id} className="font-heading text-xl font-semibold tracking-tight text-fg sm:text-2xl">{title}</h2>
      <div className="mt-4 space-y-4 leading-7 text-fg-muted">{children}</div>
    </section>
  )
}

export default function MethodologyPage() {
  const t = useT()
  useDocumentTitle(t('Méthodologie et limites'))
  return (
    <article className="mx-auto max-w-3xl space-y-10">
      <header>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-fg sm:text-4xl">{t('Méthodologie et limites')}</h1>
        <p className="mt-4 text-lg leading-8 text-fg-muted">
          {t('Comment JuriPredict AI trouve les textes, construit ses réponses et indique ce qui est vérifié et ce qui ne l’est pas.')}
        </p>
      </header>

      <Part id="method-corpus" title={t('Les textes utilisés')}>
        <p>{t('L’assistant répond à partir de deux textes haïtiens : la Constitution de 1987 amendée et le Code pénal.')}</p>
        <p>{t('Le Code civil, le Code fiscal et le Code des douanes sont proposés à la lecture dans Textes et ressources ; l’assistant ne s’en sert pas pour répondre. La jurisprudence n’est pas couverte.')}</p>
      </Part>

      <Part id="method-answer" title={t('Comment une réponse est construite')}>
        <ol className="list-decimal space-y-2 pl-5">
          <li>{t('Le service cherche dans ces textes les articles liés à la question.')}</li>
          <li>{t('Les passages les plus proches de la question sont retenus.')}</li>
          <li>{t('L’intelligence artificielle rédige une explication en langage courant qui cite ces passages ; chaque citation ouvre l’article et son extrait.')}</li>
        </ol>
        <p>{t('Le mode Standard répond sans consulter les textes : ses réponses ne citent aucun article et le signalent.')}</p>
      </Part>

      <Part id="method-status" title={t('Statut juridique et vérification')}>
        <p>{t('Chaque texte porte deux indications distinctes. Le statut juridique dit si le texte est en vigueur, remplacé ou encore à confirmer. La vérification dit si la copie consultée provient d’une source officielle vérifiée ou reste à authentifier. L’une ne se déduit jamais de l’autre.')}</p>
        <p>{t('La copie du Code pénal utilisée est en attente d’authentification. Pour la Constitution, l’édition du Moniteur est vérifiée dans les répertoires officiels ; la copie fournie séparément n’a pas encore été comparée à cette édition.')}</p>
        <p>{t('Les passages cités dans les réponses ne sont pas vérifiés juridiquement, et l’indiquent.')}</p>
      </Part>

      <Part id="method-articles" title={t('Pages d’articles')}>
        <p>{t('Un article n’est publié sur sa propre page qu’après une relecture humaine : une personne compare sa transcription avec une édition officielle vérifiée et note la date et la page. Les réponses de l’assistant ne sont jamais publiées.')}</p>
      </Part>

      <Part id="method-limits" title={t('Limites')}>
        <ul className="list-disc space-y-2 pl-5">
          <li>{t('L’intelligence artificielle peut se tromper, oublier un article ou en résumer mal la portée.')}</li>
          <li>{t('JuriPredict informe mais ne remplace pas un avocat.')}</li>
          <li>{t('Un texte peut avoir été modifié depuis l’édition consultée : vérifiez la version officielle et sa date.')}</li>
          <li>{t('Le droit haïtien ne s’applique pas automatiquement à une situation vécue dans un autre pays.')}</li>
          <li>{t('Les traductions en créole affichées par JuriPredict ne sont pas des versions officielles des textes.')}</li>
        </ul>
      </Part>

      <Part id="method-data" title={t('Vos données')}>
        <p>{t('Les réponses de l’assistant nécessitent un compte.')} {t('N’indiquez pas de noms, d’adresses, de numéros de téléphone ou de dossier dans vos questions. L’historique de vos conversations est conservé dans votre navigateur.')}</p>
      </Part>

      <Part id="method-report" title={t('Signaler une erreur')}>
        <p>
          {t('Vous avez repéré une erreur dans une réponse, un article ou une source ?')}{' '}
          <Link to="/support" className="font-semibold text-link hover:underline">{t('Signalez une erreur via la page Contact')}</Link>.
        </p>
        <p>
          {t('Voir aussi :')} <Link to="/avertissement-juridique" className="font-semibold text-link hover:underline">{t('Avertissement juridique')}</Link>.
        </p>
      </Part>
    </article>
  )
}
