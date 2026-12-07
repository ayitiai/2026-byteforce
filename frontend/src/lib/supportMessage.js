// Support form (pages/SupportPage.jsx). No email API exists: the message is
// prepared as a mailto: link and sent by the visitor from their own mail app.

export const SUPPORT_TOPICS = [
  { id: 'question', label: 'Question sur l’utilisation de JuriPredict' },
  { id: 'bug', label: 'Signaler un problème technique' },
  { id: 'source', label: 'Signaler une erreur dans une réponse ou une source' },
  { id: 'partnership', label: 'Partenariat, presse ou organisation' },
  { id: 'other', label: 'Autre demande' },
]

// mailto: links are truncated by some mail apps past ~2000 characters.
export const MESSAGE_MAX = 1500
export const MESSAGE_MIN = 20

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Returns French error messages keyed by field; an empty object means valid. */
export function validateSupportMessage({ name = '', email = '', topic = '', message = '' }) {
  const errors = {}
  if (!name.trim()) errors.name = 'Indiquez votre nom.'
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = 'Indiquez une adresse courriel valide pour recevoir la réponse.'
  if (!SUPPORT_TOPICS.some(({ id }) => id === topic)) errors.topic = 'Choisissez le sujet de votre message.'
  const length = message.trim().length
  if (length < MESSAGE_MIN) errors.message = 'Décrivez votre demande en quelques phrases (20 caractères minimum).'
  else if (length > MESSAGE_MAX) errors.message = 'Votre message dépasse 1 500 caractères : raccourcissez-le.'
  return errors
}

/** Plain-text email (subject + body) used for the mailto: link and the copy button. */
export function supportEmail({ name, email, topic, message }, topicLabel = (label) => label) {
  const topicText = topicLabel(SUPPORT_TOPICS.find(({ id }) => id === topic)?.label ?? 'Autre demande')
  const subject = `[JuriPredict] ${topicText} — ${name.trim()}`
  const body = [
    message.trim(),
    '',
    '—',
    `${name.trim()}`,
    `${email.trim()}`,
    'Envoyé depuis la page Support de JuriPredict AI',
  ].join('\r\n')
  return { subject, body }
}

export function supportMailto(to, content) {
  const { subject, body } = content
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/** Hands the prepared message to the visitor's mail app (kept separate for tests). */
export function openMailApp(url) {
  window.location.href = url
}
