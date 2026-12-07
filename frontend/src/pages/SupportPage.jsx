import { Check, Copy, Mail, Send, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Field, Notice, SubmitButton } from '../components/auth/fields.jsx'
import SocialLinks from '../components/layout/SocialLinks.jsx'
import {
  MESSAGE_MAX,
  openMailApp,
  SUPPORT_TOPICS,
  supportEmail,
  supportMailto,
  validateSupportMessage,
} from '../lib/supportMessage.js'
import { useT } from '../lib/i18n.js'
import { SUPPORT_EMAIL, SUPPORT_EMAIL_ACTIVE } from '../services/config.js'

const EMPTY = { name: '', email: '', topic: '', message: '' }

/**
 * Contact and support. There is no email-sending API: the form prepares the
 * message in the visitor's own mail app and says so; nothing is sent from here.
 */
export default function SupportPage() {
  const t = useT()
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [prepared, setPrepared] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const previous = document.title
    document.title = `${t('Contact et support')} · JuriPredict`
    return () => {
      document.title = previous
    }
  }, [t])

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    setPrepared(null)
  }

  function submit(event) {
    event.preventDefault()
    const found = validateSupportMessage(values)
    setErrors(found)
    if (Object.keys(found).length) {
      document.getElementById(`support-${Object.keys(found)[0]}`)?.focus()
      return
    }
    const content = supportEmail(values, t)
    setPrepared(content)
    setCopied(false)
    openMailApp(supportMailto(SUPPORT_EMAIL, content))
  }

  async function copyMessage() {
    if (!prepared) return
    try {
      await navigator.clipboard.writeText(`${t('À')} : ${SUPPORT_EMAIL}\n${t('Objet')} : ${prepared.subject}\n\n${prepared.body.replaceAll('\r\n', '\n')}`)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const length = values.message.trim().length

  return (
    <article className="mx-auto max-w-5xl space-y-10">
      <header className="rounded-[2rem] bg-navy px-6 py-10 text-white shadow-[0_20px_50px_rgba(11,25,48,0.18)] sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-info">{t('Informations')}</p>
        <h1 className="mt-3 font-heading text-3xl font-extrabold tracking-tight sm:text-5xl">{t('Contact et support')}</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-slate-200 sm:text-lg">
          {t('Une question sur l’outil, un problème technique, une erreur dans une réponse ou une source ? Écrivez à l’équipe JuriPredict AI.')}
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="support-form-title" className="rounded-[1.75rem] border border-edge bg-white p-6 text-slate-800 shadow-sm sm:p-8">
          <h2 id="support-form-title" className="font-heading text-xl font-bold text-navy">{t('Envoyer un message')}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {t('Le formulaire prépare le courriel dans votre messagerie : il ne part qu’une fois que vous l’envoyez depuis celle-ci.')}
          </p>

          {!SUPPORT_EMAIL_ACTIVE && (
            <div className="mt-5">
              <Notice>
                {t('L’adresse {email} n’est pas encore active : un message envoyé maintenant pourrait ne pas nous parvenir. En attendant, contactez-nous sur LinkedIn, Facebook ou Instagram.', { email: SUPPORT_EMAIL })}
              </Notice>
            </div>
          )}

          <form noValidate onSubmit={submit} className="mt-6 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="support-name"
                label="Nom"
                autoComplete="name"
                value={values.name}
                error={errors.name}
                onChange={(event) => update('name', event.target.value)}
              />
              <Field
                id="support-email"
                label="Votre courriel"
                type="email"
                autoComplete="email"
                hint="Pour vous répondre."
                value={values.email}
                error={errors.email}
                onChange={(event) => update('email', event.target.value)}
              />
            </div>

            <Field
              id="support-topic"
              label="Sujet"
              as="select"
              value={values.topic}
              error={errors.topic}
              onChange={(event) => update('topic', event.target.value)}
            >
              <option value="">{t('Choisissez un sujet')}</option>
              {SUPPORT_TOPICS.map(({ id, label }) => (
                <option key={id} value={id}>{t(label)}</option>
              ))}
            </Field>

            <div>
              <label htmlFor="support-message" className="mb-2 block text-sm font-medium text-slate-700">{t('Message')}</label>
              <textarea
                id="support-message"
                name="support-message"
                rows={7}
                value={values.message}
                aria-invalid={errors.message ? true : undefined}
                aria-describedby={errors.message ? 'support-message-error' : 'support-message-hint'}
                onChange={(event) => update('message', event.target.value)}
                className={`w-full resize-y rounded-xl border bg-white px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
                  errors.message ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-slate-200 focus:border-brand focus:ring-brand/10'
                }`}
              />
              {errors.message ? (
                <p id="support-message-error" className="mt-1.5 text-xs leading-5 text-red-600">{t(errors.message)}</p>
              ) : (
                <p id="support-message-hint" className="mt-1.5 flex justify-between gap-3 text-xs leading-5 text-slate-500">
                  <span>{t('N’indiquez pas de détails personnels sur une affaire (noms, numéros de dossier).')}</span>
                  <span className={`shrink-0 whitespace-nowrap tabular-nums${length > MESSAGE_MAX ? ' text-red-600' : ''}`}>{length} / {MESSAGE_MAX}</span>
                </p>
              )}
            </div>

            <SubmitButton icon={Send}>Préparer le courriel</SubmitButton>
          </form>

          {prepared && (
            <div className="mt-5 space-y-3">
              <Notice tone="success">
                {t('Votre messagerie devrait s’ouvrir avec le message prêt à envoyer. Si rien ne s’ouvre, copiez le message et collez-le dans votre messagerie.')}
              </Notice>
              <button
                type="button"
                onClick={copyMessage}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-navy transition hover:bg-slate-50"
              >
                {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                {t(copied ? 'Message copié' : 'Copier le message')}
              </button>
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section aria-labelledby="support-social-title" className="rounded-[1.75rem] bg-navy-2 p-6 text-white">
            <h2 id="support-social-title" className="font-heading text-lg font-bold">{t('Suivez-nous')}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">{t('Actualités du projet et échanges avec l’équipe.')}</p>
            <SocialLinks variant="cards" className="mt-4" />
          </section>

          <section aria-labelledby="support-direct-title" className="rounded-[1.75rem] bg-navy-2 p-6 text-white">
            <h2 id="support-direct-title" className="flex items-center gap-2 font-heading text-lg font-bold">
              <Mail size={18} aria-hidden="true" className="text-info" /> {t('Écrire directement')}
            </h2>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-block break-all font-semibold text-info hover:underline">
              {SUPPORT_EMAIL}
            </a>
            {!SUPPORT_EMAIL_ACTIVE && <p className="mt-2 text-sm text-slate-300">{t('Adresse bientôt active.')}</p>}
          </section>

          <section className="flex gap-3 rounded-[1.75rem] border border-white/10 p-6 text-sm leading-6 text-slate-300">
            <ShieldCheck size={18} aria-hidden="true" className="mt-1 shrink-0 text-info" />
            <p>
              {t('L’équipe ne donne pas de conseil juridique personnalisé par courriel. Pour une situation précise, consultez les')}{' '}
              <Link to="/ressources?type=legal-aid" className="font-semibold text-info hover:underline">{t('services d’assistance juridique')}</Link>.
            </p>
          </section>
        </aside>
      </div>
    </article>
  )
}
