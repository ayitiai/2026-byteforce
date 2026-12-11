import { ArrowLeft, Building2, GraduationCap, Scale, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import LoginForm from '../components/auth/LoginForm.jsx'
import ForgotPasswordForm from '../components/auth/ForgotPasswordForm.jsx'
import NewPasswordForm from '../components/auth/NewPasswordForm.jsx'
import RegisterForm from '../components/auth/RegisterForm.jsx'
import LogoMark from '../components/layout/LogoMark.jsx'
import { isAuthConfigured } from '../services/auth.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

const audiences = [
  { icon: Users, label: 'Citoyen·nes' },
  { icon: GraduationCap, label: 'Étudiant·es en droit' },
  { icon: Scale, label: 'Professionnel·les du droit' },
  { icon: Building2, label: 'ONG et organismes publics' },
]

// `tab`: document title; `other`: link to the other way in.
const MODES = {
  login: {
    tab: 'Connexion', eyebrow: 'Bon retour', title: 'Connectez-vous', text: 'Accédez à votre espace de recherche juridique.', Form: LoginForm,
    other: { question: 'Pas encore de compte ?', to: '/inscription', label: 'Créer un compte' },
  },
  register: {
    tab: 'Créer un compte', eyebrow: 'Créer un compte', title: 'Rejoignez JuriPredict', text: 'Vos identifiants, puis quelques questions pour adapter JuriPredict à votre profil.', Form: RegisterForm,
    other: { question: 'Vous avez déjà un compte ?', to: '/connexion', label: 'Se connecter' },
  },
  forgot: {
    tab: 'Mot de passe oublié', eyebrow: 'Votre compte', title: 'Mot de passe oublié', text: 'Indiquez votre adresse : nous vous enverrons un lien pour choisir un nouveau mot de passe.', Form: ForgotPasswordForm,
    other: { question: 'Vous vous en souvenez ?', to: '/connexion', label: 'Se connecter' },
  },
  'new-password': {
    tab: 'Nouveau mot de passe', eyebrow: 'Votre compte', title: 'Nouveau mot de passe', text: 'Choisissez un mot de passe que vous n’utilisez pas ailleurs.', Form: NewPasswordForm,
  },
}

export default function AuthPage({ mode = 'login' }) {
  const t = useT()
  const { tab, eyebrow, title, text, Form, other } = MODES[mode]
  useDocumentTitle(t(tab))

  return (
    <main className="flex min-h-dvh bg-canvas text-fg">
      <section data-theme="dark" className="hidden w-[42%] flex-col justify-between bg-canvas p-10 text-fg lg:flex xl:p-14">
        <Link to="/" className="flex w-fit items-center gap-3 rounded-lg">
          <LogoMark className="size-11" />
          <img src="/logo-text.svg" alt="JuriPredict AI" className="h-6 w-auto brightness-0 invert" />
        </Link>

        <div className="max-w-lg">
          <span className="mb-6 grid size-12 place-items-center rounded-2xl bg-surface-2 text-link ring-1 ring-inset ring-line">
            <ShieldCheck size={25} aria-hidden="true" />
          </span>
          {/* A slogan, not the page title: the form title below is the h1 at every width. */}
          <p className="font-heading text-4xl font-bold leading-tight tracking-tight text-fg xl:text-5xl">
            {t('Le droit haïtien, plus simple à explorer.')}
          </p>
          <p className="mt-5 max-w-md text-base leading-8 text-fg-muted">
            {t('Posez vos questions en français ou en kreyòl et consultez les articles de loi cités dans les réponses.')}
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-3 text-sm text-fg">
            {audiences.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                <Icon size={17} aria-hidden="true" className="shrink-0 text-link" />
                {t(label)}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs leading-5 text-fg-muted">
          {t('Un outil d’information juridique — pas un avis juridique professionnel.')}
        </p>
      </section>

      <section className="flex min-h-dvh flex-1 flex-col items-center px-4 py-6 sm:px-8 sm:py-10 lg:justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-5 sm:rounded-2xl sm:p-8">
          <Link to="/" className="tap mb-6 gap-2 text-sm font-medium text-fg-muted transition hover:text-fg">
            <ArrowLeft size={17} aria-hidden="true" />
            {t('Retour à l’accueil')}
          </Link>

          <div className="mb-8 lg:hidden">
            <img src="/logo-text.svg" alt="JuriPredict AI" className="jp-wordmark h-8 w-auto" />
          </div>

          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-link">{t(eyebrow)}</p>
          <h1 className="mt-2 text-balance font-heading text-3xl font-bold tracking-tight text-fg">
            {t(title)}
          </h1>
          <p className="mt-2 text-sm leading-7 text-fg-muted">
            {t(text)}
          </p>

          {!isAuthConfigured() && (
            <p className="mt-6 rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm leading-6 text-fg">
              {t('Les comptes ne sont pas encore activés sur ce site : vous pouvez parcourir le formulaire, mais aucune information ne sera envoyée ni enregistrée.')}
            </p>
          )}

          <Form />

          {other && (
            <p className="mt-7 text-center text-sm text-fg-muted">
              {t(other.question)}{' '}
              <Link to={other.to} className="font-semibold text-link hover:text-link">{t(other.label)}</Link>
            </p>
          )}

          <p className="mt-8 text-center text-xs leading-5 text-fg-muted">
            {t('Évitez de saisir des informations personnelles ou sensibles dans vos questions juridiques.')}
          </p>
        </div>
      </section>
    </main>
  )
}
