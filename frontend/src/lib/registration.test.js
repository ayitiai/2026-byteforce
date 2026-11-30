import { describe, expect, it } from 'vitest'
import { safeNext } from './navigation.js'
import { EMPTY_PROFILE, isProfessionalEmail, profilePayload, validateProfile } from './registration.js'

const profile = (overrides) => ({ ...EMPTY_PROFILE, fullName: 'Marie Joseph', ...overrides })

describe('isProfessionalEmail', () => {
  it('rejects free webmail and accepts organisation domains', () => {
    expect(isProfessionalEmail('marie@gmail.com')).toBe(false)
    expect(isProfessionalEmail('marie@yahoo.fr')).toBe(false)
    expect(isProfessionalEmail('marie@outlook.com')).toBe(false)
    expect(isProfessionalEmail('marie@icloud.com')).toBe(false)
    expect(isProfessionalEmail('marie.joseph@justice.gouv.ht')).toBe(true)
    expect(isProfessionalEmail('contact@mail.gouv.ht')).toBe(true)
    expect(isProfessionalEmail('m.joseph@ong-exemple.org')).toBe(true)
    expect(isProfessionalEmail('pas-un-courriel')).toBe(false)
  })
})

describe('validateProfile', () => {
  it('requires an account type and a name', () => {
    expect(validateProfile(EMPTY_PROFILE)).toMatchObject({ accountType: expect.any(String), fullName: expect.any(String) })
    expect(validateProfile(profile({ accountType: 'citizen' }))).toEqual({})
  })

  it('asks students for their university and professionals for their profession', () => {
    expect(validateProfile(profile({ accountType: 'student' }))).toHaveProperty('university')
    expect(validateProfile(profile({ accountType: 'professional' }))).toHaveProperty('profession')
  })

  it('requires organisation details and a professional email for NGOs and public bodies', () => {
    const ngo = validateProfile(profile({ accountType: 'ngo', professionalEmail: 'moi@gmail.com', organizationWebsite: 'site' }))
    expect(Object.keys(ngo).sort()).toEqual(['organizationName', 'organizationRole', 'organizationWebsite', 'professionalEmail'])
    expect(ngo.professionalEmail).toMatch(/messageries gratuites/)

    const government = validateProfile(profile({ accountType: 'government', organizationName: 'Ministère', organizationRole: 'Directrice', professionalEmail: 'm.joseph@mjsp.gouv.ht' }))
    expect(Object.keys(government)).toEqual(['organizationKind'])
  })
})

describe('profilePayload', () => {
  it('keeps only the answers of the chosen account type', () => {
    const payload = profilePayload(profile({
      accountType: 'ngo',
      university: 'ignorée',
      organizationName: ' ONG Exemple ',
      organizationRole: 'Coordinatrice',
      professionalEmail: 'M.Joseph@ONG-exemple.org',
    }))
    expect(payload).toEqual({
      account_type: 'ngo',
      full_name: 'Marie Joseph',
      country: 'HT',
      language: 'fr-FR',
      organization: {
        name: 'ONG Exemple',
        kind: 'ngo',
        website: null,
        role: 'Coordinatrice',
        professional_email: 'm.joseph@ong-exemple.org',
        verification: 'pending',
      },
    })
  })
})

describe('safeNext', () => {
  it('only allows internal destinations', () => {
    expect(safeNext('/assistant/c/1')).toBe('/assistant/c/1')
    expect(safeNext('https://evil.example')).toBe('/assistant')
    expect(safeNext('//evil.example')).toBe('/assistant')
    expect(safeNext('/\\evil.example')).toBe('/assistant')
    expect(safeNext(null)).toBe('/assistant')
  })
})
