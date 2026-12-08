import { ArrowLeft, Building2, GraduationCap, Scale, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../lib/i18n.js'
import LoginForm from '../components/auth/LoginForm.jsx'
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

export default function AuthPage({ mode = 'login' }) {
  const t = useT()
  useDocumentTitle(mode === 'register' ? t('Créer un compte') : t('Connexion'))
  const isRegister = mode === 'register'

  return (
    <main className="flex min-h-dvh bg-mist text-slate-800">
      <section className="relative hidden w-[42%] flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:flex xl:p-14">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(18,199,176,0.18),_transparent_35%),radial-gradient(circle_at_bottom_right,_rgba(36,87,230,0.22),_transparent_30%)]" aria-hidden="true" />
        <Link to="/" className="relative flex w-fit items-center gap-3 rounded-lg">
          <LogoMark className="size-11" />
          <img src="/logo-text.svg" alt="JuriPredict AI" className="h-6 w-auto brightness-0 invert" />
        </Link>

        <div className="relative max-w-lg">
          <span className="mb-6 grid size-12 place-items-center rounded-2xl bg-white/10 text-info ring-1 ring-inset ring-white/10">
            <ShieldCheck size={25} aria-hidden="true" />
          </span>
          {/* A slogan, not the page title: the form title below is the h1 at every width. */}
          <p className="font-heading text-4xl font-extrabold leading-tight tracking-tight text-white xl:text-5xl">
            {t('Le droit haïtien, plus simple à explorer.')}
          </p>
          <p className="mt-5 max-w-md text-base leading-8 text-slate-300">
            {t('Retrouvez vos conversations et recevez des réponses adaptées à votre profil, en français ou en kreyòl.')}
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-3 text-sm text-slate-200">
            {audiences.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur">
                <Icon size={17} aria-hidden="true" className="shrink-0 text-info" />
                {t(label)}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs leading-5 text-slate-400">
          {t('Un outil d’information juridique — pas un avis juridique professionnel.')}
        </p>
      </section>

      <section className="flex min-h-dvh flex-1 flex-col items-center px-4 py-6 sm:px-8 sm:py-10 lg:justify-center">
        <div className="w-full max-w-lg rounded-2xl border border-edge bg-white p-5 shadow-[0_20px_50px_rgba(11,25,48,0.08)] sm:rounded-[2rem] sm:p-8">
          <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-navy">
            <ArrowLeft size={17} aria-hidden="true" />
            {t('Retour à l’accueil')}
          </Link>

          <div className="mb-8 lg:hidden">
            <img src="/logo-text.svg" alt="JuriPredict AI" className="h-8 w-auto" />
          </div>

          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-brand">{t(isRegister ? 'Créer un compte' : 'Bon retour')}</p>
          <h1 className="mt-2 text-balance font-heading text-3xl font-extrabold tracking-tight text-navy">
            {t(isRegister ? 'Rejoignez JuriPredict' : 'Connectez-vous')}
          </h1>
          <p className="mt-2 text-sm leading-7 text-slate-500">
            {isRegister
              ? t('Quelques questions pour adapter JuriPredict à votre profil, puis vos identifiants.')
              : t('Accédez à votre espace de recherche juridique.')}
          </p>

          {!isAuthConfigured() && (
            <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
              {t('Les comptes ne sont pas encore activés sur ce site : vous pouvez parcourir le formulaire, mais aucune information ne sera envoyée ni enregistrée.')}
            </p>
          )}

          {isRegister ? <RegisterForm /> : <LoginForm />}

          <p className="mt-7 text-center text-sm text-slate-500">
            {t(isRegister ? 'Vous avez déjà un compte ?' : 'Pas encore de compte ?')}{' '}
            <Link to={isRegister ? '/connexion' : '/inscription'} className="font-semibold text-brand hover:text-brand-hover">
              {t(isRegister ? 'Se connecter' : 'Créer un compte')}
            </Link>
          </p>

          <p className="mt-8 text-center text-xs leading-5 text-slate-400">
            {t('Évitez de saisir des informations personnelles ou sensibles dans vos questions juridiques.')}
          </p>
        </div>
      </section>
    </main>
  )
}
