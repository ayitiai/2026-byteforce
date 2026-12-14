import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'

// Serves dist/ the way Vercel does with vercel.json, for the PWA tests: clean
// URLs (/a-propos -> a-propos.html, /app.html -> 308 /app), its redirects and
// rewrites, and 404.html with a real 404 status. `vite preview` does none of
// this: it would answer every app route with the prerendered home page.
// Usage: node scripts/serve-dist.mjs <port>
const root = path.resolve(import.meta.dirname, '..')
const dist = path.join(root, 'dist')
const config = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8'))
const port = Number(process.argv[2] ?? 4180)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('A valid TCP port is required.')

// The sources in vercel.json are plain regular expressions over the path.
const matcher = (source) => new RegExp(`^${source}$`)
const redirects = (config.redirects ?? []).map((rule) => ({ ...rule, test: matcher(rule.source) }))
const rewrites = (config.rewrites ?? []).map((rule) => ({ ...rule, test: matcher(rule.source) }))

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jfif': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
}

/** The file of dist/ for this path, or null. */
function fileFor(pathname) {
  const relative = decodeURIComponent(pathname).replace(/^\/+/, '')
  const file = path.join(dist, relative)
  if (!file.startsWith(dist)) return null
  if (existsSync(file) && statSync(file).isFile()) return file
  if (config.cleanUrls && existsSync(`${file}.html`)) return `${file}.html`
  const index = path.join(file, 'index.html')
  return existsSync(index) ? index : null
}

function send(response, file, status = 200) {
  const headers = { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }
  if (file.endsWith(`${path.sep}sw.js`)) headers['Cache-Control'] = 'no-cache'
  response.writeHead(status, headers)
  createReadStream(file).pipe(response)
}

createServer((request, response) => {
  const { pathname, search } = new URL(request.url, 'http://localhost')
  const redirect = redirects.find(({ test }) => test.test(pathname))
  if (redirect) {
    response.writeHead(redirect.permanent ? 308 : 307, { Location: redirect.destination })
    return response.end()
  }
  // cleanUrls: the .html address of a page moves to its clean address.
  if (config.cleanUrls && pathname.endsWith('.html') && fileFor(pathname)) {
    const clean = pathname.replace(/(?:\/index)?\.html$/, '') || '/'
    response.writeHead(308, { Location: `${clean}${search}` })
    return response.end()
  }
  const file = fileFor(pathname)
  if (file) return send(response, file)
  const rewrite = rewrites.find(({ test }) => test.test(pathname))
  const target = rewrite && fileFor(rewrite.destination)
  if (target) return send(response, target)
  const notFound = path.join(dist, '404.html')
  if (existsSync(notFound)) return send(response, notFound, 404)
  response.writeHead(404).end()
}).listen(port, () => console.log(`dist/ served like Vercel on http://localhost:${port}`))
