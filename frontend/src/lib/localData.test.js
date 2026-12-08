import { beforeEach, describe, expect, it } from 'vitest'
import { PREFERENCE_DEFAULTS, usePreferences } from '../stores/preferences.store.js'
import { useConversations } from '../stores/conversations.store.js'
import { useLibrary } from '../stores/library.store.js'
import { LOCAL_KEYS, OWNER_KEY, claimLocalDataFor, clearAllLocalData, purgePersonalData, resetPreferences } from './localData.js'

function seed() {
  localStorage.setItem(LOCAL_KEYS.conversations, JSON.stringify([{ id: 'c1' }]))
  localStorage.setItem(LOCAL_KEYS.library, JSON.stringify({ state: { items: [{ key: 'a' }] } }))
  localStorage.setItem(LOCAL_KEYS.preferences, JSON.stringify({ state: { theme: 'dark' } }))
  localStorage.setItem(LOCAL_KEYS.legacySettings, JSON.stringify({ theme: 'dark' }))
  sessionStorage.setItem('juripredict.pendingProfile', JSON.stringify({ account_type: 'student' }))
  useConversations.setState({
    conversations: [{ id: 'c1', title: 'Question', messages: [] }],
    pending: { c1: true },
    errors: {},
    errorKinds: {},
  })
  useLibrary.setState({ items: [{ key: 'a', title: 'Texte' }] })
  usePreferences.setState({ theme: 'dark', interfaceLanguage: 'ht' })
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  useConversations.setState({ conversations: [], pending: {}, errors: {}, errorKinds: {}, loadError: '' })
  useLibrary.setState({ items: [] })
  usePreferences.setState({ ...PREFERENCE_DEFAULTS })
})

describe('local data policy', () => {
  it('purges conversations, library and pending profile on sign-out', () => {
    seed()

    purgePersonalData()

    expect(useConversations.getState().conversations).toEqual([])
    expect(useLibrary.getState().items).toEqual([])
    expect(localStorage.getItem(LOCAL_KEYS.conversations)).toBeNull()
    expect(localStorage.getItem(LOCAL_KEYS.library)).toBeNull()
    expect(sessionStorage.getItem('juripredict.pendingProfile')).toBeNull()
  })

  it('keeps display preferences when only the session data is purged', () => {
    seed()

    purgePersonalData()

    expect(usePreferences.getState().theme).toBe('dark')
    expect(usePreferences.getState().interfaceLanguage).toBe('ht')
  })

  it('resets preferences to their defaults and drops the legacy settings key', () => {
    seed()

    resetPreferences()

    expect(usePreferences.getState().theme).toBe(PREFERENCE_DEFAULTS.theme)
    expect(usePreferences.getState().interfaceLanguage).toBe('fr')
    expect(localStorage.getItem(LOCAL_KEYS.legacySettings)).toBeNull()
  })

  it('erases every local key when all data is cleared', () => {
    seed()

    clearAllLocalData()

    for (const key of Object.values(LOCAL_KEYS)) {
      expect(localStorage.getItem(key), key).toBeNull()
    }
    expect(sessionStorage.getItem('juripredict.pendingProfile')).toBeNull()
    expect(useConversations.getState().conversations).toEqual([])
    expect(useLibrary.getState().items).toEqual([])
    expect(usePreferences.getState().theme).toBe(PREFERENCE_DEFAULTS.theme)
  })
})

describe('local data owner (shared device)', () => {
  it('erases conversations and the library when another account signs in', () => {
    seed()
    claimLocalDataFor('user-a')
    claimLocalDataFor('user-b')
    expect(useConversations.getState().conversations).toEqual([])
    expect(useLibrary.getState().items).toEqual([])
    expect(localStorage.getItem(LOCAL_KEYS.conversations)).toBeNull()
    expect(localStorage.getItem(OWNER_KEY)).toBe('user-b')
    // Preferences are not personal legal data: they stay.
    expect(usePreferences.getState().theme).toBe('dark')
  })

  it('keeps the data when the same account signs in again', () => {
    seed()
    claimLocalDataFor('user-a')
    claimLocalDataFor('user-a')
    expect(useConversations.getState().conversations).toHaveLength(1)
    expect(localStorage.getItem(LOCAL_KEYS.conversations)).not.toBeNull()
  })

  it('records the first owner without erasing existing data, and ignores a missing id', () => {
    seed()
    claimLocalDataFor(undefined)
    expect(localStorage.getItem(OWNER_KEY)).toBeNull()
    claimLocalDataFor('user-a')
    expect(useConversations.getState().conversations).toHaveLength(1)
    expect(localStorage.getItem(OWNER_KEY)).toBe('user-a')
  })

  it('is forgotten with the rest of the local data', () => {
    claimLocalDataFor('user-a')
    clearAllLocalData()
    expect(localStorage.getItem(OWNER_KEY)).toBeNull()
  })
})
