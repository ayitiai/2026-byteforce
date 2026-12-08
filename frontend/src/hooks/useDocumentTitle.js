import { useEffect } from 'react'

const SITE = 'JuriPredict'

/**
 * Gives each page its own browser tab title (WCAG 2.4.2), e.g. « Ressources · JuriPredict ».
 * Pass an already translated label; the previous title comes back on unmount.
 */
export function useDocumentTitle(label) {
  useEffect(() => {
    if (!label) return undefined
    const previous = document.title
    document.title = `${label} · ${SITE}`
    return () => {
      document.title = previous
    }
  }, [label])
}
