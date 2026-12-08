import { isAuthConfigured } from '../services/auth.js'
import { USE_MOCKS } from '../services/config.js'
import { useSession } from '../stores/session.store.js'

/**
 * Whether the visitor may ask the assistant. The API answers only signed-in
 * users (AuthGuard on /answers, voice and documents: paid AI services), so a
 * guest is asked to sign in before sending instead of getting a 401 afterwards.
 * Without sign-in configured (local development) or with simulated answers,
 * nothing is gated. `ready` is false until the first session check answers.
 */
export function useAssistantAccess() {
  const user = useSession((state) => state.user)
  const sessionReady = useSession((state) => state.ready)
  if (!isAuthConfigured() || USE_MOCKS) return { ready: true, signInRequired: false }
  return { ready: sessionReady, signInRequired: sessionReady && !user }
}
