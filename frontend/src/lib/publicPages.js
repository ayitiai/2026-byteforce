import { matchPath } from 'react-router-dom'
import { lazyRoute } from './lazyRoute.js'

// The public pages written into HTML at build time (scripts/prerender.mjs).
// main.jsx loads the page's chunk before React starts, so the page written
// into the HTML is replaced by the same page, without a loader in between.
export const AboutPage = lazyRoute(() => import('../pages/AboutPage.jsx'))
export const LegalArticlePage = lazyRoute(() => import('../pages/LegalArticlePage.jsx'))
export const LegalDocumentPage = lazyRoute(() => import('../pages/LegalDocumentPage.jsx'))
export const LegalNoticePage = lazyRoute(() => import('../pages/LegalNoticePage.jsx'))
export const MethodologyPage = lazyRoute(() => import('../pages/MethodologyPage.jsx'))
export const NotFoundPage = lazyRoute(() => import('../pages/NotFoundPage.jsx'))
export const RessourcesPage = lazyRoute(() => import('../pages/RessourcesPage.jsx'))
export const SupportPage = lazyRoute(() => import('../pages/SupportPage.jsx'))

const ROUTES = [
  ['/ressources', RessourcesPage],
  ['/ressources/document/:documentId', LegalDocumentPage],
  ['/ressources/textes/:textSlug/articles/:articleNumber', LegalArticlePage],
  ['/a-propos', AboutPage],
  ['/methodologie', MethodologyPage],
  ['/avertissement-juridique', LegalNoticePage],
  ['/support', SupportPage],
]

/** Loads the chunk of the public page at this path (the home page is in the entry chunk). */
export function preloadPublicPage(pathname) {
  if (pathname === '/') return Promise.resolve()
  const page = ROUTES.find(([path]) => matchPath(path, pathname))?.[1] ?? NotFoundPage
  return page.preload()
}
