import { useEffect, useState } from 'react'

const EDITABLE = 'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="file"]), textarea, [contenteditable="true"]'
// A keyboard takes more than this share of the screen; browser bars take less.
const KEYBOARD_RATIO = 0.8

/**
 * True while the on-screen keyboard is open. The app then fits the visible area
 * (`--jp-app-height`): iOS keeps `100dvh` behind the keyboard, which would hide
 * the question being typed.
 */
export function useKeyboardInset() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return undefined
    const root = document.documentElement
    let width = viewport.width
    let tallest = viewport.height

    function update() {
      // Pinch zoom also shrinks the visual viewport: not a keyboard.
      if (viewport.scale > 1.05) return
      if (Math.abs(viewport.width - width) > 1) {
        width = viewport.width
        tallest = viewport.height
      }
      tallest = Math.max(tallest, viewport.height)
      const keyboard =
        viewport.height < tallest * KEYBOARD_RATIO && Boolean(document.activeElement?.matches(EDITABLE))
      setOpen(keyboard)
      if (keyboard) {
        root.style.setProperty('--jp-app-height', `${Math.round(viewport.height)}px`)
        // iOS scrolls the page to reveal the field; the app already fits.
        window.scrollTo(0, 0)
      } else {
        root.style.removeProperty('--jp-app-height')
      }
    }

    viewport.addEventListener('resize', update)
    return () => {
      viewport.removeEventListener('resize', update)
      root.style.removeProperty('--jp-app-height')
    }
  }, [])

  return open
}
