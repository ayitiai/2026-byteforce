import { ArrowLeft, ArrowRight, Building2, Landmark, MailCheck, UserPlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ACCOUNT_TYPES,
  accountType,
  COUNTRIES,
  EMPTY_PROFILE,
  GOVERNMENT_KINDS,
  PROFESSIONS,
  profilePayload,
  STUDY_YEARS,
  validateProfile,
} from '../../lib/registration.js'
import { signInWithGoogle, signUpWithPassword } from '../../services/auth.js'
import { usePreferences } from '../../stores/preferences.store.js'
import { useT } from '../../lib/i18n.js'
import { Divider, Field, GoogleButton, Notice, PasswordField, SubmitButton } from './fields.jsx'

function AccountTypePicker({ value, error, onChange }) {
  const t = useT()
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium text-slate-700">{t('Vous êtes…')}</legend>
      <div role="radiogroup" aria-describedby={error ? 'account-type-error' : undefined} className="grid gap-2 sm:grid-cols-2">
        {ACCOUNT_TYPES.map(({ id, label, description }) => (
          <label
            key={id}
            className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
              value === id ? 'border-brand bg-brand/5' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <input
              type="radio"
              name="accountType"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="mt-0.5 size-4 shrink-0 accent-brand"
            />
            <span>
              <span className="block text-sm font-semibold text-navy">{t(label)}</span>
              <span className="block text-xs leading-5 text-slate-500">{t(description)}</span>
            </span>
          </label>
        ))}
      </div>
      {error && <p id="account-type-error" className="mt-2 text-xs text-red-600">{t(error)}</p>}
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

function ProfileStep({ profile, errors, onChange, onContinue }) {
  const t = useT()
  const type = accountType(profile.accountType)
  const set = (key) => (event) => onChange({ [key]: event.target.value })

  return (
    <form noValidate onSubmit={(event) => { event.preventDefault(); onContinue() }} className="space-y-5">
      <AccountTypePicker value={profile.accountType} error={errors.accountType} onChange={(accountType) => onChange({ accountType })} />

      {type && (
        <div className="space-y-5 border-t border-slate-100 pt-5">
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
            <section aria-labelledby="organization-heading" className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h3 id="organization-heading" className="flex items-center gap-2 text-sm font-semibold text-navy">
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

      <SubmitButton icon={ArrowRight}>Continuer</SubmitButton>
    </form>
  )
}

function CredentialsStep({ profile, onBack, onDone }) {
  const t = useT()
  const type = accountType(profile.accountType)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [errors, setErrors] = useState({})
  const setPreference = usePreferences((state) => state.setPreference)

  // The answers also tune the assistant on this device.
  function applyPreferences() {
    setPreference('audience', type.audience)
    setPreference('responseLanguage', profile.language)
  }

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
    const nextErrors = {}
    if (String(form.get('password')).length < 8) nextErrors.password = 'Le mot de passe doit contenir au moins 8 caractères.'
    else if (form.get('password') !== form.get('confirmPassword')) nextErrors.confirmPassword = 'Les deux mots de passe ne correspondent pas.'
    if (!form.get('consent')) nextErrors.consent = 'Veuillez confirmer avoir pris connaissance de l’avertissement.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    run('password', async () => {
      const { needsConfirmation } = await signUpWithPassword({
        email: form.get('email'),
        password: form.get('password'),
        profile: profilePayload(profile),
      })
      applyPreferences()
      onDone({ needsConfirmation, email: String(form.get('email')) })
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
        <span className="min-w-0 truncate text-slate-600">
          <span className="font-semibold text-navy">{profile.fullName}</span> · {t(type.label)}
        </span>
        <button type="button" onClick={onBack} className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand hover:underline">
          <ArrowLeft size={15} aria-hidden="true" /> {t('Modifier')}
        </button>
      </div>

      <GoogleButton
        label="S’inscrire avec Google"
        loading={pending === 'google'}
        onClick={() =>
          run('google', async () => {
            applyPreferences()
            await signInWithGoogle({ next: '/assistant', profile: profilePayload(profile) })
          })
        }
      />
      <Divider>ou avec votre courriel</Divider>

      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        <Field
          id="email"
          label="Adresse courriel du compte"
          type="email"
          autoComplete="email"
          required
          defaultValue={type.organization ? profile.professionalEmail : ''}
          placeholder="vous@exemple.com"
        />
        <PasswordField id="password" label="Mot de passe" autoComplete="new-password" required placeholder="8 caractères minimum" error={errors.password} />
        <PasswordField id="confirmPassword" label="Confirmer le mot de passe" autoComplete="new-password" required placeholder="Répétez votre mot de passe" error={errors.confirmPassword} />
        <div>
          <label className="flex gap-2.5 text-sm leading-6 text-slate-600">
            <input type="checkbox" name="consent" className="mt-1 size-4 shrink-0 accent-brand" aria-invalid={errors.consent ? true : undefined} aria-describedby={errors.consent ? 'consent-error' : undefined} />
            <span>
              {t('J’ai lu l’')}<Link to="/avertissement-juridique" target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">{t('avertissement juridique')}</Link> :
              {t('JuriPredict informe mais ne remplace pas un avocat.')}
            </span>
          </label>
          {errors.consent && <p id="consent-error" className="mt-1.5 text-xs text-red-600">{t(errors.consent)}</p>}
        </div>
        <SubmitButton loading={pending === 'password'} icon={UserPlus}>Créer mon compte</SubmitButton>
      </form>
      {error && <Notice tone={/pas encore activée/.test(error) ? 'warning' : 'error'}>{error}</Notice>}
    </div>
  )
}

export default function RegisterForm() {
  const t = useT()
  const navigate = useNavigate()
  const [step, setStep] = useState('profile')
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null)
  const headingRef = useRef(null)

  function goTo(nextStep) {
    setStep(nextStep)
    requestAnimationFrame(() => headingRef.current?.focus())
  }

  function continueToCredentials() {
    const nextErrors = validateProfile(profile)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      const first = Object.keys(nextErrors)[0]
      const target = first === 'accountType' ? document.querySelector('input[name="accountType"]') : document.getElementById(first)
      target?.focus()
      return
    }
    goTo('credentials')
  }

  function handleDone(result) {
    if (result.needsConfirmation) setDone(result)
    else navigate('/assistant', { replace: true })
  }

  if (done) {
    return (
      <div className="mt-8 space-y-4">
        <MailCheck size={28} aria-hidden="true" className="text-brand" />
        <h3 className="text-xl font-semibold text-navy">{t('Vérifiez votre boîte de réception')}</h3>
        <p className="text-sm leading-6 text-slate-600">
          {t('Un lien de confirmation a été envoyé à')} <strong>{done.email}</strong>. {t('Ouvrez-le pour activer votre compte.')}
        </p>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {t('Étape {step} sur 2', { step: step === 'profile' ? 1 : 2 })}
      </p>
      <h3 ref={headingRef} tabIndex={-1} className="mb-5 mt-1 text-lg font-semibold text-navy outline-none">
        {t(step === 'profile' ? 'Votre profil' : 'Vos identifiants')}
      </h3>
      {step === 'profile' ? (
        <ProfileStep
          profile={profile}
          errors={errors}
          onChange={(changes) => {
            setProfile((current) => ({ ...current, ...changes }))
            setErrors((current) => {
              const next = { ...current }
              Object.keys(changes).forEach((key) => delete next[key])
              return next
            })
          }}
          onContinue={continueToCredentials}
        />
      ) : (
        <CredentialsStep profile={profile} onBack={() => goTo('profile')} onDone={handleDone} />
      )}
    </div>
  )
}
