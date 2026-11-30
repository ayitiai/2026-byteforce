import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { LOCAL_KEYS } from '../../lib/localData.js'
import { useConversations } from '../../stores/conversations.store.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'
import { useUi } from '../../stores/ui.store.js'
import SettingsDialog from './SettingsDialog.jsx'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  usePreferences.setState({ ...PREFERENCE_DEFAULTS })
  useConversations.setState({ conversations: [], pending: {}, errors: {}, errorKinds: {}, loadError: '' })
  useUi.setState({ settingsOpen: true, settingsTab: 'data' })
})

describe('SettingsDialog data tab', () => {
  it('erases conversations, library, preferences and the pending profile after confirmation', async () => {
    const user = userEvent.setup()
    localStorage.setItem(LOCAL_KEYS.conversations, JSON.stringify([{ id: 'c1' }]))
    localStorage.setItem(LOCAL_KEYS.preferences, JSON.stringify({ state: { theme: 'dark' } }))
    sessionStorage.setItem('juripredict.pendingProfile', '{}')
    useConversations.setState({ conversations: [{ id: 'c1', title: 'Question', messages: [] }] })
    usePreferences.setState({ theme: 'dark' })

    render(
      <MemoryRouter>
        <SettingsDialog />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /Tout effacer/ }))
    const confirm = screen.getByRole('dialog', { name: 'Effacer toutes vos données locales ?' })

    await user.click(within(confirm).getByRole('button', { name: 'Tout effacer' }))

    expect(useConversations.getState().conversations).toEqual([])
    expect(usePreferences.getState().theme).toBe(PREFERENCE_DEFAULTS.theme)
    for (const key of Object.values(LOCAL_KEYS)) {
      expect(localStorage.getItem(key), key).toBeNull()
    }
    expect(sessionStorage.getItem('juripredict.pendingProfile')).toBeNull()
  })
})
