import { describe, expect, it } from 'vitest'
import { RESOURCE_COUNTS } from '../data/resourceCounts.js'
import { legalResources } from '../data/legalResources.js'
import {
  AUDIENCE_BY_ID,
  COUNTRY_BY_CODE,
  DOMAIN_BY_ID,
  DOMAIN_GROUPS,
  LANGUAGE_BY_CODE,
  TYPE_BY_ID,
  VALIDATION_STATUSES,
} from '../data/resourceTaxonomy.js'
import { countByCountry, EMPTY_FILTERS, filterResources, parseFilters, toSearchParams } from './resourceFilters.js'

const filters = (overrides) => ({ ...EMPTY_FILTERS, ...overrides })
const ids = (results) => results.map(({ id }) => id)

describe('resource catalogue integrity', () => {
  it('matches the counts shown on the home page', () => {
    expect(RESOURCE_COUNTS).toEqual(countByCountry(legalResources))
  })

  it('only uses known taxonomy values and unique ids', () => {
    const seen = new Set()
    for (const resource of legalResources) {
      expect(seen.has(resource.id), resource.id).toBe(false)
      seen.add(resource.id)
      expect(COUNTRY_BY_CODE[resource.country], resource.id).toBeDefined()
      if (resource.region) {
        expect(COUNTRY_BY_CODE[resource.country].regions.map(({ code }) => code), resource.id).toContain(resource.region)
      }
      expect(resource.domains.length, resource.id).toBeGreaterThan(0)
      resource.domains.forEach((domain) => expect(DOMAIN_BY_ID[domain], `${resource.id} ${domain}`).toBeDefined())
      expect(TYPE_BY_ID[resource.type], resource.id).toBeDefined()
      resource.languages.forEach((code) => expect(LANGUAGE_BY_CODE[code], resource.id).toBeDefined())
      resource.audience.forEach((id) => expect(AUDIENCE_BY_ID[id], resource.id).toBeDefined())
      expect(resource.title && resource.description && resource.organization, resource.id).toBeTruthy()
      expect(() => new URL(resource.url), resource.id).not.toThrow()
    }
  })

  it('never claims a verification that was not performed', () => {
    for (const resource of legalResources) {
      expect(VALIDATION_STATUSES[resource.status], resource.id).toBeDefined()
      // No legal review has been done yet.
      expect(resource.status, resource.id).not.toBe('validated')
      if (resource.status === 'link-checked') expect(resource.checkedAt, resource.id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      if (resource.status === 'unverified') {
        expect(resource.checkedAt, resource.id).toBeNull()
        expect(resource.note, resource.id).toBeTruthy()
      }
    }
  })
})

describe('parseFilters / toSearchParams', () => {
  it('reads French URL parameters and drops invalid values', () => {
    const parsed = parseFilters(new URLSearchParams('pays=CA&region=QC&domaine=labor-abroad&type=nope&langue=xx'))
    expect(parsed).toMatchObject({ country: 'CA', region: 'QC', domain: 'labor-abroad', type: '', language: '' })
    expect(toSearchParams(parsed).toString()).toBe('pays=CA&region=QC&domaine=labor-abroad')
  })

  it('ignores a region that does not belong to the country', () => {
    expect(parseFilters(new URLSearchParams('pays=FR&region=QC')).region).toBe('')
  })
})

describe('filterResources', () => {
  it('keeps provincial and federal resources for a Québec resident', () => {
    const results = filterResources(legalResources, filters({ country: 'CA', region: 'QC' }))
    expect(new Set(results.map(({ region }) => region))).toEqual(new Set(['federal', 'QC']))
    expect(ids(results)).toContain('ca-qc-cnesst')
    expect(ids(results)).toContain('ca-ircc')
    expect(ids(results)).not.toContain('ca-on-legalaid')
  })

  it('never mixes Haitian resources into another country', () => {
    const results = filterResources(legalResources, filters({ country: 'CA', domain: 'labor-abroad' }))
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(({ country }) => country === 'CA')).toBe(true)
  })

  it('searches accent-insensitively across title, description and labels', () => {
    expect(ids(filterResources(legalResources, filters({ q: 'congediement quebec' })))).toContain('ca-qc-cnesst')
    expect(ids(filterResources(legalResources, filters({ q: 'educaloi' })))).toEqual(['ca-qc-educaloi'])
  })

  it('filters by domain group, type, language and audience', () => {
    const diasporaDomains = new Set(DOMAIN_GROUPS.find(({ id }) => id === 'diaspora').domains.map(({ id }) => id))
    const diaspora = filterResources(legalResources, filters({ group: 'diaspora' }))
    expect(diaspora.length).toBeGreaterThan(0)
    expect(diaspora.every(({ domains }) => domains.some((id) => diasporaDomains.has(id)))).toBe(true)

    const results = filterResources(legalResources, filters({ language: 'es', type: 'agency', audience: 'migrants' }))
    expect(results.length).toBeGreaterThan(0)
    expect(results.every(({ languages, type, audience }) => languages.includes('es') && type === 'agency' && audience.includes('migrants'))).toBe(true)
  })

  it('lists link-checked resources before unverified ones within a country', () => {
    const results = filterResources(legalResources, filters({ country: 'HT' }))
    const firstUnverified = results.findIndex(({ status }) => status === 'unverified')
    expect(firstUnverified).toBeGreaterThan(0)
    expect(results.slice(firstUnverified).every(({ status }) => status === 'unverified')).toBe(true)
  })
})
