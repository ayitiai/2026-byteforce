import { expect, test } from '@playwright/test'

// Production-build checks of the installable app (public/sw.js, src/lib/pwa.js).

async function waitForServiceWorker(page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }))
    }
  })
}

async function cachedPaths(page) {
  return page.evaluate(async () => {
    const paths = []
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      for (const request of await cache.keys()) paths.push(new URL(request.url).pathname)
    }
    return paths
  })
}

test.beforeEach(async ({ page }) => {
  // No backend in these tests: API calls fail fast, as they would offline.
  await page.route('https://api.juripredict.invalid/**', (route) => route.abort())
})

test('the manifest is valid and every icon it lists exists with its declared size', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const response = await request.get(href)
  expect(response.ok()).toBe(true)
  const manifest = await response.json()
  expect(manifest).toMatchObject({ name: expect.any(String), short_name: expect.any(String), display: 'standalone' })
  expect(manifest.start_url.startsWith('/')).toBe(true)
  const sizes = manifest.icons.map((icon) => icon.sizes)
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
  expect(manifest.icons.some((icon) => icon.purpose?.includes('maskable'))).toBe(true)
  for (const icon of manifest.icons) {
    const iconResponse = await request.get(icon.src)
    expect(iconResponse.ok(), icon.src).toBe(true)
    if (icon.type === 'image/png') {
      const bytes = await iconResponse.body()
      const size = `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`
      expect(size, icon.src).toBe(icon.sizes)
    }
  }
})

test('after one visit, the assistant opens offline with an honest offline notice', async ({ page, context }) => {
  await page.goto('/assistant')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('textbox').first()).toBeVisible()
  await expect(page.getByText('Vous êtes hors ligne', { exact: false }).first()).toBeVisible()
})

test('a page never opened before shows a recoverable offline message, not a blank screen', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  await page.goto('/a-propos')
  await expect(page.getByRole('heading', { name: /pas encore disponible hors ligne|hors ligne/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /Réessayer/ })).toBeVisible()
})

test('opening the offline page online never replaces the app shell', async ({ page, context }) => {
  await page.goto('/assistant')
  await waitForServiceWorker(page)
  await page.goto('/offline.html')
  await context.setOffline(true)
  await page.goto('/assistant')
  await expect(page.getByRole('textbox').first()).toBeVisible()
})

test('offline, sign-in and legal PDFs show the offline page, not a browser error', async ({ page, context }) => {
  await page.goto('/assistant')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  for (const path of ['/auth/callback', '/resources/legal/inconnu.pdf']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Vous êtes hors ligne' })).toBeVisible()
  }
})

test('the four main sections open offline after one visit', async ({ page, context }) => {
  await page.goto('/assistant')
  await waitForServiceWorker(page)
  await context.setOffline(true)
  for (const path of ['/base-juridique', '/ressources', '/bibliotheque', '/assistant']) {
    await page.goto(path)
    await expect(page.locator('h1:visible').first()).not.toContainText('hors ligne')
  }
})

test('offline, each page opens with its own HTML, never the one of the last page visited', async ({ page, context }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  // A prerendered public page, then an app route (app.html): each keeps its own entry.
  await page.goto('/a-propos')
  await expect(page.locator('h1')).toBeVisible()
  await page.goto('/assistant')
  await expect(page.getByLabel('Votre question juridique')).toBeVisible()
  await expect.poll(() => cachedPaths(page)).toEqual(expect.arrayContaining(['/', '/a-propos', '/app.html']))
  await context.setOffline(true)
  await page.goto('/')
  await expect(page.locator('h1')).toContainText('Le droit haïtien')
  await expect(page).toHaveTitle(/JuriPredict/)
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://juripredictai.com/')
  await page.goto('/assistant')
  await expect(page.getByLabel('Votre question juridique')).toBeVisible()
  await page.goto('/a-propos')
  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://juripredictai.com/a-propos')
})

test('a question being typed survives a reload', async ({ page }) => {
  await page.goto('/assistant')
  await page.getByLabel('Votre question juridique').fill('Quelles sont les peines')
  await page.reload()
  await expect(page.getByLabel('Votre question juridique')).toHaveValue('Quelles sont les peines')
})

test('the offline page is available when no app shell is cached', async ({ page }) => {
  await page.goto('/')
  await waitForServiceWorker(page)
  expect(await cachedPaths(page)).toContain('/offline.html')
  const html = await page.evaluate(async () => (await caches.match('/offline.html'))?.text())
  expect(html).toContain('hors ligne')
})

test('API calls, legal PDFs and sign-in are never stored in Cache Storage', async ({ page }) => {
  await page.goto('/assistant')
  await waitForServiceWorker(page)
  // Same-origin requests on the excluded paths go to the network only.
  await page.evaluate(() =>
    Promise.allSettled([
      fetch('/api/v1/answers', { method: 'GET' }),
      fetch('/api/v1/conversations', { headers: { Authorization: 'Bearer test' } }),
      fetch('/auth/callback'),
    ]),
  )
  const paths = await cachedPaths(page)
  expect(paths.filter((path) => /^\/(api|auth|resources)\b/.test(path))).toEqual([])
  // Only the shell, static assets, the offline page and public pages (static HTML) are kept.
  const PUBLIC_PAGE = /^\/(ressources|a-propos|methodologie|avertissement-juridique|support)(\/|$)/
  expect(paths.every((path) => path === '/' || PUBLIC_PAGE.test(path) || /^\/(assets|icons|brand)\/|^\/[\w.-]+\.(svg|webmanifest|html|png)$/.test(path))).toBe(true)
})
