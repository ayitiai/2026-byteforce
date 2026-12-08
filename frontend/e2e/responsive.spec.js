import { expect, test } from '@playwright/test'

// Viewport matrix from the frontend quality audit (docs/audits/). Each route is
// loaded at every size; the test fails if the document scrolls sideways and
// names the visible elements that stick out of the viewport.
const VIEWPORTS = [
  { name: 'small-mobile', width: 320, height: 640 },
  { name: 'mobile', width: 375, height: 812 },
  { name: 'large-mobile', width: 430, height: 932 },
  { name: 'small-tablet', width: 600, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'desktop', width: 1366, height: 768 },
  { name: 'large-desktop', width: 1920, height: 1080 },
  { name: 'mobile-landscape', width: 812, height: 375 },
]

const ROUTES = [
  '/',
  '/ressources',
  '/a-propos',
  '/avertissement-juridique',
  '/support',
  '/connexion',
  '/inscription',
  '/assistant',
  '/base-juridique',
  '/bibliotheque',
  '/skills',
  '/page-inconnue',
]

// One viewport matrix is enough: the mobile project would only repeat it.
test.beforeEach(({ page: _page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'viewport matrix runs once')
})

async function overflowReport(page) {
  return page.evaluate(() => {
    const viewportWidth = document.documentElement.clientWidth
    const offenders = []
    for (const element of document.body.querySelectorAll('*')) {
      const rect = element.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue
      const style = getComputedStyle(element)
      if (style.visibility === 'hidden' || style.position === 'fixed') continue
      // Content clipped by an ancestor scroll/overflow container is not a page overflow.
      let clipped = false
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const overflowX = getComputedStyle(parent).overflowX
        if (overflowX !== 'visible') {
          clipped = true
          break
        }
      }
      if (clipped) continue
      if (rect.right > viewportWidth + 1 || rect.left < -1) {
        const label = `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}.${String(element.className).split(' ').slice(0, 3).join('.')}`
        offenders.push(`${label} [${Math.round(rect.left)}→${Math.round(rect.right)}]`)
      }
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth,
      offenders: offenders.slice(0, 8),
    }
  })
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.name} ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } })

    for (const route of ROUTES) {
      test(`${route} has no horizontal overflow`, async ({ page }) => {
        // No backend in browser tests: every API call fails fast and the UI must cope.
        await page.route('http://127.0.0.1:9/**', (request) => request.abort())
        await page.goto(route)
        await page.locator('h1, [role="main"] h2, #jp-main').first().waitFor()
        await page.waitForLoadState('networkidle')
        const report = await overflowReport(page)
        expect(report.offenders, `elements outside the ${report.viewportWidth}px viewport`).toEqual([])
        expect(report.scrollWidth).toBeLessThanOrEqual(report.viewportWidth + 1)
      })
    }
  })
}
