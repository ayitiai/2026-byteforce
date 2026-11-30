import { corporaFromConfig, corporaFromDiscovery } from '../lib/corpora.js'
import { AVAILABLE_CORPORA, USE_MOCKS } from './config.js'
import { apiRequest } from './http.js'

/**
 * GET /api/v1/corpora — discovery of the searchable corpora (README-INTEGRATION.md §4.7).
 * Resolves to { globalAvailable, corpora, source }: `source` is 'server' when
 * the backend answered, 'config' when the deployment configuration is used
 * (simulation, or an endpoint that does not exist yet).
 */
export async function fetchCorpora({ signal } = {}) {
  if (USE_MOCKS) return { ...corporaFromConfig(AVAILABLE_CORPORA), source: 'config' }
  try {
    const body = await apiRequest('/api/v1/corpora', { signal, timeout: 10_000 })
    return { ...corporaFromDiscovery(body), source: 'server' }
  } catch (error) {
    // The discovery endpoint is optional: without it the configuration decides.
    if (error.kind === 'not_found') return { ...corporaFromConfig(AVAILABLE_CORPORA), source: 'config' }
    throw error
  }
}
