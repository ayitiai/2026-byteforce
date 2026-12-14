import { Link } from 'react-router-dom'
import { DefinitionRows, MoreLink, PageIntro, Section, TeamList } from '../components/layout/Editorial.jsx'
import SocialLinks from '../components/layout/SocialLinks.jsx'
import { SERVICES } from '../data/services.js'
import { useT } from '../lib/i18n.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const commitments = [
  {
    title: 'Clarté de l’information',
    text: 'Expliquer le droit avec des mots simples, en distinguant toujours l’explication du texte de loi.',
  },
  {
    title: 'Transparence sur les sources',
    text: 'Relier chaque information juridique aux textes utilisés et permettre de consulter les sources.',
  },
  {
    title: 'Accessibilité des ressources',
    text: 'Proposer une plateforme en français et en kreyòl, utilisable sur téléphone comme sur ordinateur.',
  },
  {
    title: 'Amélioration continue',
    text: 'Enrichir les textes disponibles et corriger les erreurs qui nous sont signalées.',
  },
  {
    title: 'Intelligence artificielle responsable',
    text: 'Présenter des pistes plutôt que des certitudes, signaler les incertitudes et les informations manquantes.',
  },
  {
    title: 'Respect des limites',
    text: 'Rappeler que l’assistance automatisée informe et ne remplace pas un professionnel du droit.',
  },
]

// Table of contents: the page is long enough to need one.
const CONTENTS = [
  { id: 'vision', label: 'Notre vision' },
  { id: 'plateforme', label: 'Ce que propose la plateforme' },
  { id: 'approche', label: 'Notre approche' },
  { id: 'engagements', label: 'Nos engagements' },
  { id: 'equipe', label: 'L’équipe derrière JuriPredict AI' },
  { id: 'byteforce', label: 'ByteForce' },
]

export default function AboutPage() {
  const t = useT()
  useDocumentTitle(t('À propos'))
  return (
    <article className="space-y-16 sm:space-y-20">
      <div>
        <PageIntro
          title={t('À propos de JuriPredict AI')}
          lead={t('Une plateforme LegalTech pour accéder au droit haïtien, rechercher les références juridiques et mieux comprendre les textes de loi.')}
        />
        <nav aria-label={t('Sur cette page')} className="mt-8">
          <ul className="flex flex-wrap gap-x-6 gap-y-1">
            {CONTENTS.map(({ id, label }) => (
              <li key={id}>
                <Link to={`#${id}`} className="tap rounded text-sm text-fg-muted underline decoration-line-strong underline-offset-4 hover:text-link">{t(label)}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <Section id="vision" headingId="vision-heading" title={t('Notre vision')}>
        <p className="ed-lead text-fg">
          {t('Mettre l’information juridique à la portée du plus grand nombre grâce à des outils numériques accessibles et structurés.')}
        </p>
        <h3 className="mt-8 font-semibold text-fg">{t('Notre mission')}</h3>
        <p className="mt-1.5 leading-7 text-fg-muted">
          {t('Faciliter la recherche, l’accès et la compréhension des ressources juridiques haïtiennes à travers une plateforme numérique spécialisée.')}
        </p>
        <h3 className="mt-6 font-semibold text-fg">{t('Pourquoi JuriPredict AI ?')}</h3>
        <p className="mt-1.5 leading-7 text-fg-muted">
          {t('Trouver le bon texte de loi et le comprendre reste difficile sans formation juridique. JuriPredict AI réunit la recherche, la consultation et l’explication des textes, pour les citoyens, les étudiants, les professionnels du droit et les organisations, en Haïti et dans la diaspora.')}
        </p>
      </Section>

      <Section id="plateforme" headingId="services-heading" title={t('Ce que propose la plateforme')}>
        <ul className="divide-y divide-line">
          {SERVICES.map(({ to, title, text }) => (
            <li key={to} className="py-5 first:pt-0 last:pb-0">
              <h3><MoreLink to={to}>{t(title)}</MoreLink></h3>
              <p className="mt-1 leading-7 text-fg-muted">{t(text)}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="approche" headingId="approach-heading" title={t('Notre approche')}>
        <p className="leading-7 text-fg-muted">
          {t('La technologie est au service du texte de loi. La plateforme recherche d’abord les passages utiles, puis présente une explication qui renvoie aux articles cités. Elle est conçue pour signaler quand les textes disponibles ne suffisent pas.')}
        </p>
        <div role="note" className="mt-6 border-l-2 border-warning pl-5">
          <p className="leading-7 text-fg">
            {t('JuriPredict est un outil d’information et d’aide à la recherche. Il ne remplace ni un avocat, ni un juge, ni une juridiction.')}
          </p>
          <MoreLink to="/avertissement-juridique" className="mt-1">{t('Lire l’avertissement juridique')}</MoreLink>
        </div>
      </Section>

      <Section id="engagements" headingId="commitments-heading" title={t('Nos engagements')}>
        <DefinitionRows items={commitments.map(({ title, text }) => ({ title: t(title), text: t(text) }))} />
      </Section>

      <Section id="equipe" headingId="team-heading" title={t('L’équipe derrière JuriPredict AI')}>
        <p className="leading-7 text-fg-muted">
          {t('Une équipe engagée dans la conception de solutions numériques qui rapprochent la technologie des besoins réels.')}
        </p>
        <TeamList className="mt-6" />
      </Section>

      <Section id="byteforce" headingId="byteforce-heading" title="ByteForce">
        {/* The logo is drawn for a dark background (white « BYTE »). */}
        <div data-theme="dark" className="flex w-fit rounded-2xl bg-sidebar px-6 py-4">
          <img
            src="/brand/byteforce-logo.webp"
            alt={t('ByteForce — Build, Innovate, Empower — Haïti')}
            width="960"
            height="602"
            loading="lazy"
            decoding="async"
            className="h-auto w-28"
          />
        </div>
        <p className="ed-lead mt-6 text-fg">{t('Concevoir la technologie qui répond aux enjeux d’aujourd’hui.')}</p>
        <p className="mt-5 leading-7 text-fg-muted">
          {t('ByteForce est une équipe entrepreneuriale engagée dans la conception et le développement de solutions numériques innovantes. Elle transforme des besoins concrets en produits accessibles, utiles et adaptés aux réalités de leurs utilisateurs, avec l’ambition de contribuer à l’innovation numérique en Haïti.')}
        </p>
        <p className="mt-4 leading-7 text-fg-muted">
          {t('JuriPredict AI illustre cette vision : mettre la technologie au service de l’accès à l’information juridique et de la compréhension du droit haïtien.')}
        </p>
        <h3 className="mt-8 font-semibold text-fg">{t('Suivre ByteForce')}</h3>
        <SocialLinks className="mt-3" />
      </Section>

      <div className="flex flex-col gap-3 border-t border-line pt-10 sm:flex-row sm:pt-14">
        <Link to="/assistant" className="btn btn-primary">{t('Poser une question')}</Link>
        <Link to="/ressources" className="btn btn-secondary">{t('Consulter les ressources')}</Link>
      </div>
    </article>
  )
}
