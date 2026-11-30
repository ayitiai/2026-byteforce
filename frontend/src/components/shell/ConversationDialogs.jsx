import { Download, FileText, Link2Off, Printer } from 'lucide-react'
import { useState } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { stopGeneration } from '../../hooks/useChat.js'
import { downloadConversation } from '../../lib/export.js'
import { useT } from '../../lib/i18n.js'
import { useConversations } from '../../stores/conversations.store.js'
import { toast } from '../../stores/toast.store.js'
import { useUi } from '../../stores/ui.store.js'
import Button from '../ui/Button.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'
import Dialog from '../ui/Dialog.jsx'

function RenameDialog({ conversation, onClose }) {
  const t = useT()
  const updateConversation = useConversations((state) => state.updateConversation)
  const [title, setTitle] = useState(conversation.title)

  function submit(event) {
    event.preventDefault()
    if (!title.trim()) return
    updateConversation(conversation.id, { title: title.trim() })
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Renommer la conversation')}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>{t('Annuler')}</Button>
          <Button variant="primary" type="submit" form="jp-rename-form" disabled={!title.trim()}>
            {t('Enregistrer')}
          </Button>
        </>
      }
    >
      <form id="jp-rename-form" onSubmit={submit}>
        <label htmlFor="jp-rename-input" className="sr-only">{t('Titre de la conversation')}</label>
        <input
          id="jp-rename-input"
          data-autofocus
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
          onFocus={(event) => event.target.select()}
          className="h-10 w-full rounded-xl border border-line-strong bg-canvas px-3 text-sm text-fg outline-none focus:border-primary"
        />
      </form>
    </Dialog>
  )
}

function ShareDialog({ conversation, onClose, canPrint }) {
  const t = useT()
  const hasMessages = conversation.messages.length > 0

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Partager la conversation')}
      description={conversation.title}
      size="md"
      footer={<Button onClick={onClose}>{t('Fermer')}</Button>}
    >
      <div className="flex gap-3 rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed text-fg-muted">
        <Link2Off size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-fg" />
        <p>
          <strong className="block font-medium text-fg">{t('Lien de partage indisponible')}</strong>
          {t('Cette conversation n’existe que dans ce navigateur. Un lien de partage nécessite qu’elle soit enregistrée sur un serveur sécurisé, avec des droits d’accès que vous contrôlez. En attendant, vous pouvez l’exporter.')}
        </p>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Button disabled={!hasMessages} onClick={() => downloadConversation(conversation, 'md')}>
          <Download size={16} aria-hidden="true" /> {t('Markdown')}
        </Button>
        <Button disabled={!hasMessages} onClick={() => downloadConversation(conversation, 'txt')}>
          <FileText size={16} aria-hidden="true" /> {t('Texte')}
        </Button>
        <Button
          disabled={!hasMessages || !canPrint}
          title={canPrint ? undefined : t('Ouvrez la conversation pour l’imprimer.')}
          onClick={() => {
            onClose()
            setTimeout(() => window.print(), 0)
          }}
        >
          <Printer size={16} aria-hidden="true" /> {t('PDF / impression')}
        </Button>
      </div>
    </Dialog>
  )
}

/** Rename, delete and share dialogs opened from any conversation menu. */
export default function ConversationDialogs() {
  const t = useT()
  const navigate = useNavigate()
  const activeMatch = useMatch('/assistant/c/:conversationId')
  const dialog = useUi((state) => state.conversationDialog)
  const close = useUi((state) => state.closeConversationDialog)
  const conversation = useConversations((state) =>
    dialog ? state.conversations.find(({ id }) => id === dialog.conversationId) : null,
  )
  const deleteConversation = useConversations((state) => state.deleteConversation)

  if (!dialog || !conversation) return null

  if (dialog.type === 'rename') return <RenameDialog conversation={conversation} onClose={close} />
  if (dialog.type === 'share') {
    const canPrint = activeMatch?.params.conversationId === conversation.id
    return <ShareDialog conversation={conversation} onClose={close} canPrint={canPrint} />
  }

  return (
    <ConfirmDialog
      open
      onClose={close}
      danger
      title={t('Supprimer la conversation ?')}
      description={t('« {title} » sera définitivement supprimée de ce navigateur.', { title: conversation.title })}
      confirmLabel={t('Supprimer')}
      onConfirm={() => {
        stopGeneration(conversation.id)
        deleteConversation(conversation.id)
        if (activeMatch?.params.conversationId === conversation.id) navigate('/assistant')
        toast({ tone: 'success', title: t('Conversation supprimée') })
      }}
    />
  )
}
