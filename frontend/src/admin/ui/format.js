import { usePreferences } from '../../stores/preferences.store.js'

const interfaceLocale = () => usePreferences.getState().interfaceLanguage === 'ht' ? 'fr-HT' : 'fr-FR'

export const formatDate = (value) =>
  value ? new Intl.DateTimeFormat(interfaceLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

export const formatNumber = (value) => new Intl.NumberFormat(interfaceLocale()).format(value)
