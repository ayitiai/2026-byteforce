import { useEffect } from 'react'
import { publicPage } from '../seo/meta.js'
import { usePreferences } from '../stores/preferences.store.js'

const SITE = 'JuriPredict'

/**
 * Gives each page its own browser tab title (WCAG 2.4.2), e.g. « Mes enregistrements · JuriPredict ».
 * Pass an already translated label; the previous title comes back on unmount.
 * A public page in French keeps the title search engines see in its HTML
 * (src/seo/meta.js), so the tab and the search result say the same thing.
 */
export function useDocumentTitle(label) {
  useEffect(() => {
    if (!label) return undefined
    const previous = document.title
    // The home page has no label of its own: useSeoMeta names it.
    const page = usePreferences.getState().interfaceLanguage === 'ht' ? null : publicPage(window.location.pathname)
    document.title = page && page.path !== '/' ? page.title : `${label} · ${SITE}`
    return () => {
      document.title = previous
    }
  }, [label])
}
