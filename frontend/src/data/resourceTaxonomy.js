// Classification of legal resources. Codes are stable identifiers used in
// data, URLs (?pays=CA&region=QC…) and future backend contracts; labels are UI copy.

/**
 * Jurisdictions of the project: Haïti (main) and France, États-Unis, Canada
 * (comparative), plus international instruments. `regions` lists sub-jurisdictions with their own
 * law (federal / state / province); resources without a region apply to the
 * whole country or to its federal level.
 */
export const COUNTRIES = [
  { code: 'HT', label: 'Haïti' },
  { code: 'FR', label: 'France' },
  {
    code: 'US',
    label: 'États-Unis',
    regions: [
      { code: 'federal', label: 'Droit fédéral' },
      { code: 'FL', label: 'Floride' },
      { code: 'NY', label: 'New York' },
      { code: 'MA', label: 'Massachusetts' },
    ],
    note: 'Aux États-Unis, le droit fédéral coexiste avec le droit propre à chaque État : vérifiez les deux niveaux.',
  },
  {
    code: 'CA',
    label: 'Canada',
    regions: [
      { code: 'federal', label: 'Droit fédéral' },
      { code: 'QC', label: 'Québec' },
      { code: 'ON', label: 'Ontario' },
    ],
    note: 'Au Canada, certaines matières relèvent du fédéral (immigration, citoyenneté) et d’autres des provinces (travail, logement, famille) : vérifiez votre province.',
  },
  { code: 'INT', label: 'International' },
]

export const DOMAIN_GROUPS = [
  {
    id: 'haiti',
    label: 'Droit haïtien',
    domains: [
      { id: 'constitutional', label: 'Droit constitutionnel' },
      { id: 'criminal', label: 'Droit pénal' },
      { id: 'civil', label: 'Droit civil' },
      { id: 'business', label: 'Droit commercial et des affaires' },
      { id: 'labor', label: 'Droit du travail' },
      { id: 'family', label: 'Droit de la famille' },
      { id: 'property', label: 'Droit foncier et immobilier' },
      { id: 'administrative', label: 'Droit administratif' },
      { id: 'human-rights', label: 'Droits humains et libertés fondamentales' },
      { id: 'procedure', label: 'Procédure judiciaire' },
    ],
  },
  {
    id: 'diaspora',
    label: 'Droits de la diaspora et droit international',
    domains: [
      { id: 'immigration', label: 'Droit de l’immigration et des étrangers' },
      { id: 'nationality', label: 'Nationalité, citoyenneté et naturalisation' },
      { id: 'labor-abroad', label: 'Droit du travail à l’étranger' },
      { id: 'discrimination', label: 'Protection contre les discriminations' },
      { id: 'international-family', label: 'Droit de la famille international' },
      { id: 'marriage-divorce', label: 'Mariage, divorce et garde des enfants' },
      { id: 'refugees', label: 'Droits des migrants et des réfugiés' },
      { id: 'consumer', label: 'Protection des consommateurs' },
      { id: 'housing', label: 'Droit au logement' },
      { id: 'social', label: 'Droits sociaux et accès aux services publics' },
      { id: 'cross-border', label: 'Transferts internationaux et questions transfrontalières' },
      { id: 'privacy', label: 'Protection des données personnelles et vie privée' },
    ],
  },
]

export const DOMAINS = DOMAIN_GROUPS.flatMap(({ domains }) => domains)

// "Ressources pratiques"
export const RESOURCE_TYPES = [
  { id: 'guide', label: 'Guides juridiques' },
  { id: 'law', label: 'Codes et textes de loi' },
  { id: 'constitution', label: 'Constitutions' },
  { id: 'convention', label: 'Conventions internationales' },
  { id: 'agency', label: 'Organismes publics' },
  { id: 'court', label: 'Institutions judiciaires' },
  { id: 'rights-org', label: 'Défense des droits humains' },
  { id: 'legal-aid', label: 'Assistance juridique' },
  { id: 'forms', label: 'Documents et formulaires officiels' },
  { id: 'database', label: 'Bases et archives juridiques' },
]

export const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'ht', label: 'Kreyòl ayisyen' },
  { code: 'en', label: 'Anglais' },
  { code: 'es', label: 'Espagnol' },
  { code: 'pt', label: 'Portugais' },
]

export const AUDIENCES = [
  { id: 'general', label: 'Grand public' },
  { id: 'diaspora', label: 'Diaspora haïtienne' },
  { id: 'migrants', label: 'Migrants et réfugiés' },
  { id: 'workers', label: 'Travailleurs' },
  { id: 'professionals', label: 'Professionnels du droit' },
]

/**
 * Validation statuses. Nothing is marked `validated` until a legal reviewer
 * has checked the content; `link-checked` only means the official URL answered.
 */
export const VALIDATION_STATUSES = {
  validated: { label: 'Contenu validé', tone: 'success' },
  'link-checked': { label: 'Lien vérifié', tone: 'info' },
  unverified: { label: 'Non vérifié', tone: 'warning' },
}

const byCode = (list, key = 'code') => Object.fromEntries(list.map((item) => [item[key], item]))
export const COUNTRY_BY_CODE = byCode(COUNTRIES)
export const DOMAIN_BY_ID = byCode(DOMAINS, 'id')
export const TYPE_BY_ID = byCode(RESOURCE_TYPES, 'id')
export const LANGUAGE_BY_CODE = byCode(LANGUAGES)
export const AUDIENCE_BY_ID = byCode(AUDIENCES, 'id')

export function regionLabel(countryCode, regionCode) {
  return COUNTRY_BY_CODE[countryCode]?.regions?.find(({ code }) => code === regionCode)?.label ?? regionCode
}
