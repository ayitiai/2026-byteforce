import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { minimalPdfFixture } from './fixtures/minimalPdf.js'

async function serveTestPdf(context, pathPattern) {
  const pdf = minimalPdfFixture()
  const methods = []
  await context.route(new RegExp(`${pathPattern.replaceAll('.', '\\.').replaceAll('-', '\\-')}$`), (route) => {
    methods.push(route.request().method())
    return route.fulfill({
      status: 200,
      contentType: 'application/pdf',
      body: pdf,
    })
  })
  return { pdf, methods: () => methods }
}

test('opens the supplied constitution in the PDF viewer with a valid PDF response', async ({ page, context }) => {
  const fixture = await serveTestPdf(context, '/resources/legal/haiti-constitution-1987-amended-copy.pdf')
  await page.goto('/ressources')
  const library = page.getByRole('region', { name: /Textes juridiques/ })
  const suppliedCopy = library.getByRole('article').filter({ hasText: /copie fournie/ })
  await expect(suppliedCopy.getByRole('heading', { name: /copie fournie/ })).toBeVisible()
  await expect(suppliedCopy.getByText('Copie à authentifier')).toBeVisible()

  const headResponse = page.waitForResponse((response) =>
    response.url().endsWith('/resources/legal/haiti-constitution-1987-amended-copy.pdf') && response.request().method() === 'HEAD',
  )
  const contentResponse = page.waitForResponse((response) =>
    response.url().endsWith('/resources/legal/haiti-constitution-1987-amended-copy.pdf') && response.request().method() === 'GET',
  )
  await suppliedCopy.getByRole('link', { name: /Consulter le PDF/ }).click()
  await expect(page).toHaveURL(/\/ressources\/document\/haiti-constitution-1987-amended-copy$/)
  await expect(page.getByTitle(/Visionneuse PDF : Constitution/)).toBeVisible()
  expect((await headResponse).status()).toBe(200)

  const response = await contentResponse
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('application/pdf')
  expect(fixture.pdf.subarray(0, 5).toString('ascii')).toBe('%PDF-')
  expect(fixture.pdf.toString('ascii')).toContain('xref')
  expect(fixture.pdf.toString('ascii')).toContain('%%EOF')
  expect(fixture.methods()).toContain('HEAD')
  expect(fixture.methods()).toContain('GET')
})

test('filters the library and lets users access the PDF on desktop and mobile', async ({ page, context, isMobile }) => {
  const fixture = minimalPdfFixture()
  const routedFixture = isMobile
    ? await serveTestPdf(context, '/resources/legal/haiti-penal-code-supplied-copy.pdf')
    : null
  await page.goto('/ressources')
  await page.getByLabel('Type de document').selectOption('code')
  const library = page.getByRole('region', { name: /Textes juridiques/ })
  const codeCard = library.getByRole('article').filter({ hasText: /Code pénal haïtien/ })
  await expect(codeCard.getByRole('heading', { name: /Code pénal haïtien/ })).toBeVisible()
  await expect(library.getByRole('heading', { name: /Constitution/ })).toHaveCount(0)

  if (isMobile) {
    const pdfResponse = page.waitForResponse((response) =>
      response.url().endsWith('/resources/legal/haiti-penal-code-supplied-copy.pdf') && response.request().method() === 'GET',
    )
    await codeCard.getByRole('link', { name: /Consulter le PDF/ }).click()
    await expect(page).toHaveURL(/\/ressources\/document\/haiti-penal-code-supplied-copy$/)
    await expect(page.getByTitle(/Visionneuse PDF : Code pénal/)).toBeVisible()
    const response = await pdfResponse
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toContain('application/pdf')
    expect(routedFixture.methods()).toContain('GET')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    return
  }

  const downloadLink = codeCard.getByRole('link', { name: /Télécharger/ })
  await expect(downloadLink).toHaveAttribute('href', '/resources/legal/haiti-penal-code-supplied-copy.pdf')
  // Browser downloads bypass Playwright routing; use the explicit synthetic PDF fixture.
  await downloadLink.evaluate((link, base64) => {
    link.href = `data:application/pdf;base64,${base64}`
  }, fixture.toString('base64'))
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    downloadLink.click(),
  ])
  expect(download.suggestedFilename()).toBe('haiti-penal-code-supplied-copy.pdf')
  const path = await download.path()
  expect(path).toBeTruthy()
  const downloaded = await readFile(path)
  expect(downloaded.byteLength).toBe(fixture.byteLength)
  expect(downloaded.subarray(0, 5).toString('ascii')).toBe('%PDF-')
  expect(downloaded).toEqual(fixture)
})

test('shows the unavailable state when the PDF endpoint returns HTTP 404', async ({ page, context }) => {
  await context.route(new RegExp('/resources/legal/haiti-constitution-1987-amended-copy\\.pdf$'), (route) => route.fulfill({
    status: 404,
    contentType: 'text/plain',
    body: 'test fixture: missing PDF',
  }))
  await page.goto('/ressources/document/haiti-constitution-1987-amended-copy')
  await expect(page.getByRole('alert')).toContainText('PDF est momentanément inaccessible')
  await expect(page.getByTitle(/Visionneuse PDF/)).toHaveCount(0)
})
