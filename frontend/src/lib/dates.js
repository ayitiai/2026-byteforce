const DAY = 24 * 60 * 60 * 1000

export const HISTORY_GROUPS = [
  { id: 'today', label: 'Aujourd’hui' },
  { id: 'yesterday', label: 'Hier' },
  { id: 'week', label: '7 derniers jours' },
  { id: 'month', label: '30 derniers jours' },
  { id: 'older', label: 'Plus ancien' },
]

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function historyGroupId(isoDate, now = new Date()) {
  const days = Math.round((startOfDay(now) - startOfDay(new Date(isoDate))) / DAY)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return 'week'
  if (days < 30) return 'month'
  return 'older'
}

/** Groups conversations (most recent first) into the sidebar date sections. */
export function groupByDate(conversations, now = new Date()) {
  const sorted = [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return HISTORY_GROUPS.map((group) => ({
    ...group,
    items: sorted.filter((conversation) => historyGroupId(conversation.updatedAt, now) === group.id),
  })).filter((group) => group.items.length)
}

const timeFormat = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' })
const dateFormat = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function formatMessageTime(isoDate, now = new Date()) {
  const date = new Date(isoDate)
  return historyGroupId(isoDate, now) === 'today' ? timeFormat.format(date) : dateFormat.format(date)
}
