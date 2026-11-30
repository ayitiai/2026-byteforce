import { Archive, ArchiveRestore, Download, FileText, Pencil, Pin, PinOff, Printer, Share2, Trash2 } from 'lucide-react'
import { downloadConversation } from '../lib/export.js'
import { useConversations } from '../stores/conversations.store.js'
import { toast } from '../stores/toast.store.js'
import { useUi } from '../stores/ui.store.js'
import { useT } from '../lib/i18n.js'

/** Menu items shared by the sidebar entry and the conversation header. */
export function useConversationActions(conversation, { includeExport = false } = {}) {
  const t = useT()
  const updateConversation = useConversations((state) => state.updateConversation)
  const openDialog = useUi((state) => state.openConversationDialog)
  if (!conversation) return []

  const hasMessages = conversation.messages.length > 0
  return [
    {
      id: 'share',
      label: t('Partager'),
      icon: Share2,
      onSelect: () => openDialog('share', conversation.id),
    },
    {
      id: 'rename',
      label: t('Renommer'),
      icon: Pencil,
      onSelect: () => openDialog('rename', conversation.id),
    },
    {
      id: 'pin',
      label: t(conversation.pinned ? 'Désépingler' : 'Épingler'),
      icon: conversation.pinned ? PinOff : Pin,
      onSelect: () => updateConversation(conversation.id, { pinned: !conversation.pinned }),
    },
    {
      id: 'archive',
      label: t(conversation.archived ? 'Restaurer' : 'Archiver'),
      icon: conversation.archived ? ArchiveRestore : Archive,
      onSelect: () => {
        updateConversation(conversation.id, { archived: !conversation.archived })
        toast({
          tone: 'success',
          title: t(conversation.archived ? 'Conversation restaurée' : 'Conversation archivée'),
        })
      },
    },
    ...(includeExport
      ? [
          {
            id: 'export-md',
            label: t('Exporter en Markdown'),
            icon: Download,
            separatorBefore: true,
            disabled: !hasMessages,
            onSelect: () => downloadConversation(conversation, 'md'),
          },
          {
            id: 'export-txt',
            label: t('Exporter en texte'),
            icon: FileText,
            disabled: !hasMessages,
            onSelect: () => downloadConversation(conversation, 'txt'),
          },
          {
            id: 'print',
            label: t('Imprimer ou enregistrer en PDF'),
            icon: Printer,
            disabled: !hasMessages,
            onSelect: () => window.print(),
          },
        ]
      : []),
    {
      id: 'delete',
      label: t('Supprimer'),
      icon: Trash2,
      danger: true,
      separatorBefore: true,
      onSelect: () => openDialog('delete', conversation.id),
    },
  ]
}
