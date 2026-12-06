import { describe, expect, it, vi } from 'vitest'

// A deployment that only offers the RAG engines (VITE_AVAILABLE_ENGINES=rag-fr,rag-ht).
vi.mock('../services/config.js', async (importOriginal) => ({
  ...(await importOriginal()),
  AVAILABLE_ENGINES: ['rag-fr', 'rag-ht'],
}))

const { usePreferences } = await import('../stores/preferences.store.js')
const { chatPreferences } = await import('./useChat.js')

describe('chatPreferences engine', () => {
  it('falls back to Pro when the saved engine is not deployed', () => {
    usePreferences.setState({ engine: 'pretrained', responseLanguage: 'fr-FR' })
    expect(chatPreferences().engine).toBe('rag')
  })

  it('keeps an available engine', () => {
    usePreferences.setState({ engine: 'rag', responseLanguage: 'ht-HT' })
    expect(chatPreferences()).toMatchObject({ engine: 'rag', language: 'ht' })
  })
})
