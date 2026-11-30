import { LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { safeNext } from '../../lib/navigation.js'
import { signInWithGithub, signInWithGoogle, signInWithPassword } from '../../services/auth.js'
import { Divider, Field, GitHubButton, GoogleButton, Notice, PasswordField, SubmitButton } from './fields.jsx'

export default function LoginForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const next = safeNext(searchParams.get('next'))
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')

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
      navigate(next, { replace: true })
    })
  }

  return (
    <div className="mt-8">
      <GoogleButton
        label="Continuer avec Google"
        loading={pending === 'google'}
        onClick={() => run('google', () => signInWithGoogle({ next }))}
      />
      <GitHubButton
        label="Continuer avec GitHub"
        loading={pending === 'github'}
        onClick={() => run('github', () => signInWithGithub({ next }))}
      />
      <Divider>ou avec votre courriel</Divider>
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field id="email" label="Adresse courriel" type="email" autoComplete="email" required placeholder="vous@exemple.com" />
        <PasswordField id="password" label="Mot de passe" autoComplete="current-password" required placeholder="Votre mot de passe" />
        <SubmitButton loading={pending === 'password'} icon={LockKeyhole}>Se connecter</SubmitButton>
        {error && <Notice tone={/pas encore activée/.test(error) ? 'warning' : 'error'}>{error}</Notice>}
      </form>
    </div>
  )
}
