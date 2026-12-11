import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import packageJson from './package.json' with { type: 'json' }
import { resolveApiBaseUrl } from './src/services/apiBaseUrl.js'

/**
 * Production builds must point at a real HTTPS backend: otherwise the app throws
 * at startup and shows an empty page. On CI and Vercel the build fails; locally
 * (where `.env` usually targets localhost) it prints a warning instead, because
 * a local build is still useful for checking that the code compiles.
 */
function productionConfigCheck() {
  return {
    name: 'juripredict-production-config',
    apply: 'build',
    configResolved(config) {
      try {
        resolveApiBaseUrl(config.env.VITE_API_BASE_URL ?? config.env.VITE_API_URL, { isProduction: config.isProduction })
      } catch (error) {
        const message = `This build will not start in a browser: ${error.message}`
        if (process.env.CI || process.env.VERCEL) throw new Error(message)
        config.logger.warn(`\n⚠  ${message}\n   Set VITE_API_BASE_URL to the deployed HTTPS backend for a usable build.\n`)
      }
    },
  }
}

// Lazy routes whose chunks are precached so the app and its main sections open
// offline after one visit. Other routes are cached the first time they are opened.
const OFFLINE_ROUTES = [
  /\/components\/shell\/(?:AppShell|AppPage)\.jsx$/,
  /\/components\/settings\/SettingsDialog\.jsx$/,
  /\/pages\/(?:Chat|Library|NotFound|Ressources|Search|Skills)Page\.jsx$/,
]

/**
 * Fills public/sw.js with this build's version and the hashed files of the
 * entry chunk graph (plus OFFLINE_ROUTES and their static imports), so the
 * service worker can open the app shell offline and drop the previous build's
 * caches when it activates. No dependency: a few lines over Rollup's bundle.
 */
function serviceWorkerBuild() {
  let outDir
  let precache = null
  let version = null
  return {
    name: 'juripredict-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    generateBundle(_options, bundle) {
      const files = new Set()
      const visit = (fileName) => {
        const chunk = bundle[fileName]
        if (!chunk || files.has(fileName)) return
        files.add(fileName)
        if (chunk.type === 'chunk') {
          chunk.imports.forEach(visit)
          chunk.viteMetadata?.importedCss?.forEach((css) => files.add(css))
        }
      }
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        const moduleId = chunk.facadeModuleId?.replaceAll('\\', '/') ?? ''
        if (chunk.isEntry || OFFLINE_ROUTES.some((pattern) => pattern.test(moduleId))) visit(chunk.fileName)
      }
      // Stylesheets are few and small; all of them keep the offline shell styled.
      for (const asset of Object.values(bundle)) if (asset.fileName.endsWith('.css')) files.add(asset.fileName)
      precache = [...files].sort().map((fileName) => `/${fileName}`)
      version = createHash('sha256').update(Object.keys(bundle).sort().join('\n')).digest('hex').slice(0, 12)
    },
    closeBundle() {
      if (!precache) return
      const file = path.join(outDir, 'sw.js')
      const source = readFileSync(file, 'utf8')
      const output = source
        .replace(/'dev' \/\* __BUILD_VERSION__ \*\//, JSON.stringify(version))
        .replace(/\[\] \/\* __PRECACHE_ASSETS__ \*\//, JSON.stringify(precache))
      if (output === source || output.includes('__BUILD_VERSION__') || output.includes('__PRECACHE_ASSETS__')) {
        throw new Error('public/sw.js: the __BUILD_VERSION__ / __PRECACHE_ASSETS__ placeholders were not found.')
      }
      writeFileSync(file, output)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), productionConfigCheck(), serviceWorkerBuild()],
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
