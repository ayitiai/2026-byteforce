import { legalDocuments } from '../data/legalDocuments.js'
import { SOCIAL_LINKS } from '../data/socialLinks.js'
import { TEAM } from '../data/team.js'
import { REVIEWED_TEXTS } from 'virtual:reviewed-articles'
import { articlePath } from './legalArticles.js'

/**
 * What search engines and link previews see of each public page: title,
 * description, canonical URL, breadcrumb and structured data. One source for
 * the build (scripts/prerender.mjs writes it into each page's HTML) and for the
 * browser (useSeoMeta keeps the <head> in step while the visitor navigates).
 *
 * Plain data only: no React, no browser API, so Node can import it at build time.
 * Never put a review, rating, certification or official endorsement here.
 */

export const SITE_URL = 'https://juripredictai.com'
export const SITE_NAME = 'JuriPredict AI'
export const SITE_LANGUAGE = 'fr-HT'
export const OG_IMAGE = { path: '/og-image.png', width: 1200, height: 630, alt: 'JuriPredict AI, le droit haïtien plus accessible et mieux documenté' }

const SITE_DESCRIPTION = 'Plateforme d’information juridique sur le droit haïtien : recherche dans la Constitution et le Code pénal, explications qui citent leurs articles, et ressources juridiques vérifiées.'

const HOME = { path: '/', label: 'Accueil' }
const RESOURCES = { path: '/ressources', label: 'Textes et ressources' }

/** Legal documents with a page of their own (a hosted PDF). */
export const DOCUMENT_PAGES = legalDocuments.filter((document) => document.fileUrl)

/** Address of a document's page: its slug (the former id URLs redirect, see vercel.json). */
export const documentPath = (document) => `/ressources/document/${document.slug}`

const STATIC_PAGES = [
  {
    path: '/',
    title: 'JuriPredict AI — Le droit haïtien plus accessible et mieux documenté',
    description: 'Recherchez dans la Constitution et le Code pénal haïtiens, obtenez des explications qui citent leurs articles et consultez les ressources juridiques d’Haïti et de la diaspora.',
    breadcrumb: [],
  },
  {
    path: '/ressources',
    title: 'Textes de loi haïtiens et ressources juridiques · JuriPredict AI',
    description: 'Constitution, codes et lois d’Haïti avec leur source officielle et leur statut de vérification, et annuaire des organismes et services d’aide juridique par pays.',
    breadcrumb: [RESOURCES],
  },
  {
    path: '/a-propos',
    title: 'À propos de JuriPredict AI · Mission, approche et équipe',
    description: 'JuriPredict AI facilite la recherche, l’accès et la compréhension des textes juridiques haïtiens. Notre mission, notre approche, nos engagements et l’équipe.',
    breadcrumb: [{ path: '/a-propos', label: 'À propos' }],
  },
  {
    path: '/methodologie',
    title: 'Méthodologie, sources et limites · JuriPredict AI',
    description: 'Comment JuriPredict AI cherche dans la Constitution et le Code pénal haïtiens, cite ses sources, distingue statut juridique et vérification, et ce qu’il ne fait pas.',
    breadcrumb: [{ path: '/methodologie', label: 'Méthodologie et limites' }],
  },
  {
    path: '/avertissement-juridique',
    title: 'Avertissement juridique et limites de l’assistant · JuriPredict AI',
    description: 'JuriPredict AI est un outil d’information juridique : il ne remplace pas un avocat. Juridiction applicable, sources, mises à jour et données personnelles.',
    breadcrumb: [{ path: '/avertissement-juridique', label: 'Avertissement juridique' }],
  },
  {
    path: '/support',
    title: 'Contact et support · JuriPredict AI',
    description: 'Signalez une erreur dans une réponse ou une source, posez une question sur la plateforme ou contactez l’équipe JuriPredict AI.',
    breadcrumb: [{ path: '/support', label: 'Contact et support' }],
  },
]

const documentPage = (document) => ({
  path: documentPath(document),
  title: `${document.title} · ${SITE_NAME}`,
  description: document.description,
  breadcrumb: [RESOURCES, { path: documentPath(document), label: document.title }],
})

// The start of a text, cut between two words.
function excerpt(text, max) {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${space > 0 ? cut.slice(0, space) : cut}…`
}

const articlePage = (text, article) => {
  const path = articlePath(text.slug, article.number)
  const lead = `Article ${article.number}, ${text.shortTitle} : `
  const tail = ' Texte relu, avec sa source officielle.'
  return {
    path,
    title: `Article ${article.number}, ${text.shortTitle} · ${SITE_NAME}`,
    description: `${lead}« ${excerpt(article.text, 200 - lead.length - tail.length - 4)} »${tail}`,
    breadcrumb: [RESOURCES, { path, label: `${text.shortTitle}, article ${article.number}` }],
  }
}

/**
 * One page per article a reviewer has compared with a verified official
 * edition (src/seo/legalArticles.js). None until the first review.
 */
export const ARTICLE_PAGES = REVIEWED_TEXTS.flatMap((text) => text.articles.map((article) => articlePage(text, article)))

/** Every page that may be indexed, in sitemap order. */
export const PUBLIC_PAGES = [...STATIC_PAGES, ...DOCUMENT_PAGES.map(documentPage), ...ARTICLE_PAGES]

/** The installed app, sign-in and the Control Center: one shared shell, never indexed. */
export const APP_SHELL_PAGE = {
  path: null,
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  robots: 'noindex',
}

export const NOT_FOUND_PAGE = {
  path: null,
  title: `Page introuvable · ${SITE_NAME}`,
  description: SITE_DESCRIPTION,
  robots: 'noindex',
}

const normalizePath = (pathname) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname)

/** The public page at this path, or null (app routes, unknown URLs). */
export function publicPage(pathname) {
  const path = normalizePath(pathname)
  return PUBLIC_PAGES.find((page) => page.path === path) ?? null
}

export const absoluteUrl = (path) => `${SITE_URL}${path === '/' ? '/' : path}`

const ORGANIZATION_ID = `${SITE_URL}/#organization`

function organization() {
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: { '@type': 'ImageObject', url: `${SITE_URL}/icons/icon-512.png`, width: 512, height: 512 },
    description: SITE_DESCRIPTION,
    founder: TEAM.map(({ name }) => ({ '@type': 'Person', name })),
    // Profile pages only: a share link is not a stable identity.
    sameAs: SOCIAL_LINKS.map(({ url }) => url).filter((url) => !url.includes('/share/')),
  }
}

/** Schema.org data of a page, as one @graph (Organization and WebSite on the home page). */
export function structuredData(page) {
  const graph = []
  if (page.path === '/') {
    graph.push(organization(), {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      inLanguage: SITE_LANGUAGE,
      publisher: { '@id': ORGANIZATION_ID },
    })
  }
  if (page.breadcrumb.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [HOME, ...page.breadcrumb].map(({ path, label }, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: label,
        item: absoluteUrl(path),
      })),
    })
  }
  return graph.length ? { '@context': 'https://schema.org', '@graph': graph } : null
}

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char])
// JSON inside <script>: "<" is escaped so no text can close the element.
const safeJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c')

/** The <head> tags of a page, as HTML (build time). */
export function headTags(page) {
  const url = page.path ? absoluteUrl(page.path) : null
  const image = `${SITE_URL}${OG_IMAGE.path}`
  const data = page.path ? structuredData(page) : null
  return [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    page.robots && `<meta name="robots" content="${page.robots}" />`,
    url && `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    url && `<meta property="og:url" content="${url}" />`,
    '<meta property="og:locale" content="fr_HT" />',
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(OG_IMAGE.alt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    data && `<script type="application/ld+json">${safeJson(data)}</script>`,
  ].filter(Boolean).join('\n    ')
}

/** sitemap.xml of the public pages (build time). */
export function sitemapXml() {
  const urls = PUBLIC_PAGES.map(({ path }) => `  <url><loc>${absoluteUrl(path)}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
