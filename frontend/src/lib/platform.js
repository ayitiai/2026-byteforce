export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '')

export const MOD_KEY = isMac ? '⌘' : 'Ctrl'

export const SHORTCUTS = {
  search: `${MOD_KEY} K`,
  newConversation: `${MOD_KEY} ⇧ O`,
  toggleSidebar: `${MOD_KEY} ⇧ S`,
}

export function focusComposer() {
  requestAnimationFrame(() => document.getElementById('jp-prompt')?.focus())
}
