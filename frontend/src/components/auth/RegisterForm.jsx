import { ArrowLeft, ArrowRight, Building2, Landmark, MailCheck, UserPlus } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ACCOUNT_TYPES,
  accountType,
  COUNTRIES,
  EMPTY_PROFILE,
  GOVERNMENT_KINDS,
  isEmail,
  PROFESSIONS,
  profilePayload,
  STUDY_YEARS,
  validateProfile,
} from '../../lib/registration.js'
import { signInWithGithub, signInWithGoogle, signUpWithPassword } from '../../services/auth.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { usePageRestored } from '../../hooks/usePageRestored.js'
import { useT } from '../../lib/i18n.js'
import { Divider, Field, GitHubButton, GoogleButton, Notice, PasswordField, SubmitButton } from './fields.jsx'

function AccountTypePicker({ value, error, onChange }) {
  const t = useT()
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium text-fg">{t('Vous êtes…')}</legend>
      <div role="radiogroup" aria-describedby={error ? 'account-type-error' : undefined} className="grid gap-2 sm:grid-cols-2">
        {ACCOUNT_TYPES.map(({ id, label, description }) => (
          <label
            key={id}
            className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-primary/20 ${
              value === id ? 'border-primary bg-primary-soft' : 'border-line hover:border-line-strong'
            }`}
          >
            <input
              type="radio"
              name="accountType"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />
            <span>
              <span className="block text-sm font-semibold text-fg">{t(label)}</span>
              <span className="block text-xs leading-5 text-fg-muted">{t(description)}</span>
            </span>
          </label>
        ))}
      </div>
      {error && <p id="account-type-error" className="mt-2 text-xs text-danger">{t(error)}</p>}
    </fieldset>
  )
}

function Options({ items, placeholder }) {
  const t = useT()
  return (
    <>
      <option value="">{t(placeholder)}</option>
      {items.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
    </>
  )
}

function ProfileStep({ profile, errors, pending, submitLabel, onChange, onConsentChange, onSubmit }) {
  const t = useT()
  const type = accountType(profile.accountType)
  const set = (key) => (event) => onChange({ [key]: event.target.value })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!pending) onSubmit(Boolean(new FormData(event.currentTarget).get('consent')))
      }}
      className="space-y-5"
    >
      <AccountTypePicker value={profile.accountType} error={errors.accountType} onChange={(accountType) => onChange({ accountType })} />

      {type && (
        <div className="space-y-5 border-t border-line pt-5">
          <Field id="fullName" label="Nom complet" autoComplete="name" value={profile.fullName} onChange={set('fullName')} error={errors.fullName} />

          {profile.accountType === 'student' && (
            <div className="grid gap-5 sm:grid-cols-[1fr_10rem]">
              <Field id="university" label="Université ou faculté" value={profile.university} onChange={set('university')} error={errors.university} placeholder="Ex. : Faculté de droit et des sciences économiques" />
              <Field id="studyYear" as="select" label="Année" optional value={profile.studyYear} onChange={set('studyYear')}>
                <Options items={STUDY_YEARS} placeholder="—" />
              </Field>
            </div>
          )}

          {profile.accountType === 'professional' && (
            <>
              <Field id="profession" as="select" label="Profession" value={profile.profession} onChange={set('profession')} error={errors.profession}>
                <Options items={PROFESSIONS} placeholder="Choisir…" />
              </Field>
              <Field id="barAssociation" label="Barreau, ordre ou employeur" optional value={profile.barAssociation} onChange={set('barAssociation')} placeholder="Ex. : Barreau de Port-au-Prince" />
            </>
          )}

          {type.organization && (
            <section aria-labelledby="organization-heading" className="space-y-5 rounded-2xl border border-line bg-surface-2 p-4">
              <h3 id="organization-heading" className="flex items-center gap-2 text-sm font-semibold text-fg">
                {profile.accountType === 'government' ? <Landmark size={16} aria-hidden="true" /> : <Building2 size={16} aria-hidden="true" />}
                {t('Votre organisme')}
              </h3>
              <Field id="organizationName" label={profile.accountType === 'government' ? 'Nom de l’institution' : 'Nom de l’ONG'} value={profile.organizationName} onChange={set('organizationName')} error={errors.organizationName} />
              {profile.accountType === 'government' && (
                <Field id="organizationKind" as="select" label="Type d’organisme" value={profile.organizationKind} onChange={set('organizationKind')} error={errors.organizationKind}>
                  <Options items={GOVERNMENT_KINDS} placeholder="Choisir…" />
                </Field>
              )}
              <Field id="organizationRole" label="Votre fonction" autoComplete="organization-title" value={profile.organizationRole} onChange={set('organizationRole')} error={errors.organizationRole} placeholder="Ex. : Chargé·e de programme" />
              <Field
                id="professionalEmail"
                label="Courriel professionnel"
                type="email"
                autoComplete="work email"
                value={profile.professionalEmail}
                onChange={set('professionalEmail')}
                error={errors.professionalEmail}
                hint="Adresse fournie par votre organisme (pas Gmail, Yahoo, Outlook…). Elle sert à vérifier votre rattachement."
                placeholder="prenom.nom@organisme.org"
              />
              <Field id="organizationWebsite" label="Site web officiel" optional type="url" inputMode="url" value={profile.organizationWebsite} onChange={set('organizationWebsite')} error={errors.organizationWebsite} placeholder="https://www.organisme.org" />
            </section>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="country" as="select" label={type.organization ? 'Pays de l’organisme' : 'Pays de résidence'} value={profile.country} onChange={set('country')}>
              {COUNTRIES.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </Field>
            <Field id="language" as="select" label="Langue préférée" value={profile.language} onChange={set('language')}>
              <option value="fr-FR">Français</option>
              <option value="ht-HT">Kreyòl ayisyen</option>
            </Field>
          </div>
        </div>
      )}

      <div>
        <label className="flex gap-2.5 text-sm leading-6 text-fg-muted">
          <input id="consent" type="checkbox" name="consent" className="mt-1 size-4 shrink-0 accent-primary" aria-invalid={errors.consent ? true : undefined} aria-describedby={errors.consent ? 'consent-error' : undefined} onChange={onConsentChange} />
          <span>
            {t('J’ai lu l’')}<Link to="/avertissement-juridique" target="_blank" rel="noopener noreferrer" className="font-semibold text-link hover:underline">{t('avertissement juridique')}</Link> :{' '}
            {t('JuriPredict informe mais ne remplace pas un avocat.')}
          </span>
        </label>
        {errors.consent && <p id="consent-error" className="mt-1.5 text-xs text-danger">{t(errors.consent)}</p>}
      </div>

      <SubmitButton loading={pending} icon={UserPlus}>{submitLabel}</SubmitButton>
    </form>
  )
}

/** First step: how to sign in. Nothing is sent before the profile step is done. */
function CredentialsStep({ credentials, onContinue }) {
  const [errors, setErrors] = useState({})

  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))
    const nextErrors = {}
    if (!isEmail(email)) nextErrors.email = 'Indiquez une adresse courriel valide.'
    if (password.length < 8) nextErrors.password = 'Le mot de passe doit contenir au moins 8 caractères.'
    else if (password !== form.get('confirmPassword')) nextErrors.confirmPassword = 'Les deux mots de passe ne correspondent pas.'
    setErrors(nextErrors)
    const first = Object.keys(nextErrors)[0]
    if (first) {
      event.currentTarget.elements[first]?.focus()
      return
    }
    onContinue({ method: 'password', email, password })
  }

  return (
    <div>
      <GoogleButton label="S’inscrire avec Google" onClick={() => onContinue({ method: 'google', email: '', password: '' })} />
      <GitHubButton label="S’inscrire avec GitHub" onClick={() => onContinue({ method: 'github', email: '', password: '' })} />
      <Divider>ou avec votre courriel</Divider>
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <Field id="email" label="Adresse courriel du compte" type="email" autoComplete="email" required defaultValue={credentials.email} placeholder="vous@exemple.com" error={errors.email} />
        <PasswordField id="password" label="Mot de passe" autoComplete="new-password" required defaultValue={credentials.password} placeholder="8 caractères minimum" error={errors.password} />
        <PasswordField id="confirmPassword" label="Confirmer le mot de passe" autoComplete="new-password" required defaultValue={credentials.password} placeholder="Répétez votre mot de passe" error={errors.confirmPassword} />
        <SubmitButton icon={ArrowRight}>Continuer</SubmitButton>
      </form>
    </div>
  )
}

const PROVIDERS = {
  google: { signIn: signInWithGoogle, signUpLabel: 'S’inscrire avec Google', submitLabel: 'Continuer avec Google' },
  github: { signIn: signInWithGithub, signUpLabel: 'S’inscrire avec GitHub', submitLabel: 'Continuer avec GitHub' },
}
const EMPTY_CREDENTIALS = { method: '', email: '', password: '' }

export default function RegisterForm() {
  const t = useT()
  const navigate = useNavigate()
  const setPreference = usePreferences((state) => state.setPreference)
  const [step, setStep] = useState('credentials')
  // Kept in memory only, until the account is created.
  const [credentials, setCredentials] = useState(EMPTY_CREDENTIALS)
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const headingRef = useRef(null)
  usePageRestored(useCallback(() => setPending(false), []))
  const provider = PROVIDERS[credentials.method]

  function goTo(nextStep) {
    setError('')
    setStep(nextStep)
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  // The answers also tune the assistant on this device.
  function applyPreferences() {
    setPreference('audience', accountType(profile.accountType).audience)
    setPreference('responseLanguage', profile.language)
  }

  async function createAccount(consent) {
    const nextErrors = validateProfile(profile)
    if (!consent) nextErrors.consent = 'Veuillez confirmer avoir pris connaissance de l’avertissement.'
    setErrors(nextErrors)
    const first = Object.keys(nextErrors)[0]
    if (first) {
      const target = first === 'accountType' ? document.querySelector('input[name="accountType"]') : document.getElementById(first)
      target?.focus()
      return
    }

    setPending(true)
    setError('')
    try {
      if (provider) {
        applyPreferences()
        await provider.signIn({ next: '/assistant', profile: profilePayload(profile) })
        return
      }
      const { needsConfirmation } = await signUpWithPassword({
        email: credentials.email,
        password: credentials.password,
        profile: profilePayload(profile),
      })
      applyPreferences()
      setCredentials((current) => ({ ...current, password: '' }))
      if (needsConfirmation) setDone({ email: credentials.email })
      else navigate('/assistant', { replace: true })
    } catch (actionError) {
      setError(actionError.message)
      setPending(false)
    }
  }

  if (done) {
    return (
      <div className="mt-8 space-y-4">
        <MailCheck size={28} aria-hidden="true" className="text-link" />
        <h2 className="text-xl font-semibold text-fg">{t('Vérifiez votre boîte de réception')}</h2>
        <p className="text-sm leading-6 text-fg-muted">
          {t('Un lien de confirmation a été envoyé à')} <strong>{done.email}</strong>. {t('Ouvrez-le pour activer votre compte.')}
        </p>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
        {t('Étape {step} sur 2', { step: step === 'credentials' ? 1 : 2 })}
      </p>
      <h2 ref={headingRef} tabIndex={-1} className="mb-5 mt-1 text-lg font-semibold text-fg outline-none">
        {t(step === 'credentials' ? 'Vos identifiants' : 'Votre profil')}
      </h2>
      {step === 'credentials' ? (
        <CredentialsStep
          credentials={credentials}
          onContinue={(next) => {
            setCredentials(next)
            goTo('profile')
          }}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-3 text-sm">
            <span className="min-w-0 truncate font-semibold text-fg">{provider ? t(provider.signUpLabel) : credentials.email}</span>
            <button type="button" disabled={pending} onClick={() => goTo('credentials')} className="inline-flex min-h-6 shrink-0 items-center gap-1 font-semibold text-link hover:underline">
              <ArrowLeft size={15} aria-hidden="true" /> {t('Modifier')}
            </button>
          </div>
          <ProfileStep
            profile={profile}
            errors={errors}
            pending={pending}
            submitLabel={provider?.submitLabel ?? 'Créer mon compte'}
            onChange={(changes) => {
              setProfile((current) => ({ ...current, ...changes }))
              setErrors((current) => {
                const next = { ...current }
                Object.keys(changes).forEach((key) => delete next[key])
                return next
              })
            }}
            onConsentChange={() => setErrors(({ consent: _consent, ...rest }) => rest)}
            onSubmit={createAccount}
          />
          {error && <Notice tone={/pas encore activée/.test(error) ? 'warning' : 'error'}>{error}</Notice>}
        </div>
      )}
    </div>
  )
}
