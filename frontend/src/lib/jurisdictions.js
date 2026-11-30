import { AVAILABLE_JURISDICTIONS } from '../services/config.js'

// Haiti first: it is the priority corpus.
export const JURISDICTIONS = [
  { code: 'HT', label: 'Haïti' },
  { code: 'FR', label: 'France' },
  { code: 'US', label: 'États-Unis' },
  { code: 'CA', label: 'Canada' },
]

export function isJurisdictionAvailable(code) {
  return AVAILABLE_JURISDICTIONS.includes(code)
}

export function jurisdictionLabel(code) {
  return JURISDICTIONS.find((jurisdiction) => jurisdiction.code === code)?.label ?? code
}

/** Keeps only available jurisdictions, falling back to the first available one. */
export function sanitizeJurisdictions(codes) {
  const valid = (Array.isArray(codes) ? codes : []).filter(isJurisdictionAvailable)
  if (valid.length) return valid
  const fallback = JURISDICTIONS.find(({ code }) => isJurisdictionAvailable(code))
  return fallback ? [fallback.code] : []
}
