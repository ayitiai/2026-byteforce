import { describe, expect, it } from 'vitest'
import { usePreferences } from '../stores/preferences.store.js'
import { answerLanguage, answerLocale, engineSummary, isEngineAvailable } from './engines.js'

describe('engines', () => {
  it('offers only the French and Kreyòl answer languages', () => {
    expect(answerLocale('ht-HT')).toBe('ht-HT')
    expect(answerLocale('en-US')).toBe('fr-FR')
    expect(answerLocale(undefined)).toBe('fr-FR')
    expect(answerLanguage('ht-HT').code).toBe('ht')
  })

  it('knows which engine serves which language', () => {
    expect(isEngineAvailable('rag', 'fr')).toBe(true)
    expect(isEngineAvailable('rag', 'ht')).toBe(true)
    expect(isEngineAvailable('pretrained', 'ht')).toBe(true)
    expect(isEngineAvailable('rag', 'en')).toBe(false)
  })

  it('summarizes the engine and language for badges', () => {
    expect(engineSummary('rag', 'ht')).toBe('Pro · Kreyòl ayisyen')
    expect(engineSummary('pretrained', 'fr')).toBe('Standard · Français')
  })
})

describe('preferences migration', () => {
  it('replaces the former profile and English answers', async () => {
    localStorage.setItem(
      'juripredict.preferences.v1',
      JSON.stringify({ state: { profileId: 'reasoning', responseLanguage: 'en-US', theme: 'dark' }, version: 0 }),
    )
    await usePreferences.persist.rehydrate()
    const state = usePreferences.getState()
    expect(state.engine).toBe('rag')
    expect(state.responseLanguage).toBe('fr-FR')
    expect(state.theme).toBe('dark')
    expect(state).not.toHaveProperty('profileId')
  })
})
