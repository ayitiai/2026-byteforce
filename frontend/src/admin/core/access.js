import { create } from 'zustand'
import { isAuthConfigured } from '../../services/auth.js'
import { ADMIN_REQUIRE_MFA } from '../../services/config.js'
import { useSession } from '../../stores/session.store.js'
import { can, roleFromUser } from './permissions.js'

// Local development without Supabase only. A production build never reaches
// this path, so it cannot open the Control Center.
export function isDemoAccess() {
  return import.meta.env.DEV && !isAuthConfigured()
}

export const useDemoRole = create((set) => ({
  role: 'admin',
  setRole: (role) => set({ role }),
}))

export function requiresMfa() {
  return ADMIN_REQUIRE_MFA && !isDemoAccess()
}

export function useAdminAccess() {
  const user = useSession((state) => state.user)
  const ready = useSession((state) => state.ready)
  const demoRole = useDemoRole((state) => state.role)
  const demo = isDemoAccess()
  const role = demo ? demoRole : roleFromUser(user)
  return {
    demo,
    ready: demo || ready,
    user,
    role,
    can: (permission) => can(role, permission),
  }
}
