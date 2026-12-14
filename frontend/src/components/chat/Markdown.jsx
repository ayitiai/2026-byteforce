import { Fragment } from 'react'
import { safeExternalUrl } from '../../lib/citations.js'

// Minimal Markdown renderer for assistant answers. It only produces React
// elements: raw HTML is never interpreted, and links go through
// safeExternalUrl (http/https only). Supported syntax: paragraphs, line breaks,
// # headings, bullet and numbered lists, blockquotes, fenced code, inline code,
// bold, italic and [text](url) links. Everything else stays literal text, which
// keeps an unexpected backend format readable instead of losing content.
// Reference markers ([1], [1, 2]) go through `renderCitation(number)` when the
// caller gives one; a number it does not know (it returns null) stays text.
const INLINE_PATTERN = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|(?<![\w*])\*[^*\n]+\*(?![\w*])|(?<![\w_])_[^_\n]+_(?![\w_]))/g
const MARKER_PATTERN = /\[\d{1,2}(?:,\s*\d{1,2})*\]/g

function renderMarkers(text, keyPrefix, renderCitation) {
  if (!renderCitation) return [text]
  const nodes = []
  let cursor = 0
  for (const match of text.matchAll(MARKER_PATTERN)) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index))
    for (const number of match[0].match(/\d+/g)) {
      nodes.push(<Fragment key={`${keyPrefix}-${match.index}-${number}`}>{renderCitation(Number(number)) ?? `[${number}]`}</Fragment>)
    }
    cursor = match.index + match[0].length
  }
  if (cursor < text.length) nodes.push(text.slice(cursor))
  return nodes
}

function renderInline(text, keyPrefix, renderCitation) {
  const nodes = []
  let cursor = 0
  let index = 0

  for (const match of text.matchAll(INLINE_PATTERN)) {
    if (match.index > cursor) nodes.push(...renderMarkers(text.slice(cursor, match.index), `${keyPrefix}-m${index}`, renderCitation))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`

    if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{renderMarkers(token.slice(2, -2), key, renderCitation)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em]">
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('[')) {
      const link = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)
      const href = link ? safeExternalUrl(link[2]) : ''
      nodes.push(
        href ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="text-link underline underline-offset-2">
            {link[1]}
          </a>
        ) : (
          <Fragment key={key}>{link?.[1] ?? token}</Fragment>
        ),
      )
    } else {
      nodes.push(<em key={key}>{renderMarkers(token.slice(1, -1), key, renderCitation)}</em>)
    }
    cursor = match.index + token.length
  }

  if (cursor < text.length) nodes.push(...renderMarkers(text.slice(cursor), `${keyPrefix}-end`, renderCitation))
  return nodes
}

function withLineBreaks(text, keyPrefix, renderCitation) {
  const lines = text.split('\n')
  return lines.flatMap((line, index) => [
    ...renderInline(line, `${keyPrefix}-${index}`, renderCitation),
    index < lines.length - 1 ? <br key={`${keyPrefix}-br-${index}`} /> : null,
  ])
}

function parseBlocks(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let paragraph = []
  let list = null

  function flushParagraph() {
    if (!paragraph.length) return
    blocks.push({ type: 'paragraph', lines: paragraph })
    paragraph = []
  }

  function flushList() {
    if (!list) return
    blocks.push(list)
    list = null
  }

  function flushAll() {
    flushParagraph()
    flushList()
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]

    if (line.trimStart().startsWith('```')) {
      flushAll()
      const code = []
      index += 1
      while (index < lines.length && !lines[index].trimStart().startsWith('```')) {
        code.push(lines[index])
        index += 1
      }
      blocks.push({ type: 'code', text: code.join('\n') })
      continue
    }

    if (!line.trim()) {
      flushAll()
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flushAll()
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
      continue
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      flushAll()
      blocks.push({ type: 'rule' })
      continue
    }

    const quote = line.match(/^\s*>\s?(.*)$/)
    if (quote) {
      flushAll()
      blocks.push({ type: 'quote', text: quote[1] })
      continue
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/)
    const ordered = line.match(/^\s*\d{1,3}[.)]\s+(.*)$/)
    if (bullet || ordered) {
      flushParagraph()
      const orderedList = Boolean(ordered)
      if (!list || list.ordered !== orderedList) {
        flushList()
        list = { type: 'list', ordered: orderedList, items: [] }
      }
      list.items.push((bullet ?? ordered)[1])
      continue
    }

    flushList()
    paragraph.push(line)
  }

  flushAll()
  return blocks
}

export default function Markdown({ content, className, renderCitation }) {
  if (!content) return null

  return (
    <div className={className}>
      {parseBlocks(content).map((block, index) => {
        const key = `block-${index}`
        switch (block.type) {
          case 'heading':
            return (
              <p key={key} className="mb-2 mt-7 font-heading text-lg font-semibold first:mt-0" role="heading" aria-level={block.level <= 2 ? 3 : 4}>
                {renderInline(block.text, key, renderCitation)}
              </p>
            )
          case 'rule':
            return <hr key={key} className="my-4 border-line" />
          case 'quote':
            return (
              <blockquote key={key} className="border-l-2 border-line-strong pl-3 text-fg-muted">
                {withLineBreaks(block.text, key, renderCitation)}
              </blockquote>
            )
          case 'code':
            return (
              <pre key={key} className="overflow-x-auto rounded-xl bg-surface-2 p-3 text-sm leading-6">
                <code>{block.text}</code>
              </pre>
            )
          case 'list': {
            const List = block.ordered ? 'ol' : 'ul'
            return (
              <List key={key} className={block.ordered ? 'list-decimal space-y-1 pl-5' : 'list-disc space-y-1 pl-5'}>
                {block.items.map((item, itemIndex) => (
                  <li key={`${key}-${itemIndex}`}>{withLineBreaks(item, `${key}-${itemIndex}`, renderCitation)}</li>
                ))}
              </List>
            )
          }
          default:
            return <p key={key}>{withLineBreaks(block.lines.join('\n'), key, renderCitation)}</p>
        }
      })}
    </div>
  )
}
