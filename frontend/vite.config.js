import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import packageJson from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    // Lazy routes + jsdom can exceed the 5 s default on a loaded machine.
    testTimeout: 15_000,
    // Each test file gets an isolated VM context; jsdom globals no longer leak
    // between files that mock window or localStorage.
    pool: 'vmThreads',
  },
});
