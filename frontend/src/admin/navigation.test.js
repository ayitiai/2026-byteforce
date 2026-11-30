import { describe, expect, it } from 'vitest'
import { can, PERMISSIONS } from './core/permissions.js'
import { ADMIN_ROUTES, visibleSections } from './navigation.js'

const labelsFor = (role) =>
  visibleSections((permission) => can(role, permission)).flatMap(({ items }) => items.map(({ label }) => label))

describe('Control Center navigation', () => {
  it('protects every route with a declared permission', () => {
    for (const { permission } of ADMIN_ROUTES) expect(Object.keys(PERMISSIONS)).toContain(permission)
  })

  it('has unique paths', () => {
    const paths = ADMIN_ROUTES.map(({ path }) => path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('points every route to an exported page', { timeout: 30_000 }, async () => {
    for (const { path, load, page } of ADMIN_ROUTES) {
      expect(typeof (await load())[page], `/admin/${path}`).toBe('function')
    }
  })

  it('shows each role only its sections', () => {
    expect(labelsFor('admin')).toContain('Utilisateurs')
    expect(labelsFor('ai_engineer')).toContain('Entraînement')
    expect(labelsFor('ai_engineer')).not.toContain('Utilisateurs')
    expect(labelsFor('legal_expert')).toContain('Validation juridique')
    expect(labelsFor('legal_expert')).not.toContain('Déploiement')
    expect(labelsFor(null)).toEqual([])
  })

  it('keeps detail pages out of the sidebar', () => {
    const sections = visibleSections(() => true)
    expect(sections.flatMap(({ items }) => items).every(({ label }) => label)).toBe(true)
  })
})
