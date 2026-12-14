import { LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { safeNext } from '../lib/navigation.js'
import { translateNow, useT } from '../lib/i18n.js'
import { toast } from '../stores/toast.store.js'
import { completeSignIn, NEW_PASSWORD_PATH } from '../services/auth.js'

/** Return point of Google sign-in, email confirmation and password reset links. */
export default function AuthCallbackPage() {
  const t = useT()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [error, setError] = useState('')
  const next = safeNext(searchParams.get('next'))
  const providerError = searchParams.get('error_description')

  useEffect(() => {
    if (providerError) return undefined
    let cancelled = false
    completeSignIn()
      .then(() => {
        if (cancelled) return
        if (next !== NEW_PASSWORD_PATH) toast({ title: translateNow('Connexion réussie.'), tone: 'success' })
        navigate(next, { replace: true })
      })
      .catch((signInError) => !cancelled && setError(signInError.message))
    return () => {
      cancelled = true
    }
  }, [navigate, next, providerError])

  const expiredLink = searchParams.get('error_code') === 'otp_expired'
  const passwordReset = next === NEW_PASSWORD_PATH
  const message = expiredLink
    ? t('Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.')
    : providerError
      ? t('La connexion a été annulée ou refusée.')
      : error && passwordReset
        ? t('Ce lien n’a pas pu être ouvert. Demandez-en un nouveau et ouvrez-le dans le même navigateur.')
        : t(error)

  return (
    <main className="grid min-h-dvh place-items-center bg-surface-2 px-5 text-center text-fg">
      {message ? (
        <div className="max-w-sm space-y-4">
          <h1 className="text-xl font-semibold text-fg">{t('Connexion interrompue')}</h1>
          <p role="alert" className="text-sm leading-6 text-fg-muted">{message}</p>
          <Link to={passwordReset ? '/mot-de-passe-oublie' : '/connexion'} className="inline-flex rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover">
            {t(passwordReset ? 'Demander un nouveau lien' : 'Revenir à la connexion')}
          </Link>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
          <LoaderCircle size={18} aria-hidden="true" className="animate-spin text-link" />
          {t('Finalisation de la connexion…')}
        </p>
      )}
    </main>
  )
}
