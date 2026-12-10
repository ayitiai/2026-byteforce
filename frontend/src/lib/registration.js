// Account creation: account types, their questions and validation.

export const ACCOUNT_TYPES = [
  { id: 'citizen', label: 'Citoyen·ne', description: 'Comprendre vos droits et vos obligations.', audience: 'general' },
  { id: 'student', label: 'Étudiant·e en droit', description: 'Réviser, rechercher des textes et préparer vos travaux.', audience: 'student' },
  { id: 'professional', label: 'Professionnel·le du droit', description: 'Avocat·e, notaire, magistrat·e, juriste…', audience: 'professional' },
  { id: 'ngo', label: 'ONG', description: 'Organisation non gouvernementale ou association.', audience: 'professional', organization: true },
  { id: 'government', label: 'Organisme gouvernemental', description: 'Ministère, administration, juridiction ou collectivité.', audience: 'professional', organization: true },
]

export const PROFESSIONS = [
  ['lawyer', 'Avocat·e'],
  ['notary', 'Notaire'],
  ['magistrate', 'Magistrat·e'],
  ['legal-counsel', 'Juriste'],
  ['other', 'Autre profession juridique'],
]

export const STUDY_YEARS = [
  ['1', '1re année'],
  ['2', '2e année'],
  ['3', '3e année'],
  ['4', '4e année'],
  ['master', 'Master ou plus'],
]

export const GOVERNMENT_KINDS = [
  ['ministry', 'Ministère ou administration centrale'],
  ['court', 'Juridiction ou institution judiciaire'],
  ['local', 'Collectivité territoriale'],
  ['agency', 'Organisme public autonome'],
  ['other', 'Autre'],
]

export const COUNTRIES = [
  ['HT', 'Haïti'],
  ['FR', 'France'],
  ['US', 'États-Unis'],
  ['CA', 'Canada'],
  ['other', 'Autre pays'],
]

// Free webmail providers: not accepted as a professional address.
// Short names (me, mac, pm, mail) are matched on their exact domain only, so that
// institutional domains such as "mail.gouv.ht" are not rejected.
const WEBMAIL =
  /@((gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|aol|proton|protonmail|gmx|yandex)\.[a-z.]+|icloud\.com|me\.com|mac\.com|pm\.me|mail\.com)$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isEmail(email) {
  return EMAIL.test(email.trim())
}

export function isProfessionalEmail(email) {
  const value = email.trim()
  return EMAIL.test(value) && !WEBMAIL.test(value)
}

export function accountType(id) {
  return ACCOUNT_TYPES.find((type) => type.id === id)
}

export const EMPTY_PROFILE = {
  accountType: '',
  fullName: '',
  country: 'HT',
  language: 'fr-FR',
  university: '',
  studyYear: '',
  profession: '',
  barAssociation: '',
  organizationName: '',
  organizationKind: '',
  organizationWebsite: '',
  organizationRole: '',
  professionalEmail: '',
}

/** Validates the profile step. Returns { field: message } (empty when valid). */
export function validateProfile(profile) {
  const errors = {}
  const type = accountType(profile.accountType)
  if (!type) errors.accountType = 'Choisissez le profil qui vous correspond.'
  if (!profile.fullName.trim()) errors.fullName = 'Indiquez votre nom complet.'

  if (profile.accountType === 'student' && !profile.university.trim()) {
    errors.university = 'Indiquez votre université ou faculté.'
  }
  if (profile.accountType === 'professional' && !profile.profession) {
    errors.profession = 'Choisissez votre profession.'
  }
  if (type?.organization) {
    if (!profile.organizationName.trim()) errors.organizationName = 'Indiquez le nom de l’organisme.'
    if (profile.accountType === 'government' && !profile.organizationKind) {
      errors.organizationKind = 'Choisissez le type d’organisme.'
    }
    if (!profile.organizationRole.trim()) errors.organizationRole = 'Indiquez votre fonction.'
    if (!profile.professionalEmail.trim()) {
      errors.professionalEmail = 'Le courriel professionnel est obligatoire pour un organisme.'
    } else if (!isProfessionalEmail(profile.professionalEmail)) {
      errors.professionalEmail = 'Utilisez l’adresse de votre organisme : les messageries gratuites (Gmail, Yahoo, Outlook…) ne sont pas acceptées.'
    }
    const website = profile.organizationWebsite.trim()
    if (website && !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(website)) {
      errors.organizationWebsite = 'Saisissez une adresse complète, par exemple https://www.exemple.org.'
    }
  }
  return errors
}

/** Keeps only the fields relevant to the chosen account type (sent as user metadata). */
export function profilePayload(profile) {
  const base = {
    account_type: profile.accountType,
    full_name: profile.fullName.trim(),
    country: profile.country,
    language: profile.language,
  }
  switch (profile.accountType) {
    case 'student':
      return { ...base, university: profile.university.trim(), study_year: profile.studyYear || null }
    case 'professional':
      return { ...base, profession: profile.profession, bar_association: profile.barAssociation.trim() || null }
    case 'ngo':
    case 'government':
      return {
        ...base,
        organization: {
          name: profile.organizationName.trim(),
          kind: profile.accountType === 'government' ? profile.organizationKind : 'ngo',
          website: profile.organizationWebsite.trim() || null,
          role: profile.organizationRole.trim(),
          professional_email: profile.professionalEmail.trim().toLowerCase(),
          // Set by the backend once the affiliation has been checked.
          verification: 'pending',
        },
      }
    default:
      return base
  }
}
