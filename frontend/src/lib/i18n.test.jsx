import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import LanguageSelect from '../components/ui/LanguageSelect.jsx'
import { loadHt, normalizeInterfaceLanguage, translate, useT } from './i18n.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../stores/preferences.store.js'

function TranslationProbe() {
  const t = useT()
  return (
    <>
      <LanguageSelect />
      <p>{t('Recherche juridique')}</p>
      <p>{t('Texte juridique officiel non traduit')}</p>
    </>
  )
}

beforeAll(async () => {
  // The Creole dictionary is a lazy chunk; load it once for the direct calls below.
  await loadHt()
})

describe('interface localization', () => {
  beforeEach(() => {
    localStorage.clear()
    usePreferences.setState({ ...PREFERENCE_DEFAULTS })
  })

  it('keeps French as the default interface language', () => {
    render(<TranslationProbe />)

    expect(screen.getByRole('combobox', { name: 'Langue de l’interface' })).toHaveValue('fr')
    expect(screen.getByText('Recherche juridique')).toBeInTheDocument()
  })

  it('switches the UI to Haitian Creole and persists the preference', async () => {
    render(<TranslationProbe />)

    fireEvent.change(screen.getByRole('combobox', { name: 'Langue de l’interface' }), {
      target: { value: 'ht' },
    })

    expect(await screen.findByText('Rechèch legal')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('juripredict.preferences.v1')).state.interfaceLanguage).toBe('ht')
  })

  it('leaves legal source text unchanged when no approved translation exists', () => {
    usePreferences.getState().setPreference('interfaceLanguage', 'ht')
    render(<TranslationProbe />)

    expect(screen.getByText('Texte juridique officiel non traduit')).toBeInTheDocument()
  })

  it('interpolates dynamic labels in both interface languages', () => {
    expect(translate('Archivées ({count})', 'fr', { count: 3 })).toBe('Archivées (3)')
    expect(translate('Archivées ({count})', 'ht', { count: 3 })).toBe('Sa ki achive yo (3)')
  })

  it('falls back to French for an invalid stored interface language', async () => {
    usePreferences.setState({ ...PREFERENCE_DEFAULTS, interfaceLanguage: 'en' })
    render(<TranslationProbe />)

    expect(screen.getByRole('combobox', { name: 'Langue de l’interface' })).toHaveValue('fr')
    await waitFor(() => expect(usePreferences.getState().interfaceLanguage).toBe('fr'))
    expect(JSON.parse(localStorage.getItem('juripredict.preferences.v1')).state.interfaceLanguage).toBe('fr')
    expect(normalizeInterfaceLanguage('en')).toBe('fr')
  })
})

describe('API error messages', () => {
  it('translates the sentence and keeps the status code and server detail', async () => {
    const { translateError } = await import('./i18n.js')
    const ht = (text, values) => translate(text, 'ht', values)
    expect(translateError(ht, 'Le service est momentanément indisponible. Réessayez dans un instant. (erreur 503)')).toBe('Sèvis la pa disponib pou kounye a. Eseye ankò nan yon ti moman. (erè 503)')
    expect(translateError(ht, 'La demande n’a pas pu être traitée. (erreur 422) Question vide.')).toBe('Nou pa t kapab trete demann lan. (erè 422) Question vide.')
    expect(translateError(ht, 'Tous les textes')).toBe('Tout tèks yo')
  })
})
