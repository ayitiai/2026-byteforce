import { Check, Copy, Mail, Send, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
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
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'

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

  useDocumentTitle(t('Contact et support'))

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
      <header className="border-b border-line pb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-link">{t('Informations')}</p>
        <h1 className="mt-3 font-heading text-3xl font-bold tracking-tight sm:text-5xl">{t('Contact et support')}</h1>
        <p className="mt-5 max-w-3xl text-base leading-8 text-fg sm:text-lg">
          {t('Une question sur la plateforme, un problème technique, une erreur dans une réponse ou une source ? Écrivez à l’équipe JuriPredict AI.')}
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="support-form-title" className="rounded-2xl border border-line bg-surface p-6 text-fg sm:p-8">
          <h2 id="support-form-title" className="font-heading text-xl font-bold text-fg">{t(SUPPORT_EMAIL_ACTIVE ? 'Envoyer un message' : 'Nous contacter')}</h2>
          {SUPPORT_EMAIL_ACTIVE ? (
            <>
              <p className="mt-2 text-sm leading-6 text-fg-muted">
                {t('Le formulaire prépare le courriel dans votre messagerie : il ne part qu’une fois que vous l’envoyez depuis celle-ci.')}
              </p>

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
                  <label htmlFor="support-message" className="mb-2 block text-sm font-medium text-fg">{t('Message')}</label>
                  <textarea
                    id="support-message"
                    name="support-message"
                    rows={7}
                    value={values.message}
                    aria-invalid={errors.message ? true : undefined}
                    aria-describedby={errors.message ? 'support-message-error' : 'support-message-hint'}
                    onChange={(event) => update('message', event.target.value)}
                    className={`field h-auto! w-full resize-y py-3 leading-6 ${errors.message ? 'border-danger!' : ''}`}
                  />
                  {errors.message ? (
                    <p id="support-message-error" className="mt-1.5 text-xs leading-5 text-danger">{t(errors.message)}</p>
                  ) : (
                    <p id="support-message-hint" className="mt-1.5 flex justify-between gap-3 text-xs leading-5 text-fg-muted">
                      <span>{t('N’indiquez pas de détails personnels sur une affaire (noms, numéros de dossier).')}</span>
                      <span className={`shrink-0 whitespace-nowrap tabular-nums${length > MESSAGE_MAX ? ' text-danger' : ''}`}>{length} / {MESSAGE_MAX}</span>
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
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-fg transition hover:bg-hover"
                  >
                    {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                    {t(copied ? 'Message copié' : 'Copier le message')}
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="mt-5">
              <Notice>La messagerie de support n’est pas encore ouverte. En attendant, contactez-nous sur LinkedIn, Facebook ou Instagram.</Notice>
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section aria-labelledby="support-social-title" className="rounded-2xl bg-surface p-6 text-fg">
            <h2 id="support-social-title" className="font-heading text-lg font-bold">{t('Suivez-nous')}</h2>
            <p className="mt-2 text-sm leading-6 text-fg-muted">{t('Actualités de JuriPredict AI et échanges avec l’équipe.')}</p>
            <SocialLinks variant="cards" className="mt-4" />
          </section>

          {SUPPORT_EMAIL_ACTIVE && <section aria-labelledby="support-direct-title" className="rounded-2xl bg-surface p-6 text-fg">
            <h2 id="support-direct-title" className="flex items-center gap-2 font-heading text-lg font-bold">
              <Mail size={18} aria-hidden="true" className="text-link" /> {t('Écrire directement')}
            </h2>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-block break-all font-semibold text-link hover:underline">
              {SUPPORT_EMAIL}
            </a>
          </section>}

          <section className="flex gap-3 rounded-2xl border border-line p-6 text-sm leading-6 text-fg-muted">
            <ShieldCheck size={18} aria-hidden="true" className="mt-1 shrink-0 text-link" />
            <p>
              {t('L’équipe ne donne pas de conseil juridique personnalisé par courriel. Pour une situation précise, consultez les')}{' '}
              <Link to="/ressources?type=legal-aid" className="font-semibold text-link hover:underline">{t('services d’assistance juridique')}</Link>.
            </p>
          </section>
        </aside>
      </div>
    </article>
  )
}
