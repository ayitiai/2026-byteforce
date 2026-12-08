import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 5180)
const OUTPUT_DIR = process.env.PLAYWRIGHT_OUTPUT_DIR ?? '../.playwright-results'

export default defineConfig({
  testDir: './e2e',
  outputDir: OUTPUT_DIR,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === 'true',
    // Real requests, intercepted per test with page.route(). Supabase is blanked so a
    // developer's .env cannot switch off the local Control Center demo access.
    env: { VITE_API_BASE_URL: 'http://127.0.0.1:9', VITE_USE_MOCKS: 'false', VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
})
