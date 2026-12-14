import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import vercel from '../../vercel.json'
import { legalDocuments } from '../data/legalDocuments.js'
import { APP_SHELL_PAGE, DOCUMENT_PAGES, NOT_FOUND_PAGE, PUBLIC_PAGES, SITE_URL, documentPath, headTags, publicPage, sitemapXml, structuredData } from './meta.js'

const read = (file) => readFileSync(path.resolve(import.meta.dirname, '../..', file), 'utf8')
const PRIVATE = /^\/(assistant|bibliotheque|admin|auth|connexion|inscription|mot-de-passe|nouveau-mot|resultat|base-juridique|skills)/

describe('public page metadata', () => {
  it('gives every page its own title and description, of a length search results show', () => {
    expect(new Set(PUBLIC_PAGES.map((page) => page.title)).size).toBe(PUBLIC_PAGES.length)
    expect(new Set(PUBLIC_PAGES.map((page) => page.description)).size).toBe(PUBLIC_PAGES.length)
    for (const page of PUBLIC_PAGES) {
      expect(page.description.length, page.path).toBeGreaterThan(70)
      expect(page.description.length, page.path).toBeLessThanOrEqual(200)
    }
  })

  it('never lists a private or app route', () => {
    for (const page of PUBLIC_PAGES) expect(page.path).not.toMatch(PRIVATE)
  })

  it('gives a page only to documents hosted on the site', () => {
    expect(DOCUMENT_PAGES.length).toBeGreaterThan(0)
    for (const document of DOCUMENT_PAGES) expect(document.fileUrl).toMatch(/^\/resources\/legal\/.+\.pdf$/)
  })

  it('gives each hosted document an address made of its slug', () => {
    for (const document of DOCUMENT_PAGES) {
      expect(document.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      expect(publicPage(documentPath(document))?.title).toContain(document.title)
      expect(publicPage(`/ressources/document/${document.id}`)).toBeNull()
    }
  })

  it('lists the methodology page', () => {
    expect(publicPage('/methodologie')?.title).toMatch(/Méthodologie/)
  })

  it('finds a page by path, with or without a trailing slash', () => {
    expect(publicPage('/a-propos/')?.path).toBe('/a-propos')
    expect(publicPage('/assistant')).toBeNull()
    expect(publicPage('/ressources/document/inconnu')).toBeNull()
  })

  it('writes a canonical URL on the apex domain, over HTTPS', () => {
    const head = headTags(publicPage('/ressources'))
    expect(head).toContain(`<link rel="canonical" href="${SITE_URL}/ressources" />`)
    expect(SITE_URL).toBe('https://juripredictai.com')
    expect(headTags(publicPage('/'))).toContain(`<link rel="canonical" href="${SITE_URL}/" />`)
  })

  it('keeps the app shell and the 404 page out of the index, without a canonical URL', () => {
    for (const page of [APP_SHELL_PAGE, NOT_FOUND_PAGE]) {
      const head = headTags(page)
      expect(head).toContain('<meta name="robots" content="noindex" />')
      expect(head).not.toContain('rel="canonical"')
      expect(head).not.toContain('og:url')
    }
  })

  it('escapes text so a title cannot break out of its attribute', () => {
    const head = headTags({ path: '/x', title: 'A "B" <C>', description: 'D & E', breadcrumb: [] })
    expect(head).toContain('<title>A &quot;B&quot; &lt;C&gt;</title>')
    expect(head).toContain('content="D &amp; E"')
  })
})

describe('structured data', () => {
  it('describes the organization and the site on the home page only', () => {
    const types = (page) => structuredData(page)?.['@graph'].map((item) => item['@type']) ?? []
    expect(types(publicPage('/'))).toEqual(['Organization', 'WebSite'])
    expect(types(publicPage('/a-propos'))).toEqual(['BreadcrumbList'])
  })

  it('claims no review, rating, certification or official endorsement', () => {
    const json = JSON.stringify(PUBLIC_PAGES.map(structuredData))
    expect(json).not.toMatch(/Review|Rating|award|hasCredential|GovernmentOrganization|FAQPage/i)
  })

  it('cannot close its script element', () => {
    const head = headTags({ ...publicPage('/a-propos'), breadcrumb: [{ path: '/a-propos', label: '</script><script>alert(1)' }] })
    expect(head.match(/<\/script>/g)).toHaveLength(1)
  })

  it('builds breadcrumbs from the home page, with absolute URLs', () => {
    const [document] = DOCUMENT_PAGES
    const crumbs = structuredData(publicPage(documentPath(document)))['@graph'][0].itemListElement
    expect(crumbs.map((crumb) => crumb.item)).toEqual([`${SITE_URL}/`, `${SITE_URL}/ressources`, `${SITE_URL}${documentPath(document)}`])
  })
})

describe('sitemap.xml and robots.txt', () => {
  it('lists every public page once, on the canonical domain', () => {
    const xml = sitemapXml()
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc)
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(locs).toHaveLength(PUBLIC_PAGES.length)
    expect(new Set(locs).size).toBe(locs.length)
    for (const loc of locs) expect(loc.startsWith(`${SITE_URL}/`)).toBe(true)
  })

  it('points to the sitemap and keeps the private areas out of crawling', () => {
    const robots = read('public/robots.txt').replaceAll('\r\n', '\n')
    expect(robots).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
    for (const area of ['/assistant', '/bibliotheque', '/admin', '/auth/', '/base-juridique?']) expect(robots).toContain(`Disallow: ${area}\n`)
  })
})

describe('routing on Vercel (vercel.json)', () => {
  // The subset of Vercel's path syntax (path-to-regexp) these rules use:
  // "/:name(a|b)" is one segment among a list, "/:name*" any number of segments.
  // Only the forms documented by Vercel are used, so this check matches what Vercel does.
  const sourceRegex = (source) => {
    expect(source, 'use the /:name(a|b) and /:name* forms').not.toMatch(/\/\((?!\.\*\))/)
    const pattern = source
      .replace(/\/:\w+\*/g, '(?:/[^/]+)*')
      .replace(/:\w+\(([^)]+)\)/g, '($1)')
    return new RegExp(`^${pattern}$`)
  }
  const rewritten = (pathname) => vercel.rewrites.some(({ source }) => sourceRegex(source).test(pathname))
  const redirected = (pathname) => vercel.redirects.some(({ source }) => source === pathname)

  it('serves every route of App.jsx: a page written at build time, the app shell or a redirect', () => {
    const routes = [...read('src/App.jsx').matchAll(/path="([^"]+)"/g)].map(([, route]) => route)
    expect(routes.length).toBeGreaterThan(10)
    for (const route of routes) {
      if (route === '*' || route === '/') continue
      const sample = route.replace('/*', '/x').replace(/:(\w+)/g, 'exemple')
      // Documents and reviewed articles: one page written per entry of PUBLIC_PAGES, a real 404 otherwise.
      const written = ['/ressources/document/:documentId', '/ressources/textes/:textSlug/articles/:articleNumber'].includes(route)
      const served = written || publicPage(sample) || rewritten(sample) || redirected(sample)
      expect(served, route).toBeTruthy()
    }
  })

  it('redirects the former document addresses (by id) to their slug, permanently', () => {
    for (const document of DOCUMENT_PAGES) {
      const rule = vercel.redirects.find(({ source }) => source === `/ressources/document/${document.id}`)
      expect(rule, document.id).toEqual({ source: `/ressources/document/${document.id}`, destination: documentPath(document), permanent: true })
    }
  })

  it('rewrites to the app shell by its clean URL (/app.html is only reachable as /app)', () => {
    expect(vercel.cleanUrls).toBe(true)
    for (const { destination } of vercel.rewrites) expect(destination).toBe('/app')
  })

  it('does not send unknown URLs to the app, so they get a real 404', () => {
    expect(vercel.rewrites.some(({ source }) => source === '/(.*)')).toBe(false)
    expect(rewritten('/page-inexistante')).toBe(false)
    expect(rewritten('/assistantx')).toBe(false)
    for (const pathname of ['/assistant', '/assistant/c/123', '/connexion', '/auth/callback', '/admin/users', '/base-juridique/abc', '/skills/x']) {
      expect(rewritten(pathname), pathname).toBe(true)
    }
    expect(rewritten('/connexion/x')).toBe(false)
  })

  it('keeps PDF copies whose authenticity is not confirmed out of search results', () => {
    const pdfRule = vercel.headers.find((rule) => rule.source === '/resources/legal/(.*)')
    const hosted = legalDocuments.filter((document) => document.fileUrl)
    // When a hosted copy is verified, decide whether it may be indexed, then update this rule.
    expect(hosted.every((document) => document.verificationStatus !== 'verified')).toBe(true)
    expect(pdfRule.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex' })
  })
})
