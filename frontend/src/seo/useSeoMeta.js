import { useEffect } from 'react'
import { absoluteUrl, publicPage } from './meta.js'

function setMeta(selector, attribute, name, content) {
  let element = document.head.querySelector(selector)
  if (content == null) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, name)
    document.head.append(element)
  }
  element.setAttribute('content', content)
}

function setCanonical(href) {
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!href) {
    link?.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.append(link)
  }
  link.href = href
}

/**
 * Keeps the <head> of the page in step with client-side navigation: the HTML
 * of the first page came from the build (scripts/prerender.mjs), the next ones
 * do not. Public pages get their description and canonical URL; any other
 * route (assistant, sign-in, unknown URL) is marked noindex and has neither.
 */
export function useSeoMeta(pathname, interfaceLanguage) {
  useEffect(() => {
    const page = publicPage(pathname)
    const url = page ? absoluteUrl(page.path) : null
    // Pages set their own tab title (useDocumentTitle); the home page has no hook.
    if (page?.path === '/' && interfaceLanguage !== 'ht') document.title = page.title
    setMeta('meta[name="description"]', 'name', 'description', page?.description)
    setMeta('meta[name="robots"]', 'name', 'robots', page ? null : 'noindex')
    setCanonical(url)
    setMeta('meta[property="og:url"]', 'property', 'og:url', url)
    setMeta('meta[property="og:title"]', 'property', 'og:title', page?.title)
    setMeta('meta[property="og:description"]', 'property', 'og:description', page?.description)
  }, [pathname, interfaceLanguage])
}
