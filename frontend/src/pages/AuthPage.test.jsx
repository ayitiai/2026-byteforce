import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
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

describe('AuthPage — account creation', () => {
  it('asks NGOs for organisation details and a professional email before the credentials step', async () => {
    const user = renderPage('register')
    await user.click(screen.getByRole('radio', { name: /ONG/ }))
    await user.type(screen.getByLabelText('Nom complet'), 'Marie Joseph')
    await user.type(screen.getByLabelText('Nom de l’ONG'), 'ONG Exemple')
    await user.type(screen.getByLabelText('Votre fonction'), 'Coordinatrice')
    await user.type(screen.getByLabelText('Courriel professionnel'), 'marie@gmail.com')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    expect(screen.getByLabelText('Courriel professionnel')).toHaveAccessibleDescription(/messageries gratuites/)
    expect(screen.getByText('Étape 1 sur 2')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Courriel professionnel'))
    await user.type(screen.getByLabelText('Courriel professionnel'), 'marie@ong-exemple.org')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    expect(screen.getByText('Étape 2 sur 2')).toBeInTheDocument()
    expect(screen.getByText('Marie Joseph').parentElement).toHaveTextContent('Marie Joseph · ONG')
    expect(screen.getByRole('button', { name: 'S’inscrire avec Google' })).toBeInTheDocument()
    expect(screen.getByLabelText('Adresse courriel du compte')).toHaveValue('marie@ong-exemple.org')
  })

  it('opens the legal notice in a new tab without giving it access to the page', async () => {
    const user = renderPage('register')
    await user.click(screen.getByRole('radio', { name: /Étudiant·e en droit/ }))
    await user.type(screen.getByLabelText('Nom complet'), 'Jean Pierre')
    await user.type(screen.getByLabelText('Université ou faculté'), 'FDSE')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    const link = screen.getByRole('link', { name: 'avertissement juridique' })
    expect(link).toHaveAttribute('href', '/avertissement-juridique')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('shows student questions and validates the credentials step', async () => {
    const user = renderPage('register')
    await user.click(screen.getByRole('radio', { name: /Étudiant·e en droit/ }))
    expect(screen.getByLabelText('Université ou faculté')).toBeInTheDocument()
    expect(screen.queryByLabelText('Courriel professionnel')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Nom complet'), 'Jean Pierre')
    await user.type(screen.getByLabelText('Université ou faculté'), 'FDSE')
    await user.click(screen.getByRole('button', { name: 'Continuer' }))

    await user.type(screen.getByLabelText('Adresse courriel du compte'), 'jean@exemple.org')
    await user.type(screen.getByLabelText('Mot de passe'), 'motdepasse1')
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'autre-chose')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(screen.getByText('Les deux mots de passe ne correspondent pas.')).toBeInTheDocument()
    expect(screen.getByText(/Veuillez confirmer avoir pris connaissance/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Modifier/ }))
    expect(screen.getByLabelText('Université ou faculté')).toHaveValue('FDSE')
  })
})
