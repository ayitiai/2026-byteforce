import { LogIn, UserPlus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'

/** Shown instead of the composer to guests: the assistant needs an account. */
export default function SignInPrompt({ next = '/assistant', questionKept = false }) {
  const t = useT()
  const query = `?next=${encodeURIComponent(next)}`
  return (
    <section
      aria-labelledby="sign-in-prompt-title"
      className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm sm:p-6"
    >
      <span className="mx-auto grid size-10 place-items-center rounded-2xl bg-primary/10 text-primary">
        <LogIn size={18} aria-hidden="true" />
      </span>
      <h2 id="sign-in-prompt-title" className="mt-3 text-base font-semibold text-fg">
        {t('Connectez-vous pour poser une question')}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-fg-muted">
        {questionKept
          ? t('Votre question est conservée : elle sera dans la zone de saisie après la connexion.')
          : t('L’assistant est réservé aux comptes JuriPredict. La base juridique et les ressources restent accessibles sans compte.')}
      </p>
      <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
        <Link
          to={`/connexion${query}`}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-primary-hover"
        >
          <LogIn size={15} aria-hidden="true" /> {t('Se connecter')}
        </Link>
        <Link
          // Sign-up ends with an email confirmation, so it does not take `next`.
          to="/inscription"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line-strong px-4 text-sm font-semibold text-fg hover:bg-hover"
        >
          <UserPlus size={15} aria-hidden="true" /> {t('Créer un compte')}
        </Link>
      </div>
    </section>
  )
}
