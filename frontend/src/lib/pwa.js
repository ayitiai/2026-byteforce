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

// Browsers inside other apps (Facebook, Instagram, WhatsApp…) cannot install a site.
const IN_APP = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i

/** 'ios-safari' | 'ios-other' | 'android' | 'in-app' | null: which manual steps fit this browser. */
export function installGuide(userAgent = navigator.userAgent, ios = isIos()) {
  const android = /android/i.test(userAgent)
  if ((ios || android) && IN_APP.test(userAgent)) return 'in-app'
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent) ? 'ios-other' : 'ios-safari'
  return android ? 'android' : null
}

export const usePwa = create(() => ({
  // Deferred `beforeinstallprompt` event (Chrome, Edge, Samsung Internet).
  promptEvent: null,
  installed: isStandalone(),
  // Opened from the home screen: the app's own navigation replaces the website's.
  standalone: isStandalone(),
  // Safari on iOS has no install prompt: the user adds the app from the Share menu.
  iosManual: isIos() && !isStandalone(),
  // Manual steps where the browser gives no install button (yet).
  guide: typeof navigator === 'undefined' ? null : installGuide(),
  online: typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  // A new version is installed and waiting; it only takes over when the user asks.
  updateReady: false,
  // The connection has just come back: shown for a few seconds.
  backOnline: false,
}))

// The waiting service worker lives outside the store: it is not serializable state.
let waitingWorker = null
let reloadRequested = false
const BACK_ONLINE_MS = 5000
const UPDATE_CHECK_INTERVAL = 30 * 60 * 1000

function markUpdateReady(worker) {
  waitingWorker = worker
  // A newly found version has not been requested yet.
  reloadRequested = false
  usePwa.setState({ updateReady: true })
}

/**
 * Watches a registration for a new version. A worker that installs while another
 * one controls the page is an update; the very first install is not.
 */
export function trackUpdates(registration, container = navigator.serviceWorker, reload = () => window.location.reload()) {
  if (registration.waiting && container.controller) markUpdateReady(registration.waiting)
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    if (!worker) return
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && container.controller) markUpdateReady(worker)
    })
  })
  // Reload only the tab that asked for the update, and only once: other tabs keep
  // their page (and any answer being written) and see the update notice instead.
  container.addEventListener('controllerchange', () => {
    if (!reloadRequested) return
    reloadRequested = false
    reload()
  })
}

/** Activates the waiting version, then reloads this tab. Returns false when there is none. */
export function applyUpdate() {
  if (!waitingWorker) return false
  reloadRequested = true
  waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  usePwa.setState({ updateReady: false })
  return true
}

/** Hides the notice for this page load; the new version still applies on the next visit. */
export function dismissUpdate() {
  usePwa.setState({ updateReady: false })
}

/** 'prompt' | 'ios' | 'manual' | null — what the install control should offer. */
export function installMode({ promptEvent, installed, iosManual, guide }) {
  if (installed) return null
  if (promptEvent) return 'prompt'
  if (iosManual) return 'ios'
  if (guide) return 'manual'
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
  let backOnlineTimer
  window.addEventListener('online', () => {
    usePwa.setState(({ online, backOnline }) => ({ online: true, backOnline: backOnline || !online }))
    clearTimeout(backOnlineTimer)
    backOnlineTimer = setTimeout(() => usePwa.setState({ backOnline: false }), BACK_ONLINE_MS)
  })
  window.addEventListener('offline', () => usePwa.setState({ online: false, backOnline: false }))
  if (production && 'serviceWorker' in navigator) {
    const register = () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          trackUpdates(registration)
          // Long-lived tabs (an installed app is rarely reloaded) look for a new
          // version when they come back to the foreground, at most every 30 min.
          let lastCheck = Date.now()
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'visible' || Date.now() - lastCheck < UPDATE_CHECK_INTERVAL) return
            lastCheck = Date.now()
            registration.update().catch(() => {})
          })
        })
        .catch((error) => console.warn('Service worker non enregistré.', error?.message))
    }
    // After the first load so it never competes with the page itself.
    if (document.readyState === 'complete') register()
    else window.addEventListener('load', register, { once: true })
  }
}
