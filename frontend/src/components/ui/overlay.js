import { createContext, useContext } from 'react'

// Floating layers render into an element inside the themed shell so they
// inherit data-theme tokens and escape scroll containers.
export const OverlayRootContext = createContext(null)

export function useOverlayRoot() {
  return useContext(OverlayRootContext) ?? document.body
}

const GAP = 6
const MARGIN = 8

/**
 * Fixed-position coordinates for a floating element next to its anchor,
 * flipped and clamped to stay inside the viewport.
 * @param {'bottom-start' | 'bottom-end' | 'top-start' | 'right' | 'bottom'} placement
 */
export function floatingPosition(anchorRect, floatingRect, placement = 'bottom-start') {
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  let top
  let left

  if (placement === 'right') {
    top = anchorRect.top + anchorRect.height / 2 - floatingRect.height / 2
    left = anchorRect.right + GAP
  } else {
    const below = anchorRect.bottom + GAP
    const above = anchorRect.top - GAP - floatingRect.height
    const preferAbove = placement.startsWith('top')
    top = preferAbove
      ? above >= MARGIN ? above : below
      : below + floatingRect.height <= viewportHeight - MARGIN || above < MARGIN ? below : above
    if (placement.endsWith('end')) left = anchorRect.right - floatingRect.width
    else if (placement === 'bottom') left = anchorRect.left + anchorRect.width / 2 - floatingRect.width / 2
    else left = anchorRect.left
  }

  return {
    top: Math.max(MARGIN, Math.min(top, viewportHeight - floatingRect.height - MARGIN)),
    left: Math.max(MARGIN, Math.min(left, viewportWidth - floatingRect.width - MARGIN)),
  }
}
