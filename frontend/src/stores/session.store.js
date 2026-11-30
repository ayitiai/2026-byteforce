import { create } from 'zustand'

// Signed-in user, fed by services/auth.js watchSession(). null = guest.
// Credentials and tokens are managed by Supabase, never stored here.
export const useSession = create((set) => ({
  user: null,
  // false until the first session check has answered.
  ready: false,
  setUser: (user) => set({ user, ready: true }),
}))

export function displayName(user) {
  const profile = user?.user_metadata?.profile
  return profile?.full_name || user?.user_metadata?.full_name || user?.email || ''
}
