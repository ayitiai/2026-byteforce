import { useEffect } from 'react'

/**
 * Calls back when the browser's Back button brings the page back from its
 * memory, exactly as it was left (a spinner included: OAuth sign-in given up).
 */
export function usePageRestored(callback) {
  useEffect(() => {
    const handle = (event) => event.persisted && callback()
    window.addEventListener('pageshow', handle)
    return () => window.removeEventListener('pageshow', handle)
  }, [callback])
}
