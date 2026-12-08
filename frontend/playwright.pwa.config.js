import { defineConfig, devices } from '@playwright/test'

// PWA checks need a production build: the service worker never registers on the
// Vite dev server. `npm run test:pwa` builds, serves dist/ with `vite preview`
// and runs e2e-pwa/. Set PWA_BASE_URL to test an already running build instead.
const PORT = Number(process.env.PLAYWRIGHT_PWA_PORT ?? 4180)
const EXTERNAL = process.env.PWA_BASE_URL

export default defineConfig({
  testDir: './e2e-pwa',
  outputDir: process.env.PLAYWRIGHT_OUTPUT_DIR ?? '../.playwright-results/pwa',
  // Service worker state is per browser context; tests stay independent but serial
  // keeps timing measurements free of CPU contention.
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: EXTERNAL ?? `http://localhost:${PORT}`,
    serviceWorkers: 'allow',
    trace: 'retain-on-failure',
  },
  webServer: EXTERNAL
    ? undefined
    : {
        // Builds with an explicit environment (no backend, no Supabase), then serves dist/.
        command: `node scripts/serve-pwa-test.mjs ${PORT}`,
        url: `http://localhost:${PORT}`,
        timeout: 240_000,
        reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === 'true',
      },
})
