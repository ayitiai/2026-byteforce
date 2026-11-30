import { expect, test } from '@playwright/test'

const backendOrigin = process.env.PHASE3_API_ORIGIN
const backendStopped = process.env.PHASE3_TEST_STOPPED_BACKEND === 'true'
const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])
if (backendOrigin) {
  let origin
  try { origin = new URL(backendOrigin) } catch { throw new Error('PHASE3_API_ORIGIN must be a valid isolated loopback HTTP origin.') }
  if (origin.protocol !== 'http:' || !loopbackHosts.has(origin.hostname.toLowerCase()) || origin.username || origin.password || origin.search || origin.hash) {
    throw new Error('PHASE3_API_ORIGIN must use an isolated loopback HTTP origin; production and remote hosts are forbidden in E2E tests.')
  }
}

test('Phase 3: real browser requests reach the local backend and preserve API contracts', async ({ page }) => {
  test.skip(!backendOrigin, 'Set PHASE3_API_ORIGIN to run against an isolated local backend.')
  await page.goto('/')

  const result = await page.evaluate(async (origin) => {
    const jsonPost = async (path, body) => {
      const response = await fetch(`${origin}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      return { status: response.status, body: await response.json() }
    }

    const search = await jsonPost('/api/v1/search', { query: 'phase3browserliteral' })
    const absent = await jsonPost('/api/v1/search', { query: 'phase3 browser no matching words' })
    const validArticle = await fetch(`${origin}/api/v1/articles/a2000000-0000-4000-8000-000000000001`)
    const pendingArticle = await fetch(`${origin}/api/v1/articles/a2000000-0000-4000-8000-000000000002`)
    const analyze = await jsonPost('/api/v1/analyze', { query: 'A valid browser integration question.' })
    const answers = await jsonPost('/api/v1/answers', { question: 'Question', jurisdictions: ['HT'], language: 'fr' })

    const multipart = new FormData()
    multipart.append('question', 'Question with attachment')
    multipart.append('jurisdictions', JSON.stringify(['HT']))
    multipart.append('language', 'fr')
    multipart.append('files', new Blob(['test fixture'], { type: 'text/plain' }), 'fixture.txt')
    const fileUpload = await fetch(`${origin}/api/v1/answers`, { method: 'POST', body: multipart })

    let unavailablePortRejected = false
    try {
      await fetch(`${origin.replace(/:\d+$/, ':3201')}/api/v1/search`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"query":"x"}',
      })
    } catch {
      unavailablePortRejected = true
    }

    return {
      search: { status: search.status, result: search.body },
      absent: { status: absent.status, result: absent.body },
      validArticleStatus: validArticle.status,
      pendingArticleStatus: pendingArticle.status,
      analyze,
      answers,
      fileUploadStatus: fileUpload.status,
      unavailablePortRejected,
    }
  }, backendOrigin)

  expect(result.search.status).toBe(200)
  expect(result.search.result).toHaveLength(1)
  expect(result.search.result[0].id).toBe('a2000000-0000-4000-8000-000000000001')
  expect(result.absent).toEqual({ status: 200, result: [] })
  expect(result.validArticleStatus).toBe(200)
  expect(result.pendingArticleStatus).toBe(404)
  expect(result.analyze.status).toBe(401)
  expect(result.answers.status).toBe(401)
  expect(result.fileUploadStatus).toBe(401)
  expect(result.unavailablePortRejected).toBe(true)

  await page.goto('/assistant')
  await page.getByLabel('Votre question juridique').fill('Question envoyée au backend PostgreSQL de test.')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/assistant\/c\//)
  await expect(page.getByRole('alert')).toContainText('Votre session a expiré')
})

test('Phase 3: the chat reports a network error when the Backend is stopped', async ({ page }) => {
  test.skip(!backendStopped, 'Set PHASE3_TEST_STOPPED_BACKEND=true while the local Backend is stopped.')
  await page.goto('/assistant')
  await page.getByLabel('Votre question juridique').fill('Question envoyée pendant l’arrêt du Backend.')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Impossible de joindre le serveur')
})
