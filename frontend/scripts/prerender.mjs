// Runs after `vite build` (npm run build). Writes into dist/:
// - one HTML file per public page (src/seo/meta.js PUBLIC_PAGES), with its own
//   title, description, canonical URL, link preview tags and structured data,
//   and the page itself rendered by React, so search engines, link previews and
//   AI crawlers that run no JavaScript read the real content;
// - app.html: the shell of the app routes (assistant, sign-in, Control Center),
//   marked noindex, served by the rewrites of vercel.json;
// - 404.html: served by Vercel with a real 404 status for any other URL;
// - sitemap.xml, from the same list of public pages.
// The browser then starts React over the page (src/main.jsx).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createServer, loadEnv } from 'vite'
import { resolveApiBaseUrl } from '../src/services/apiBaseUrl.js'

process.env.NODE_ENV = 'production'

// Stores read browser storage while their modules load; at build time there is none.
class MemoryStorage {
  #items = new Map()
  get length() { return this.#items.size }
  key(index) { return [...this.#items.keys()][index] ?? null }
  getItem(key) { return this.#items.get(key) ?? null }
  setItem(key, value) { this.#items.set(key, String(value)) }
  removeItem(key) { this.#items.delete(key) }
  clear() { this.#items.clear() }
}
for (const name of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, name, { value: new MemoryStorage(), configurable: true, writable: true })
}

const root = path.resolve(import.meta.dirname, '..')

// Same rule as productionConfigCheck in vite.config.js: on CI and Vercel a
// production build needs a real HTTPS backend. A local build only warns, and
// renders with a placeholder: the pages written here never contain the API URL.
const PLACEHOLDER_API = 'https://api.juripredict.invalid'
const env = loadEnv('production', root, 'VITE_')
try {
  resolveApiBaseUrl(env.VITE_API_BASE_URL ?? env.VITE_API_URL, { isProduction: true })
} catch (error) {
  if (process.env.CI || process.env.VERCEL) throw error
  console.warn(`prerender: ${error.message} Rendering with a placeholder backend URL.`)
  process.env.VITE_API_BASE_URL = PLACEHOLDER_API
}
const dist = path.join(root, 'dist')
const template = readFileSync(path.join(dist, 'index.html'), 'utf8')

const SEO_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/
const BOOT = /<div id="root">[\s\S]*?<\/div><\/div>/
if (!SEO_BLOCK.test(template) || !BOOT.test(template)) {
  throw new Error('dist/index.html: the seo:start/seo:end block or the #root boot screen was not found (see index.html).')
}

function pageHtml(head, body) {
  const html = template.replace(SEO_BLOCK, head)
  return body == null ? html : html.replace(BOOT, () => `<div id="root" data-prerendered>${body}</div>`)
}

function write(file, content) {
  if (content.includes('juripredict.invalid')) throw new Error(`${file}: the placeholder backend URL leaked into the page.`)
  const target = path.join(dist, file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content)
}

// "/a-propos" is served from a-propos.html (cleanUrls in vercel.json).
const fileFor = (pagePath) => (pagePath === '/' ? 'index.html' : `${pagePath.slice(1)}.html`)

const server = await createServer({
  root,
  mode: 'production',
  appType: 'custom',
  logLevel: 'warn',
  server: { middlewareMode: true, hmr: false, watch: null },
})

try {
  const { render } = await server.ssrLoadModule('/src/seo/prerender.jsx')
  const { APP_SHELL_PAGE, NOT_FOUND_PAGE, PUBLIC_PAGES, headTags, sitemapXml } = await server.ssrLoadModule('/src/seo/meta.js')

  const titles = new Set()
  for (const page of PUBLIC_PAGES) {
    const body = render(page.path)
    const headings = body.match(/<h1[\s>]/g)?.length ?? 0
    if (headings !== 1) throw new Error(`${page.path}: ${headings} h1 elements rendered, one expected.`)
    if (titles.has(page.title)) throw new Error(`${page.path}: duplicate title « ${page.title} ».`)
    titles.add(page.title)
    write(fileFor(page.path), pageHtml(headTags(page), body))
  }
  write('app.html', pageHtml(headTags(APP_SHELL_PAGE), null))
  write('404.html', pageHtml(headTags(NOT_FOUND_PAGE), render('/page-introuvable')))
  write('sitemap.xml', sitemapXml())
  console.log(`prerender: ${PUBLIC_PAGES.length} public pages, app.html, 404.html and sitemap.xml written to dist/.`)
} finally {
  await server.close()
}
