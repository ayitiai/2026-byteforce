import { create } from 'zustand'

/**
 * Installable app (PWA): service worker registration, install prompt and
 * connectivity. The service worker (public/sw.js) only runs in a production
 * build, so the Vite dev server is never served stale modules.
 *
 * Installation needs HTTPS (or localhost): on a phone, the app must be served
 * from its deployed address, not from the laptop's dev server.
 */

function isStandalone() {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function isIos() {
  if (typeof navigator === 'undefined') return false
  // iPadOS reports itself as a Mac with touch support.
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export const usePwa = create(() => ({
  // Deferred `beforeinstallprompt` event (Chrome, Edge, Samsung Internet).
  promptEvent: null,
  installed: isStandalone(),
  // Safari on iOS has no install prompt: the user adds the app from the Share menu.
  iosManual: isIos() && !isStandalone(),
  online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
}))

/** 'prompt' | 'ios' | null — what the install control should offer. */
export function installMode({ promptEvent, installed, iosManual }) {
  if (installed) return null
  if (promptEvent) return 'prompt'
  if (iosManual) return 'ios'
  return null
}

/** Shows the browser's install dialog. Resolves to true when accepted. */
export async function promptInstall() {
  const { promptEvent } = usePwa.getState()
  if (!promptEvent) return false
  usePwa.setState({ promptEvent: null }) // an event can only be used once
  promptEvent.prompt()
  const { outcome } = await promptEvent.userChoice
  if (outcome === 'accepted') usePwa.setState({ installed: true })
  return outcome === 'accepted'
}

export function setupPwa({ production = import.meta.env.PROD } = {}) {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // offer it from our own button instead of the mini-infobar
    usePwa.setState({ promptEvent: event })
  })
  window.addEventListener('appinstalled', () => usePwa.setState({ installed: true, promptEvent: null, iosManual: false }))
  window.addEventListener('online', () => usePwa.setState({ online: true }))
  window.addEventListener('offline', () => usePwa.setState({ online: false }))
  if (production && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Service worker non enregistré.', error))
    })
  }
}
