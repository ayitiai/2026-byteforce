import { LoaderCircle, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import { useT } from '../lib/i18n.js'
import { enrollTotp, getMfaStatus, isAuthConfigured, verifyTotp } from '../services/auth.js'
import { requiresMfa, useAdminAccess } from './core/access.js'

function Screen({ icon: Icon = ShieldAlert, title, description, children }) {
  const t = useT()
  return (
    <main className="grid min-h-dvh place-items-center px-5 text-center">
      <div className="max-w-sm">
        <Icon size={28} aria-hidden="true" className="mx-auto text-primary" />
        <h1 className="mt-3 text-xl font-semibold text-fg">{t(title)}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-fg-muted">{t(description)}</p>}
        {children}
        <Link to="/" className="mt-5 inline-block text-sm font-medium text-primary hover:underline">{t('Retour au site')}</Link>
      </div>
    </main>
  )
}

function Loading() {
  const t = useT()
  return (
    <main className="grid min-h-dvh place-items-center" role="status" aria-label={t('Chargement…')}>
      <LoaderCircle size={24} aria-hidden="true" className="animate-spin text-primary" />
    </main>
  )
}

/** Requires a verified second factor, enrolling one the first time. */
function MfaGate({ children }) {
  const t = useT()
  const [state, setState] = useState({ phase: 'loading' })
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    getMfaStatus()
      .then(async ({ verified, enrolled }) => {
        if (verified) return { phase: 'verified' }
        if (enrolled) return { phase: 'challenge' }
        return { phase: 'enroll', ...(await enrollTotp()) }
      })
      .then((next) => !cancelled && setState(next))
      .catch((failure) => !cancelled && setState({ phase: 'error', message: failure.message }))
    return () => {
      cancelled = true
    }
  }, [])

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await verifyTotp({ factorId: state.factorId, code: code.trim() })
      setState({ phase: 'verified' })
    } catch (failure) {
      setError(failure.message)
    }
  }

  if (state.phase === 'loading') return <Loading />
  if (state.phase === 'verified') return children
  if (state.phase === 'error') return <Screen title="Double authentification indisponible" description={state.message} />

  return (
    <Screen
      icon={ShieldCheck}
      title="Double authentification requise"
      description={state.phase === 'enroll' ? 'Scannez ce code avec votre application d’authentification, puis saisissez le code affiché.' : 'Saisissez le code de votre application d’authentification.'}
    >
      {state.qrCode && <img src={state.qrCode} alt={t('Code QR de double authentification')} className="mx-auto mt-4 size-44 rounded-xl bg-white p-2" />}
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label htmlFor="mfa-code" className="sr-only">{t('Code à six chiffres')}</label>
        <input
          id="mfa-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          className="h-11 w-full rounded-xl border border-line-strong bg-surface px-3 text-center text-lg tracking-widest text-fg outline-none focus:border-primary"
        />
        {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
        <Button type="submit" variant="primary" className="w-full" disabled={code.trim().length !== 6}>{t('Vérifier')}</Button>
      </form>
    </Screen>
  )
}

/**
 * Keeps unauthorized people away from the interface. This is a convenience only:
 * the API must verify the token and the permission of every request.
 */
export default function AdminGuard({ children }) {
  const { demo, ready, user, role } = useAdminAccess()

  if (!demo && !isAuthConfigured()) {
    return <Screen title="Control Center indisponible" description="L’authentification n’est pas configurée sur ce site." />
  }
  if (!ready) return <Loading />
  if (!demo && !user) return <Navigate to="/connexion?next=/admin" replace />
  if (!role) {
    return <Screen title="Accès refusé" description="Votre compte n’a pas de rôle d’administration. Contactez un administrateur." />
  }
  return requiresMfa() ? <MfaGate>{children}</MfaGate> : children
}
