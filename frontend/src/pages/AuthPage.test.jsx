import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { useSession } from '../stores/session.store.js'
import AuthPage from './AuthPage.jsx'

// These tests describe the "accounts not active yet" state: they must not depend
// on a developer's local .env, which may configure Supabase.
vi.mock('../services/config.js', async (importOriginal) => ({
  ...(await importOriginal()),
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
}))

function renderPage(mode) {
  const user = userEvent.setup()
  render(
    <MemoryRouter>
      <AuthPage mode={mode} />
    </MemoryRouter>,
  )
  return user
}

describe('AuthPage — sign-in', () => {
  it('has one h1, the visible form title, at every width, and names the tab', () => {
    renderPage('login')
    // The desktop-only panel is hidden below 1024 px, so its slogan must not be the h1.
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 1, name: 'Connectez-vous' })).toBeInTheDocument()
    expect(document.title).toBe('Connexion · JuriPredict')
  })

  it('offers Google sign-in and says honestly that accounts are not active yet', async () => {
    const user = renderPage('login')
    expect(screen.getByText(/Les comptes ne sont pas encore activés/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuer avec Google' }))
    expect(await screen.findByText(/aucune information n’a été envoyée/)).toBeInTheDocument()
  })

  it('offers GitHub sign-in with its brand mark', async () => {
    const user = renderPage('login')
    const button = screen.getByRole('button', { name: 'Continuer avec GitHub' })
    expect(button.querySelector('svg')).toBeInTheDocument()
    await user.click(button)
    expect(await screen.findByText(/aucune information n’a été envoyée/)).toBeInTheDocument()
  })
})

describe('AuthPage — already signed in', () => {
  it('shows the way to the assistant and keeps the form', () => {
    useSession.setState({ user: { id: 'u1' }, ready: true })
    renderPage('login')
    expect(screen.getByText('Une session est déjà ouverte.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ouvrir l’assistant' })).toHaveAttribute('href', '/assistant')
    expect(screen.getByLabelText('Adresse courriel')).toBeInTheDocument()
    useSession.setState({ user: null, ready: false })
  })

  it('does not trust a session that is not confirmed yet', () => {
    useSession.setState({ user: { id: 'u1' }, ready: false })
    renderPage('login')
    expect(screen.queryByText('Une session est déjà ouverte.')).not.toBeInTheDocument()
    useSession.setState({ user: null, ready: false })
  })
})

describe('AuthPage — password reset', () => {
  it('is reachable from sign-in', () => {
    renderPage('login')
    expect(screen.getByRole('link', { name: 'Mot de passe oublié ?' })).toHaveAttribute('href', '/mot-de-passe-oublie')
  })

  it('does not pretend to send a link while accounts are not active', async () => {
    const user = renderPage('forgot')
    expect(document.title).toBe('Mot de passe oublié · JuriPredict')
    await user.type(screen.getByLabelText('Adresse courriel'), 'marie@example.org')
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }))
    expect(await screen.findByText(/aucune information n’a été envoyée/)).toBeInTheDocument()
    expect(screen.queryByText(/un lien vient de lui être envoyé/)).not.toBeInTheDocument()
  })

  it('offers no new password form without a reset link', () => {
    sessionStorage.clear()
    renderPage('new-password')
    expect(screen.queryByLabelText('Nouveau mot de passe')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Demander un nouveau lien' })).toHaveAttribute('href', '/mot-de-passe-oublie')
  })

  it('checks both passwords before sending', async () => {
    sessionStorage.setItem('juripredict.passwordRecovery', '1')
    const user = renderPage('new-password')
    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'secret-un')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'secret-deux')
    await user.click(screen.getByRole('button', { name: 'Enregistrer le mot de passe' }))
    expect(screen.getByLabelText('Confirmer le mot de passe')).toHaveAccessibleDescription('Les deux mots de passe ne correspondent pas.')
    sessionStorage.clear()
  })
})

describe('AuthPage — account creation', () => {
  async function fillCredentials(user, email = 'jean@exemple.org') {
    await user.type(screen.getByLabelText('Adresse courriel du compte'), email)
    await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'motdepasse1')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))
  }

  it('asks for the credentials first and checks them before the profile', async () => {
    const user = renderPage('register')
    expect(screen.getByText('Étape 1 sur 2')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Adresse courriel du compte'), 'jean')
    await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'autre-chose')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(screen.getByLabelText('Adresse courriel du compte')).toHaveAccessibleDescription('Indiquez une adresse courriel valide.')
    expect(screen.getByText('Les deux mots de passe ne correspondent pas.')).toBeInTheDocument()
    expect(screen.getByText('Étape 1 sur 2')).toBeInTheDocument()
  })

  it('asks NGOs for organisation details and a professional email', async () => {
    const user = renderPage('register')
    await fillCredentials(user)
    expect(screen.getByText('Étape 2 sur 2')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /ONG/ }))
    await user.type(screen.getByLabelText('Nom complet'), 'Marie Joseph')
    await user.type(screen.getByLabelText('Nom de l’ONG'), 'ONG Exemple')
    await user.type(screen.getByLabelText('Votre fonction'), 'Coordinatrice')
    await user.type(screen.getByLabelText('Courriel professionnel'), 'marie@gmail.com')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(screen.getByLabelText('Courriel professionnel')).toHaveAccessibleDescription(/messageries gratuites/)

    await user.clear(screen.getByLabelText('Courriel professionnel'))
    await user.type(screen.getByLabelText('Courriel professionnel'), 'marie@ong-exemple.org')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(await screen.findByText(/aucune information n’a été envoyée/)).toBeInTheDocument()
  })

  it('opens the legal notice in a new tab without giving it access to the page', async () => {
    const user = renderPage('register')
    await fillCredentials(user)
    const link = screen.getByRole('link', { name: 'avertissement juridique' })
    expect(link).toHaveAttribute('href', '/avertissement-juridique')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('needs the notice to be accepted, and keeps every answer when going back', async () => {
    const user = renderPage('register')
    await fillCredentials(user)
    await user.click(screen.getByRole('radio', { name: /Étudiant·e en droit/ }))
    expect(screen.queryByLabelText('Courriel professionnel')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Nom complet'), 'Jean Pierre')
    await user.type(screen.getByLabelText('Université ou faculté'), 'FDSE')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(screen.getByText(/Veuillez confirmer avoir pris connaissance/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Modifier/ }))
    expect(screen.getByLabelText('Adresse courriel du compte')).toHaveValue('jean@exemple.org')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))
    expect(screen.getByLabelText('Université ou faculté')).toHaveValue('FDSE')
  })

  it('asks for the profile before leaving for Google', async () => {
    const user = renderPage('register')
    await user.click(screen.getByRole('button', { name: 'S’inscrire avec Google' }))
    expect(screen.getByText('Étape 2 sur 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continuer avec Google' }))
    expect(screen.getByText('Choisissez le profil qui vous correspond.')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Citoyen/ }))
    await user.type(screen.getByLabelText('Nom complet'), 'Jean Pierre')
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Continuer avec Google' }))
    expect(await screen.findByText(/aucune information n’a été envoyée/)).toBeInTheDocument()
  })
})
