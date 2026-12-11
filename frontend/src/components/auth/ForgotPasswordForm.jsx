import { MailCheck, Send } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { usePwa } from '../../lib/pwa.js'
import { requestPasswordReset } from '../../services/auth.js'
import { Field, Notice, SubmitButton } from './fields.jsx'

/** Asks for a reset link. The confirmation never says whether the account exists. */
export default function ForgotPasswordForm() {
  const t = useT()
  // An installed iPhone app and Safari do not share their data, and the link opens in Safari.
  const installedOnIos = usePwa((state) => state.standalone && state.guide?.startsWith('ios'))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const email = new FormData(event.currentTarget).get('email')
    setPending(true)
    setError('')
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setPending(false)
    }
  }

  if (sent) {
    return (
      <div role="status" className="mt-8 space-y-4">
        <MailCheck size={28} aria-hidden="true" className="text-link" />
        <p className="text-sm leading-6 text-fg-muted">
          {t('Si un compte existe avec cette adresse, un lien vient de lui être envoyé. Ouvrez-le sur cet appareil, dans ce navigateur.')}
        </p>
        <p className="text-sm leading-6 text-fg-muted">
          {t('Rien reçu ? Vérifiez vos courriels indésirables. Si vous utilisez Google ou GitHub, connectez-vous avec ce service.')}
        </p>
        <Link to="/connexion" className="inline-flex text-sm font-semibold text-link hover:underline">{t('Revenir à la connexion')}</Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 space-y-5">
      {installedOnIos && (
        <Notice tone="warning">{t('Sur iPhone, faites cette demande dans Safari : le lien reçu s’y ouvrira et pourrait ne pas fonctionner pour l’application installée.')}</Notice>
      )}
      <Field id="email" label="Adresse courriel" type="email" autoComplete="email" required placeholder="vous@exemple.com" />
      <SubmitButton loading={pending} icon={Send}>Envoyer le lien</SubmitButton>
      {error && <Notice tone={/pas encore activée/.test(error) ? 'warning' : 'error'}>{error}</Notice>}
    </form>
  )
}
