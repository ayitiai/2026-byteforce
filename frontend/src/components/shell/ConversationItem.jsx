import { LoaderCircle, MoreHorizontal } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useConversationActions } from '../../hooks/useConversationActions.js'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { useConversations } from '../../stores/conversations.store.js'
import Menu from '../ui/Menu.jsx'

export default function ConversationItem({ conversation }) {
  const t = useT()
  const pending = useConversations((state) => Boolean(state.pending[conversation.id]))
  const actions = useConversationActions(conversation)

  return (
    <li className="group/item relative">
      <NavLink
        to={`/assistant/c/${conversation.id}`}
        title={conversation.title}
        className={({ isActive }) =>
          cx(
            'flex h-9 items-center rounded-xl pl-3 pr-9 text-sm transition-colors',
            isActive ? 'bg-hover font-medium text-fg' : 'text-fg-muted hover:bg-hover hover:text-fg',
          )
        }
      >
        <span className="truncate">{conversation.title}</span>
        {pending && (
          <LoaderCircle size={14} className="ml-auto shrink-0 animate-spin text-primary" aria-label={t('Réponse en cours')} />
        )}
      </NavLink>
      <Menu
        label={t('Actions pour {title}', { title: conversation.title })}
        placement="bottom-end"
        items={actions}
        trigger={(triggerProps) => (
          <button
            type="button"
            {...triggerProps}
            aria-label={t('Actions pour {title}', { title: conversation.title })}
            className={cx(
              'absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-fg-muted transition-opacity hover:bg-line hover:text-fg aria-expanded:opacity-100 focus-visible:opacity-100',
              'opacity-0 group-hover/item:opacity-100 group-has-[a.active]/item:opacity-100 [@media(hover:none)]:opacity-100',
            )}
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </button>
        )}
      />
    </li>
  )
}
