import { create } from 'zustand'

// Transient interface state, never persisted.
export const useUi = create((set) => ({
  mobileSidebarOpen: false,
  searchOpen: false,
  settingsOpen: false,
  installOpen: false,
  settingsTab: 'general',
  // { type: 'rename' | 'delete' | 'share', conversationId }
  conversationDialog: null,
  speakingMessageId: null,
  // { conversationId: string | null } while the voice conversation panel is open
  voiceSession: null,

  setMobileSidebarOpen: (mobileSidebarOpen) => set({ mobileSidebarOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setInstallOpen: (installOpen) => set({ installOpen }),
  setSettingsTab: (settingsTab) => set({ settingsTab }),
  openSettings: (settingsTab) => set({ settingsOpen: true, settingsTab }),
  openConversationDialog: (type, conversationId) =>
    set({ conversationDialog: { type, conversationId } }),
  closeConversationDialog: () => set({ conversationDialog: null }),
  setSpeakingMessageId: (speakingMessageId) => set({ speakingMessageId }),
  openVoiceSession: (conversationId) => set({ voiceSession: { conversationId: conversationId ?? null } }),
  closeVoiceSession: () => set({ voiceSession: null }),
}))
