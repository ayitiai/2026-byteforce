import {
  AUDIENCE_BY_ID,
  COUNTRIES,
  COUNTRY_BY_CODE,
  DOMAIN_BY_ID,
  DOMAIN_GROUPS,
  LANGUAGE_BY_CODE,
  TYPE_BY_ID,
} from '../data/resourceTaxonomy.js'
import { foldText } from './search.js'

// URL parameter ↔ filter key. French names keep shareable URLs readable.
const PARAMS = {
  q: 'q',
  country: 'pays',
  region: 'region',
  group: 'groupe',
  domain: 'domaine',
  type: 'type',
  language: 'langue',
  audience: 'public',
}

export const EMPTY_FILTERS = Object.fromEntries(Object.keys(PARAMS).map((key) => [key, '']))

const VALIDATORS = {
  country: (value) => Boolean(COUNTRY_BY_CODE[value]),
  group: (value) => DOMAIN_GROUPS.some(({ id }) => id === value),
  domain: (value) => Boolean(DOMAIN_BY_ID[value]),
  type: (value) => Boolean(TYPE_BY_ID[value]),
  language: (value) => Boolean(LANGUAGE_BY_CODE[value]),
  audience: (value) => Boolean(AUDIENCE_BY_ID[value]),
}

/** Reads filters from URLSearchParams, ignoring unknown or invalid values. */
export function parseFilters(searchParams) {
  const filters = { ...EMPTY_FILTERS }
  for (const [key, param] of Object.entries(PARAMS)) {
    const value = (searchParams.get(param) ?? '').trim()
    if (!value) continue
    if (VALIDATORS[key] && !VALIDATORS[key](value)) continue
    filters[key] = value
  }
  const regions = COUNTRY_BY_CODE[filters.country]?.regions ?? []
  if (!regions.some(({ code }) => code === filters.region)) filters.region = ''
  return filters
}

export function toSearchParams(filters) {
  const params = new URLSearchParams()
  for (const [key, param] of Object.entries(PARAMS)) {
    if (filters[key]) params.set(param, filters[key])
  }
  return params
}

export function activeFilterCount(filters) {
  return Object.entries(filters).filter(([key, value]) => key !== 'q' && value).length
}

function searchableText(resource) {
  return foldText(
    [
      resource.title,
      resource.description,
      resource.organization,
      COUNTRY_BY_CODE[resource.country]?.label,
      TYPE_BY_ID[resource.type]?.label,
      ...resource.domains.map((id) => DOMAIN_BY_ID[id]?.label),
    ]
      .filter(Boolean)
      .join(' '),
  )
}

/**
 * A region filter keeps the resources of that region plus the country-wide and
 * federal ones (a Québec resident is also subject to federal law).
 */
function matchesRegion(resource, region) {
  if (!region) return true
  if (region === 'federal') return !resource.region || resource.region === 'federal'
  return !resource.region || resource.region === 'federal' || resource.region === region
}

const STATUS_ORDER = { validated: 0, 'link-checked': 1, unverified: 2 }
const COUNTRY_ORDER = Object.fromEntries(COUNTRIES.map(({ code }, index) => [code, index]))

export function filterResources(resources, filters) {
  const terms = foldText(filters.q.trim()).split(/\s+/).filter(Boolean)
  const groupDomains = filters.group
    ? new Set(DOMAIN_GROUPS.find(({ id }) => id === filters.group)?.domains.map(({ id }) => id))
    : null

  return resources
    .filter((resource) => {
      if (filters.country && resource.country !== filters.country) return false
      if (!matchesRegion(resource, filters.region)) return false
      if (groupDomains && !resource.domains.some((id) => groupDomains.has(id))) return false
      if (filters.domain && !resource.domains.includes(filters.domain)) return false
      if (filters.type && resource.type !== filters.type) return false
      if (filters.language && !resource.languages.includes(filters.language)) return false
      if (filters.audience && !resource.audience.includes(filters.audience)) return false
      if (terms.length) {
        const text = searchableText(resource)
        if (!terms.every((term) => text.includes(term))) return false
      }
      return true
    })
    .sort(
      (a, b) =>
        (COUNTRY_ORDER[a.country] ?? 99) - (COUNTRY_ORDER[b.country] ?? 99) ||
        (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) ||
        a.title.localeCompare(b.title, 'fr'),
    )
}

export function countByCountry(resources) {
  const counts = {}
  for (const { country } of resources) counts[country] = (counts[country] ?? 0) + 1
  return counts
}
