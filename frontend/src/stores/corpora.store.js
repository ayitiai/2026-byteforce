import { create } from 'zustand'
import { corporaFromConfig } from '../lib/corpora.js'
import { AVAILABLE_CORPORA } from '../services/config.js'
import { fetchCorpora } from '../services/corpora.js'

/**
 * Searchable corpora (transient). Starts from the deployment configuration and
 * is replaced by the discovery endpoint when it answers. When discovery fails,
 * the configuration is kept and `error` explains why availability is unconfirmed.
 */
export const useCorpora = create((set, get) => ({
  ...corporaFromConfig(AVAILABLE_CORPORA),
  source: 'config',
  status: 'idle',
  error: '',

  load: async ({ force = false } = {}) => {
    if (!force && (get().status === 'loading' || get().status === 'ready')) return
    set({ status: 'loading', error: '' })
    try {
      const result = await fetchCorpora()
      set({ ...result, status: 'ready', error: '' })
    } catch (error) {
      console.warn('Découverte des corpus impossible ; la configuration est utilisée.', error)
      set({ ...corporaFromConfig(AVAILABLE_CORPORA), source: 'config', status: 'error', error: error.message })
    }
  },
}))
