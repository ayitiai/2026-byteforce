/*
 * JuriPredict service worker: makes the app installable and lets its shell open
 * without a network.
 *
 * Privacy rule: it never caches API calls, sign-in, answers, conversations or
 * the legal PDFs (public/resources, about 42 MB). Legal content always comes
 * from the network, so nothing stale or personal is kept in Cache Storage.
 *
 * BUILD_VERSION and PRECACHE_ASSETS are filled in by the `serviceWorkerBuild`
 * plugin in vite.config.js (hashed entry chunks of this build). Left as-is, the
 * file still works: it precaches only the shell below.
 */
const BUILD_VERSION = 'dev' /* __BUILD_VERSION__ */
const PRECACHE_ASSETS = [] /* __PRECACHE_ASSETS__ */

const PREFIX = 'jp-'
const SHELL = `${PREFIX}shell-${BUILD_VERSION}`
const ASSETS = `${PREFIX}assets-${BUILD_VERSION}`
const OFFLINE_PAGE = '/offline.html'
const SHELL_FILES = ['/', OFFLINE_PAGE, '/manifest.webmanifest', '/logo-icon.svg', '/icons/icon-192.png', '/icons/icon-512.png']
// Network paths that must never be stored: API, sign-in callbacks, legal PDFs.
const NETWORK_ONLY = /^\/(api|auth|resources)(\/|$)/
const STATIC_ASSET = /^\/(assets|icons|brand)\/|^\/[\w.-]+\.(svg|png|webp|jfif|webmanifest)$/
// A path with a file extension (/offline.html) is a file, never the app shell.
const FILE_PATH = /\.[a-z0-9]+$/i
const NAVIGATION_TIMEOUT_MS = 6000

self.addEventListener('install', (event) => {
  // No skipWaiting() here: a new version waits until the user accepts the update
  // (src/lib/pwa.js), so an open conversation is never swapped under their feet.
  event.waitUntil(
    Promise.all([
      caches.open(SHELL).then((cache) => cache.addAll(SHELL_FILES)),
      caches.open(ASSETS).then((cache) => cache.addAll(PRECACHE_ASSETS)),
    ]),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(PREFIX) && key !== SHELL && key !== ASSETS)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

const isHtml = (response) => (response.headers.get('content-type') ?? '').includes('text/html')

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

async function cachedShell() {
  const cache = await caches.open(SHELL)
  return (await cache.match('/')) ?? (await cache.match(OFFLINE_PAGE)) ?? Response.error()
}

// Pages: network first, so a deploy is picked up at once. The SPA shell is the
// same index.html for every route and holds no user data, so it can be kept.
async function handleNavigation(request) {
  const network = fetch(request)
  try {
    // Wait longer for the network when there is nothing to fall back to.
    const hasShell = Boolean(await caches.match('/', { cacheName: SHELL }))
    const response = hasShell ? await withTimeout(network, NAVIGATION_TIMEOUT_MS) : await network
    if (response.ok && isHtml(response) && !response.redirected && !FILE_PATH.test(new URL(request.url).pathname)) {
      const copy = response.clone()
      caches.open(SHELL).then((cache) => cache.put('/', copy))
    }
    return response
  } catch {
    return cachedShell()
  }
}

// Sign-in and legal PDFs: network only, nothing stored; the offline page replaces
// the browser's error when there is no connection.
async function handlePrivateNavigation(request) {
  try {
    return await fetch(request)
  } catch {
    return (await caches.match(OFFLINE_PAGE)) ?? Response.error()
  }
}

// Built assets carry a content hash in their name: cache first is safe. An HTML
// answer for a script means the file no longer exists on the server (the host
// rewrites unknown paths to index.html); it is returned but never stored.
async function handleAsset(request) {
  // ignoreVary: module scripts are requested with an Origin header that the
  // precache requests did not send; servers answer `Vary: Origin`. A hashed file
  // has one content whatever the requester, so the header must not split it.
  const cached = await caches.match(request, { ignoreVary: true })
  if (cached) return cached
  const response = await fetch(request)
  if (response.ok && !isHtml(response)) {
    const copy = response.clone()
    caches.open(ASSETS).then((cache) => cache.put(request, copy))
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  // Anything carrying credentials is personal: straight to the network.
  if (request.headers.has('authorization')) return
  const url = new URL(request.url)
  // Same origin only: the API, Supabase and fonts are other origins.
  if (url.origin !== self.location.origin) return
  if (NETWORK_ONLY.test(url.pathname)) {
    // Pages only: the embedded PDF reader and API calls are left to the browser.
    if (request.mode === 'navigate' && request.destination === 'document') event.respondWith(handlePrivateNavigation(request))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request))
    return
  }
  if (STATIC_ASSET.test(url.pathname)) event.respondWith(handleAsset(request))
})
