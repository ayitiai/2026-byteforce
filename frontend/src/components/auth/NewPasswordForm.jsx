import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useT } from '../../lib/i18n.js'
import { isPasswordRecovery, updatePassword } from '../../services/auth.js'
import { toast } from '../../stores/toast.store.js'
import { Field, Notice, PasswordField, SubmitButton } from './fields.jsx'

/**
 * Only opens after a reset link: an ordinary session must not be enough to
 * change the password without knowing the current one.
 */
export default function NewPasswordForm() {
  const t = useT()
  const navigate = useNavigate()
  const [allowed] = useState(isPasswordRecovery)
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [needsCode, setNeedsCode] = useState(false)

  if (!allowed) {
    return (
      <div className="mt-8 space-y-4">
        <Notice>Ouvrez le lien reçu par courriel pour choisir un nouveau mot de passe. Un lien ne sert qu’une fois.</Notice>
        <Link to="/mot-de-passe-oublie" className="inline-flex text-sm font-semibold text-link hover:underline">{t('Demander un nouveau lien')}</Link>
      </div>
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password'))
    const nextErrors = {}
    if (password.length < 8) nextErrors.password = 'Le mot de passe doit contenir au moins 8 caractères.'
    else if (password !== form.get('confirmPassword')) nextErrors.confirmPassword = 'Les deux mots de passe ne correspondent pas.'
    setErrors(nextErrors)
    setError('')
    if (Object.keys(nextErrors).length) {
      document.getElementById(Object.keys(nextErrors)[0])?.focus()
      return
    }
    setPending(true)
    try {
      await updatePassword({ password, code: String(form.get('code') ?? '').trim() })
      toast({ tone: 'success', title: t('Mot de passe modifié') })
      navigate('/assistant', { replace: true })
    } catch (updateError) {
      if (updateError.code === 'mfa_required') setNeedsCode(true)
      setError(updateError.message)
      setPending(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-8 space-y-5">
      <PasswordField id="password" label="Nouveau mot de passe" autoComplete="new-password" placeholder="8 caractères minimum" error={errors.password} />
      <PasswordField id="confirmPassword" label="Confirmer le mot de passe" autoComplete="new-password" placeholder="Répétez votre mot de passe" error={errors.confirmPassword} />
      {needsCode && <Field id="code" label="Code de double authentification" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />}
      <SubmitButton loading={pending} icon={KeyRound}>Enregistrer le mot de passe</SubmitButton>
      {error && <Notice tone="error">{error}</Notice>}
    </form>
  )
}
