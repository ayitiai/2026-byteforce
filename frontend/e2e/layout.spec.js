import { expect, test } from '@playwright/test'

const documentSize = (page) =>
  page.evaluate(() => ({
    height: document.documentElement.scrollHeight,
    width: document.documentElement.scrollWidth,
    viewportHeight: innerHeight,
    viewportWidth: innerWidth,
  }))

// Regression: positioned elements inside the shell scroll container used to
// extend the document, leaving a large blank area when the window was scrolled.
for (const path of ['/base-juridique', '/assistant']) {
  test(`shell page ${path} never makes the window scroll`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const size = await documentSize(page)
    expect(size.height).toBeLessThanOrEqual(size.viewportHeight + 1)
    expect(size.width).toBeLessThanOrEqual(size.viewportWidth + 1)
  })
}

for (const path of ['/', '/ressources', '/ressources?pays=CA&region=QC', '/a-propos']) {
  test(`public page ${path} has no horizontal overflow and ends with the footer`, async ({ page }) => {
    await page.goto(path)
    // Pages are lazy-loaded: measure once the page content has replaced the fallback.
    await page.locator('main h1').first().waitFor()
    const size = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      viewportWidth: innerWidth,
      gapAfterFooter:
        document.documentElement.scrollHeight - (document.querySelector('footer').getBoundingClientRect().bottom + scrollY),
    }))
    expect(size.width).toBeLessThanOrEqual(size.viewportWidth + 1)
    expect(Math.abs(size.gapAfterFooter)).toBeLessThanOrEqual(1)
  })
}

test('footer country link opens the matching resources from the top of the page', async ({ page }) => {
  await page.goto('/ressources')
  await page.locator('footer').getByRole('link', { name: 'Canada' }).click()
  await expect(page).toHaveURL(/\/ressources\?pays=CA$/)
  await expect(page.getByRole('radio', { name: /Canada/ })).toHaveAttribute('aria-checked', 'true')
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('home calls to action reach the search and the texts', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Le droit haïtien, plus accessible')
  await page.getByRole('link', { name: 'Voir les textes haïtiens' }).first().click()
  await expect(page).toHaveURL(/\/ressources$/)
  await page.goto('/')
  await page.getByRole('link', { name: 'Rechercher un article' }).click()
  await expect(page).toHaveURL(/\/base-juridique$/)
})
