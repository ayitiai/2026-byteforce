import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { citationLabel, normalizeCitation } from '../lib/citations.js'

/** Library entry for a saved assistant answer. */
export function answerItem({ conversationId, conversationTitle, message }) {
  return {
    key: `answer:${message.id}`,
    kind: 'answer',
    title: conversationTitle,
    content: message.content,
    conversationId,
  }
}

/** Library entry for a saved legal source. */
export function sourceItem({ conversationId, citation }) {
  const { document, article, excerpt, url } = normalizeCitation(citation)
  return {
    key: `source:${document}|${article}`,
    kind: 'source',
    title: citationLabel(citation),
    content: excerpt,
    url,
    conversationId,
  }
}

// Saved in this browser only, until a backend library exists.
export const useLibrary = create(
  persist(
    (set, get) => ({
      items: [],
      toggleItem: (item) => {
        const { items } = get()
        set({
          items: items.some(({ key }) => key === item.key)
            ? items.filter(({ key }) => key !== item.key)
            : [{ ...item, savedAt: new Date().toISOString() }, ...items],
        })
      },
      removeItem: (key) => set({ items: get().items.filter((item) => item.key !== key) }),
      /** Undo of removeItem: back where it was, with its original date. */
      restoreItem: (item, index) => {
        const { items } = get()
        if (items.some(({ key }) => key === item.key)) return
        set({ items: items.toSpliced(index, 0, item) })
      },
      clearItems: () => set({ items: [] }),
    }),
    {
      name: 'juripredict.library.v1',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ items }) => ({ items }),
    },
  ),
)
