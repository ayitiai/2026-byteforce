import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import LoginForm from '../components/auth/LoginForm.jsx'
import ForgotPasswordForm from '../components/auth/ForgotPasswordForm.jsx'
import NewPasswordForm from '../components/auth/NewPasswordForm.jsx'
import RegisterForm from '../components/auth/RegisterForm.jsx'
import LogoMark from '../components/layout/LogoMark.jsx'
import { isAuthConfigured } from '../services/auth.js'
import { useSession } from '../stores/session.store.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

// `tab`: document title; `other`: link to the other way in.
const MODES = {
  login: {
    tab: 'Connexion', title: 'Connectez-vous', text: 'Accédez à votre espace de recherche juridique.', Form: LoginForm,
    other: { question: 'Pas encore de compte ?', to: '/inscription', label: 'Créer un compte' },
  },
  register: {
    tab: 'Créer un compte', title: 'Rejoignez JuriPredict', text: 'Vos identifiants, puis quelques questions pour adapter JuriPredict à votre profil.', Form: RegisterForm,
    other: { question: 'Vous avez déjà un compte ?', to: '/connexion', label: 'Se connecter' },
  },
  forgot: {
    tab: 'Mot de passe oublié', title: 'Mot de passe oublié', text: 'Indiquez votre adresse : nous vous enverrons un lien pour choisir un nouveau mot de passe.', Form: ForgotPasswordForm,
    other: { question: 'Vous vous en souvenez ?', to: '/connexion', label: 'Se connecter' },
  },
  'new-password': {
    tab: 'Nouveau mot de passe', title: 'Nouveau mot de passe', text: 'Choisissez un mot de passe que vous n’utilisez pas ailleurs.', Form: NewPasswordForm,
  },
}

export default function AuthPage({ mode = 'login' }) {
  const t = useT()
  const { tab, title, text, Form, other } = MODES[mode]
  useDocumentTitle(t(tab))
  // Only a session Supabase has confirmed; the form stays, to change account.
  const signedIn = useSession((state) => state.ready && Boolean(state.user)) && ['login', 'register'].includes(mode)

  return (
    <main className="flex min-h-dvh flex-col bg-canvas text-fg">
      <header className="pt-safe mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-h-16 items-center gap-2.5 rounded-lg">
          <LogoMark className="size-8" />
          <img src="/logo-text.svg" alt="JuriPredict AI" className="jp-wordmark h-5 w-auto" />
        </Link>
        <Link to="/" className="tap gap-2 rounded text-sm text-fg-muted transition-colors hover:text-fg">
          <ArrowLeft size={16} aria-hidden="true" /> {t('Retour à l’accueil')}
        </Link>
      </header>

      <section className="pb-safe flex flex-1 justify-center px-4 py-10 sm:px-8 sm:py-16">
        <div className="w-full max-w-md">
          <h1 className="ed-title text-center text-fg">{t(title)}</h1>
          <p className="mt-4 text-center leading-7 text-fg-muted">
            {t(text)}
          </p>

          {!isAuthConfigured() && (
            <p className="mt-6 rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm leading-6 text-fg">
              {t('Les comptes ne sont pas encore activés sur ce site : vous pouvez parcourir le formulaire, mais aucune information ne sera envoyée ni enregistrée.')}
            </p>
          )}

          {signedIn && (
            <div className="mt-6 rounded-xl border border-line bg-surface-2 p-3 text-sm leading-6 text-fg">
              <p>{t('Une session est déjà ouverte.')}</p>
              <Link to="/assistant" className="tap gap-1.5 font-semibold text-link hover:underline">
                {t('Ouvrir l’assistant')} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}

          <Form />

          {other && (
            <p className="mt-7 text-center text-sm text-fg-muted">
              {t(other.question)}{' '}
              <Link to={other.to} className="font-semibold text-link hover:text-link">{t(other.label)}</Link>
            </p>
          )}

          <p className="mt-8 border-t border-line pt-6 text-center text-xs leading-5 text-fg-muted">
            {t('Un outil d’information juridique — pas un avis juridique professionnel.')}{' '}
            {t('Évitez de saisir des informations personnelles ou sensibles dans vos questions juridiques.')}
          </p>
        </div>
      </section>
    </main>
  )
}
