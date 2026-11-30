import { expect, test } from '@playwright/test'

// Runs against the real API client (VITE_USE_MOCKS=false): every admin request
// is answered here. Access itself is the local demo access, without Supabase.
const list = (items) => ({ items, total: items.length, page: 1, pageSize: 10 })

async function mockAdminApi(page, handler = () => undefined) {
  const calls = []
  await page.route('**/api/v1/admin/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace('/api/v1/admin/', '')
    calls.push({ method: request.method(), path, search: url.search, body: request.postDataJSON() })
    const answer = handler({ method: request.method(), path, search: url.search }) ?? { body: list([]) }
    await route.fulfill({ status: answer.status ?? 200, json: answer.body })
  })
  return calls
}

const visible = (locator) => locator.filter({ visible: true }).first()

test('switches and remembers the Control Center color theme', async ({ page }) => {
  await page.goto('/admin')
  const root = page.locator('[data-theme="admin"], [data-theme="admin-light"]')
  const initialTheme = await root.getAttribute('data-theme')
  const toggle = page.getByRole('button', { name: /Basculer vers le thème/ })
  await toggle.click()
  await expect(root).toHaveAttribute('data-theme', initialTheme === 'admin' ? 'admin-light' : 'admin')
  const selectedTheme = await root.getAttribute('data-theme')
  await page.reload()
  await expect(page.locator(`[data-theme="${selectedTheme}"]`)).toBeVisible()
})

test('lists users from the API and sends the search to it, without a demo banner', async ({ page }) => {
  const calls = await mockAdminApi(page, ({ path, search }) => {
    if (path === 'users') {
      return { body: list(search.includes('search=') ? [] : [{ id: 'u1', name: 'Personne Test', email: 't@exemple.org', role: 'admin', status: 'active' }]) }
    }
  })
  await page.goto('/admin/users')

  await expect(visible(page.getByText('Personne Test'))).toBeVisible()
  await expect(page.getByText(/Données de démonstration/)).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Statut' }).selectOption('suspended')
  expect(calls.some(({ path, search }) => path === 'users' && search.includes('status=suspended'))).toBe(true)

  await page.getByRole('searchbox').fill('zzz')
  await expect(page.getByText('Personne Test').filter({ visible: true })).toHaveCount(0)
  expect(calls.some(({ path, search }) => path === 'users' && search.includes('search=zzz'))).toBe(true)
})

test('shows an explicit error when the API fails, and retries', async ({ page }) => {
  let healthy = false
  await mockAdminApi(page, () => (healthy ? undefined : { status: 500, body: {} }))
  await page.goto('/admin/users')

  const error = page.getByRole('alert')
  await expect(error).toContainText('Erreur du serveur (500)')
  healthy = true
  await error.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a missing training API stays blocked and never reports a completed request', async ({ page }) => {
  const calls = await mockAdminApi(page, () => ({ status: 404, body: { message: 'Not Found' } }))
  await page.goto('/admin/ai/training')

  await expect(page.getByRole('alert')).toBeVisible()
  expect(calls.some(({ method, path }) => method === 'GET' && path === 'training-jobs')).toBe(true)
  expect(calls.some(({ method, path }) => method === 'POST' && path === 'training-jobs')).toBe(false)
  await expect(page.getByText(/envoy/)).toHaveCount(0)
})

test('a missing deployment API does not present a fabricated rollout or rollback', async ({ page }) => {
  const calls = await mockAdminApi(page, () => ({ status: 404, body: { message: 'Not Found' } }))
  await page.goto('/admin/ai/deployment')

  await expect(page.getByRole('alert')).toBeVisible()
  expect(calls.some(({ method, path }) => method === 'GET' && path === 'deployments')).toBe(true)
  expect(calls.some(({ method }) => method === 'POST')).toBe(false)
  await expect(page.getByRole('button', { name: 'Restaurer' })).toHaveCount(0)
})

test('a restricted role cannot access admin pages; unavailable user mutations stay hidden', async ({ page }) => {
  await mockAdminApi(page)
  await page.goto('/admin/users')
  await expect(page.getByRole('heading', { name: 'Utilisateurs', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Inviter un utilisateur' })).toHaveCount(0)

  await page.getByLabel('Rôle simulé').selectOption('legal_expert')

  await expect(page.getByText('Votre rôle ne donne pas accès à cette page.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Inviter un utilisateur' })).toHaveCount(0)
  await expect(page.locator('aside').getByText('Utilisateurs')).toHaveCount(0)
  await expect(page.locator('aside').getByText('Validation juridique')).toHaveCount(1)
})

test('the shell never scrolls the window, and the mobile drawer opens and closes', async ({ page, isMobile }) => {
  await mockAdminApi(page)
  await page.goto('/admin/security/audit')
  // Admin feature pages are lazy-loaded; allow a cold Vite transform under parallel E2E load.
  await expect(page.getByRole('heading', { name: 'Journaux d’audit', level: 1 })).toBeVisible({ timeout: 15_000 })

  const size = await page.evaluate(() => ({
    height: document.documentElement.scrollHeight - innerHeight,
    width: document.documentElement.scrollWidth - innerWidth,
  }))
  expect(size.height).toBeLessThanOrEqual(1)
  expect(size.width).toBeLessThanOrEqual(1)

  if (isMobile) {
    await page.getByRole('button', { name: 'Ouvrir la navigation' }).click()
    await page.getByRole('link', { name: 'Sessions' }).click()
    await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Fermer la navigation' })).not.toBeInViewport()
  }
})

test('unknown Control Center paths show a not-found state', async ({ page }) => {
  await mockAdminApi(page)
  await page.goto('/admin/inconnu')
  await expect(page.getByText('Page introuvable')).toBeVisible()
})
