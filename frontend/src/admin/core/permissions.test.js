import { describe, expect, it } from 'vitest'
import { can, PERMISSIONS, ROLE_PERMISSIONS, ROLES, roleFromUser } from './permissions.js'

describe('roleFromUser', () => {
  it('reads the role from app_metadata', () => {
    expect(roleFromUser({ app_metadata: { role: 'legal_expert' } })).toBe('legal_expert')
  })

  it('never trusts user_metadata, which the user can edit', () => {
    expect(roleFromUser({ user_metadata: { role: 'admin' } })).toBeNull()
    expect(roleFromUser({ app_metadata: {}, user_metadata: { role: 'admin' } })).toBeNull()
  })

  it('rejects unknown roles and anonymous visitors', () => {
    expect(roleFromUser({ app_metadata: { role: 'superuser' } })).toBeNull()
    expect(roleFromUser({ app_metadata: { role: 'constructor' } })).toBeNull()
    expect(roleFromUser(null)).toBeNull()
  })
})

describe('can', () => {
  it('gives the administrator every permission', () => {
    for (const permission of Object.keys(PERMISSIONS)) expect(can('admin', permission)).toBe(true)
  })

  it('denies everything to a missing role', () => {
    expect(can(null, 'dashboard:read')).toBe(false)
    expect(can('unknown', 'dashboard:read')).toBe(false)
  })

  it('keeps production operations away from legal experts', () => {
    for (const permission of ['deployment:run', 'training:run', 'users:write', 'settings:write']) {
      expect(can('legal_expert', permission)).toBe(false)
    }
    expect(can('legal_expert', 'legal:validate')).toBe(true)
  })

  it('only lets administrators manage users, security and settings', () => {
    for (const role of ['ai_engineer', 'data_manager', 'legal_expert']) {
      for (const permission of ['users:write', 'roles:write', 'security:write', 'settings:write']) {
        expect(can(role, permission)).toBe(false)
      }
    }
  })

  it('defines permissions for every role, using declared permissions only', () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual(Object.keys(ROLES).sort())
    for (const permissions of Object.values(ROLE_PERMISSIONS)) {
      for (const permission of permissions) expect(Object.keys(PERMISSIONS)).toContain(permission)
    }
  })
})
