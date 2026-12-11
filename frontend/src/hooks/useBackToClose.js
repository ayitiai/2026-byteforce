import { useEffect, useRef } from 'react'

/**
 * The phone's Back button closes the open menu or window instead of leaving the
 * page (CloseWatcher: Chrome and Samsung Internet on Android). Touch devices
 * only: on a computer Escape is already handled by the components.
 */
export function useBackToClose(open, onClose) {
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    if (!open || typeof window.CloseWatcher !== 'function') return undefined
    if (!window.matchMedia?.('(pointer: coarse)').matches) return undefined
    const watcher = new window.CloseWatcher()
    watcher.onclose = () => close.current()
    return () => watcher.destroy()
  }, [open])
}
