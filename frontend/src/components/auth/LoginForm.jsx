import { LockKeyhole } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { usePageRestored } from '../../hooks/usePageRestored.js'
import { useT } from '../../lib/i18n.js'
import { safeNext } from '../../lib/navigation.js'
import { signInWithGithub, signInWithGoogle, signInWithPassword } from '../../services/auth.js'
import { toast } from '../../stores/toast.store.js'
import { Divider, Field, GitHubButton, GoogleButton, Notice, PasswordField, SubmitButton } from './fields.jsx'

export default function LoginForm() {
  const t = useT()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNext(searchParams.get('next'))
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  usePageRestored(useCallback(() => setPending(''), []))

  async function run(kind, action) {
    setPending(kind)
    setError('')
    try {
      await action()
    } catch (actionError) {
      setError(actionError.message)
      setPending('')
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    run('password', async () => {
      await signInWithPassword({ email: form.get('email'), password: form.get('password') })
      toast({ title: t('Connexion réussie.'), tone: 'success' })
      navigate(next, { replace: true })
    })
  }

  return (
    <div className="mt-8">
      <GoogleButton
        label="Continuer avec Google"
        loading={pending === 'google'}
        disabled={Boolean(pending)}
        onClick={() => run('google', () => signInWithGoogle({ next }))}
      />
      <GitHubButton
        label="Continuer avec GitHub"
        loading={pending === 'github'}
        disabled={Boolean(pending)}
        onClick={() => run('github', () => signInWithGithub({ next }))}
      />
      <Divider>ou avec votre courriel</Divider>
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field id="email" label="Adresse courriel" type="email" autoComplete="email" required placeholder="vous@exemple.com" />
        <PasswordField id="password" label="Mot de passe" autoComplete="current-password" required placeholder="Votre mot de passe" />
        <p className="-mt-2 text-right text-sm">
          <Link to="/mot-de-passe-oublie" className="inline-flex min-h-6 items-center font-semibold text-link hover:underline">{t('Mot de passe oublié ?')}</Link>
        </p>
        <SubmitButton loading={pending === 'password'} disabled={Boolean(pending)} icon={LockKeyhole}>Se connecter</SubmitButton>
        {error && <Notice tone={/pas encore activée/.test(error) ? 'warning' : 'error'}>{error}</Notice>}
      </form>
    </div>
  )
}
