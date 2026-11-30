import { create } from 'zustand'

const DEFAULT_DURATION = 5000
const timers = new Map()

export const useToasts = create((set, get) => ({
  toasts: [],
  dismiss: (id) => {
    clearTimeout(timers.get(id))
    timers.delete(id)
    set({ toasts: get().toasts.filter((toast) => toast.id !== id) })
  },
}))

/**
 * Shows a transient notification.
 * @param {{ title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'danger', duration?: number }} toast
 */
export function toast({ title, description, tone = 'info', duration = DEFAULT_DURATION }) {
  const id = crypto.randomUUID()
  useToasts.setState(({ toasts }) => ({
    toasts: [...toasts.slice(-3), { id, title, description, tone }],
  }))
  if (duration > 0) {
    timers.set(id, setTimeout(() => useToasts.getState().dismiss(id), duration))
  }
  return id
}
