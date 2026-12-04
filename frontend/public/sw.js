/*
 * JuriPredict service worker: makes the app installable and lets its shell open
 * without a network. It never caches API calls, sign-in, answers or the legal
 * PDFs (public/resources, about 42 MB): legal content always comes from the
 * network, so nothing stale or personal is kept on the device.
 */
const VERSION = 'v1'
const SHELL = `jp-shell-${VERSION}`
const ASSETS = `jp-assets-${VERSION}`
const PRECACHE = ['/', '/manifest.webmanifest', '/logo-icon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== SHELL && key !== ASSETS).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // Same origin only: the API, Supabase and fonts are other origins.
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/resources/') || url.pathname.startsWith('/auth')) return

  // Pages: network first (always the latest version), cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(SHELL).then((cache) => cache.put('/', copy))
          }
          return response
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // Built assets have a content hash in their name: cache first is safe.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then((cached) => cached ?? fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(ASSETS).then((cache) => cache.put(request, copy))
        }
        return response
      })),
    )
  }
})
