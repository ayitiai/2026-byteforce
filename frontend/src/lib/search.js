// Accent- and case-insensitive folding that keeps one character per input
// character, so match offsets can be used on the original text.
export function foldText(text) {
  return Array.from(text, (char) => {
    const folded = char.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase()
    return folded.length === 1 ? folded : char.toLocaleLowerCase().slice(0, 1) || char
  }).join('')
}

const SNIPPET_RADIUS = 48

function snippetAround(text, index, length) {
  const chars = Array.from(text)
  const start = Math.max(0, index - SNIPPET_RADIUS)
  const end = Math.min(chars.length, index + length + SNIPPET_RADIUS)
  const prefix = start > 0 ? '…' : ''
  return {
    // Replace each whitespace character one-for-one: collapsing runs would shift
    // the highlight offsets computed from the original text.
    text: `${prefix}${chars.slice(start, end).join('')}${end < chars.length ? '…' : ''}`.replace(/\s/g, ' '),
    start: index - start + prefix.length,
    length,
  }
}

/**
 * Local search over conversation titles and message contents.
 * Returns matches ordered by title hits first, then most recent.
 */
export function searchConversations(conversations, query) {
  const needle = foldText(query.trim())
  if (!needle) return []
  const needleLength = Array.from(needle).length

  const results = []
  for (const conversation of conversations) {
    const foldedTitle = foldText(conversation.title)
    const titleIndex = foldedTitle.indexOf(needle)
    let snippet = null
    for (const message of conversation.messages) {
      const folded = foldText(message.content ?? '')
      const index = folded.indexOf(needle)
      if (index >= 0) {
        // indexOf works on UTF-16 units; convert to a code point offset.
        snippet = snippetAround(message.content, Array.from(folded.slice(0, index)).length, needleLength)
        break
      }
    }
    if (titleIndex >= 0 || snippet) {
      results.push({
        conversation,
        titleMatch:
          titleIndex >= 0
            ? { start: Array.from(foldedTitle.slice(0, titleIndex)).length, length: needleLength }
            : null,
        snippet,
      })
    }
  }

  return results.sort(
    (a, b) =>
      Number(Boolean(b.titleMatch)) - Number(Boolean(a.titleMatch)) ||
      b.conversation.updatedAt.localeCompare(a.conversation.updatedAt),
  )
}
