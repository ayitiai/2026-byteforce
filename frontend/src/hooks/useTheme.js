import { useEffect, useSyncExternalStore } from 'react'
import { usePreferences } from '../stores/preferences.store.js'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const FONT_SCALES = { sm: '93.75%', md: '100%', lg: '112.5%', xl: '125%' }

function subscribeToSystemTheme(callback) {
  const query = window.matchMedia?.(DARK_QUERY)
  query?.addEventListener('change', callback)
  return () => query?.removeEventListener('change', callback)
}

const systemPrefersDark = () => Boolean(window.matchMedia?.(DARK_QUERY).matches)

/** Resolves the theme preference ('light' | 'dark' | 'system') to 'light' or 'dark'. */
export function useResolvedTheme() {
  const theme = usePreferences((state) => state.theme)
  const prefersDark = useSyncExternalStore(subscribeToSystemTheme, systemPrefersDark, () => false)
  if (theme === 'light' || theme === 'dark') return theme
  return prefersDark ? 'dark' : 'light'
}

/** Applies the text size preference to the root element while the shell is mounted. */
export function useFontScale() {
  const fontScale = usePreferences((state) => state.fontScale)
  useEffect(() => {
    const root = document.documentElement
    root.style.fontSize = FONT_SCALES[fontScale] ?? FONT_SCALES.md
    return () => {
      root.style.fontSize = ''
    }
  }, [fontScale])
}
