import { installMode, promptInstall, usePwa } from '../lib/pwa.js'
import { useUi } from '../stores/ui.store.js'

/** The install action for this device, or null when there is nothing to offer. */
export function useInstall() {
  const mode = usePwa(installMode)
  const setInstallOpen = useUi((state) => state.setInstallOpen)
  if (!mode) return null
  return () => {
    if (mode === 'prompt') void promptInstall()
    else setInstallOpen(true)
  }
}
