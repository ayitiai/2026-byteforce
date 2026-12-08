import { expect, test } from '@playwright/test'

// Lab measurements on the production build, on an emulated mid-range phone
// (4x CPU slowdown, ~1.6 Mbps / 150 ms network). These are not field Core Web
// Vitals; they let a change be compared with the baseline of the frontend audit
// (docs/audits/). Values are printed; only gross regressions fail the test.
const ROUTES = ['/', '/assistant', '/ressources']

test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })

for (const route of ROUTES) {
  test(`lab metrics for ${route}`, async ({ page, context }) => {
    await page.route('https://api.juripredict.invalid/**', (request) => request.abort())
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.addInitScript(() => {
      window.__metrics = { lcp: 0, cls: 0 }
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__metrics.lcp = entry.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__metrics.cls += entry.value
      }).observe({ type: 'layout-shift', buffered: true })
    })

    await page.goto(route, { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    const metrics = await page.evaluate(() => {
      const resources = performance.getEntriesByType('resource')
      const bytes = (filter) => resources.filter(filter).reduce((total, entry) => total + entry.transferSize, 0)
      const navigation = performance.getEntriesByType('navigation')[0]
      return {
        lcpMs: Math.round(window.__metrics.lcp),
        cls: Number(window.__metrics.cls.toFixed(3)),
        domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
        jsKB: Math.round(bytes((entry) => entry.name.endsWith('.js')) / 1024),
        cssKB: Math.round(bytes((entry) => entry.name.endsWith('.css')) / 1024),
        requests: resources.length,
      }
    })
    console.log(`[perf] ${route} ${JSON.stringify(metrics)}`)
    test.info().annotations.push({ type: 'perf', description: JSON.stringify(metrics) })
    expect(metrics.cls).toBeLessThan(0.25)
  })
}
