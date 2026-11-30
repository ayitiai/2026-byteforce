import { beforeEach, describe, expect, it } from 'vitest'
import { formatDate, formatNumber } from './format.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'

describe('admin locale formatting', () => {
  beforeEach(() => usePreferences.setState({ ...PREFERENCE_DEFAULTS }))

  it('uses the French locale by default', () => {
    expect(formatNumber(1234.5)).toBe(new Intl.NumberFormat('fr-FR').format(1234.5))
    expect(formatDate('2025-05-10T12:00:00.000Z')).toBe(
      new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date('2025-05-10T12:00:00.000Z')),
    )
  })

  it('uses Haitian regional date and number formatting when Creole is selected', () => {
    usePreferences.getState().setPreference('interfaceLanguage', 'ht')
    expect(formatNumber(1234.5)).toBe(new Intl.NumberFormat('fr-HT').format(1234.5))
    expect(formatDate('2025-05-10T12:00:00.000Z')).toBe(
      new Intl.DateTimeFormat('fr-HT', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date('2025-05-10T12:00:00.000Z')),
    )
  })
})
