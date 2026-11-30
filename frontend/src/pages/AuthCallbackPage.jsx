import { LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { safeNext } from '../lib/navigation.js'
import { useT } from '../lib/i18n.js'
import { completeSignIn } from '../services/auth.js'

/** Return point of Google sign-in and email confirmation links. */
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
      .then(() => !cancelled && navigate(next, { replace: true }))
      .catch((signInError) => !cancelled && setError(signInError.message))
    return () => {
      cancelled = true
    }
  }, [navigate, next, providerError])

  const message = providerError ? t('La connexion a été annulée ou refusée.') : t(error)

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 px-5 text-center text-slate-800">
      {message ? (
        <div className="max-w-sm space-y-4">
          <h1 className="text-xl font-semibold text-navy">{t('Connexion interrompue')}</h1>
          <p role="alert" className="text-sm leading-6 text-slate-600">{message}</p>
          <Link to="/connexion" className="inline-flex rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            {t('Revenir à la connexion')}
          </Link>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
          <LoaderCircle size={18} aria-hidden="true" className="animate-spin text-brand" />
          {t('Finalisation de la connexion…')}
        </p>
      )}
    </main>
  )
}
