import { citationLabel, normalizeCitation } from './citations.js'

function saveFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function safeFilename(title) {
  return title.replace(/[<>:"/\\|?*]/g, '-').slice(0, 60) || 'conversation'
}

function formatCitations(citations = []) {
  if (!citations.length) return ''
  const lines = citations.map((source, index) => {
    const { jurisdiction, version, date, url } = normalizeCitation(source)
    const details = [jurisdiction, version, date].filter(Boolean).join(', ')
    return `${index + 1}. ${citationLabel(source)}${details ? ` (${details})` : ''}${url ? ` — ${url}` : ''}`
  })
  return `\n\nSources retournées par le service :\n${lines.join('\n')}`
}

function formatLimitations(limitations = []) {
  if (!limitations.length) return ''
  return `\n\nLimites :\n${limitations.map((item) => `- ${item}`).join('\n')}`
}

export function conversationToMarkdown(conversation) {
  return conversation.messages
    .map((message) => {
      const heading = message.role === 'user' ? 'Vous' : 'JuriPredict'
      const files = message.attachments?.length
        ? `\n\nPièces jointes : ${message.attachments.map((file) => file.name).join(', ')}`
        : ''
      return `## ${heading} — ${new Date(message.createdAt).toLocaleString('fr')}\n\n${message.content}${files}${formatLimitations(message.limitations)}${formatCitations(message.citations)}`
    })
    .join('\n\n---\n\n')
}

export function downloadConversation(conversation, format) {
  const isMarkdown = format === 'md'
  saveFile(
    `# ${conversation.title}\n\n${conversationToMarkdown(conversation)}`,
    `${safeFilename(conversation.title)}.${isMarkdown ? 'md' : 'txt'}`,
    isMarkdown ? 'text/markdown' : 'text/plain',
  )
}

export function downloadJson(data, filename) {
  saveFile(JSON.stringify(data, null, 2), filename, 'application/json')
}
