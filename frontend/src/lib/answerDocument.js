import { citationLabel, normalizeCitation } from './citations.js'
import { safeFilename } from './export.js'

// Generated in the browser: the legal content never leaves this device. The
// libraries are loaded only when a document is requested.

export const DISCLAIMER =
  'Information juridique générée automatiquement par JuriPredict à partir des sources citées. ' +
  'Ce n’est pas un avis juridique. Le corpus de démonstration n’est pas vérifié juridiquement : ' +
  'vérifiez toujours le texte officiel publié au Moniteur avant toute utilisation.'

const STATUS_LABELS = {
  verified: 'vérifiée',
  unverified: 'non vérifiée',
  to_be_verified: 'à vérifier',
}

/** Markdown answer → ordered blocks (heading, bullet, paragraph) with plain text. */
export function markdownBlocks(markdown = '') {
  const plain = (line) => line
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1')
    .trim()
  const blocks = []
  let paragraph = []
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: plain(paragraph.join(' ')) })
    paragraph = []
  }
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) { flush(); continue }
    const heading = line.match(/^#{1,6}\s+(.*)$/)
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/)
    if (heading) { flush(); blocks.push({ type: 'heading', text: plain(heading[1]) }); continue }
    if (bullet) { flush(); blocks.push({ type: 'bullet', text: plain(bullet[1]) }); continue }
    paragraph.push(line)
  }
  flush()
  return blocks.filter((block) => block.text)
}

function sourceLine(citation, index) {
  const source = normalizeCitation(citation)
  const status = STATUS_LABELS[source.verificationStatus] ?? (source.verified ? 'vérifiée' : 'non vérifiée')
  const details = [source.page && `page ${source.page}`, source.version, `statut : ${status}`].filter(Boolean).join(' — ')
  return `[${index + 1}] ${citationLabel(citation)}${details ? ` (${details})` : ''}`
}

/** Everything a downloaded answer contains, independent of the file format. */
export function answerDocument({ message, question, conversationTitle }) {
  const created = message.createdAt ? new Date(message.createdAt) : new Date()
  return {
    title: conversationTitle || 'Réponse JuriPredict',
    date: created.toLocaleString('fr'),
    question: question ?? '',
    blocks: markdownBlocks(message.content),
    warnings: (message.warnings ?? []).map((warning) => warning.message).filter(Boolean),
    limitations: (message.limitations ?? []).filter(Boolean),
    sources: (message.citations ?? []).map(sourceLine),
    disclaimer: DISCLAIMER,
  }
}

function filename(document, extension) {
  const day = new Date().toISOString().slice(0, 10)
  return `${safeFilename(document.title)}-${day}.${extension}`
}

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

function sections(doc) {
  return [
    ['Avertissements', doc.warnings],
    ['Limites', doc.limitations],
    ['Sources citées', doc.sources],
  ].filter(([, items]) => items.length)
}

/** Word (.docx) */
export async function downloadAnswerDocx(doc) {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import('docx')
  const children = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(doc.title)] }),
    new Paragraph({ children: [new TextRun({ text: doc.date, italics: true })] }),
  ]
  if (doc.question) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Question')] }))
    children.push(new Paragraph({ children: [new TextRun(doc.question)] }))
  }
  children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun('Réponse')] }))
  for (const block of doc.blocks) {
    if (block.type === 'heading') children.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(block.text)] }))
    else if (block.type === 'bullet') children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(block.text)] }))
    else children.push(new Paragraph({ children: [new TextRun(block.text)] }))
  }
  for (const [heading, items] of sections(doc)) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(heading)] }))
    for (const item of items) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(item)] }))
  }
  children.push(new Paragraph({ children: [new TextRun({ text: doc.disclaimer, italics: true, size: 18 })] }))
  const file = new Document({ creator: 'JuriPredict', title: doc.title, sections: [{ children }] })
  saveBlob(await Packer.toBlob(file), filename(doc, 'docx'))
}

/** PDF (A4, standard fonts: French and Kreyòl accents are covered by WinAnsi). */
export async function downloadAnswerPdf(doc) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const margin = 20
  const width = pdf.internal.pageSize.getWidth() - margin * 2
  const bottom = pdf.internal.pageSize.getHeight() - margin
  let y = margin
  const write = (text, { size = 11, style = 'normal', indent = 0, gap = 2 } = {}) => {
    pdf.setFont('helvetica', style)
    pdf.setFontSize(size)
    const lines = pdf.splitTextToSize(text, width - indent)
    const lineHeight = size * 0.45
    for (const line of lines) {
      if (y + lineHeight > bottom) { pdf.addPage(); y = margin }
      pdf.text(line, margin + indent, y)
      y += lineHeight
    }
    y += gap
  }
  write(doc.title, { size: 16, style: 'bold' })
  write(doc.date, { size: 9, style: 'italic', gap: 4 })
  if (doc.question) {
    write('Question', { size: 12, style: 'bold' })
    write(doc.question, { gap: 4 })
  }
  write('Réponse', { size: 12, style: 'bold' })
  for (const block of doc.blocks) {
    if (block.type === 'heading') write(block.text, { size: 11, style: 'bold' })
    else if (block.type === 'bullet') write(`• ${block.text}`, { indent: 4 })
    else write(block.text)
  }
  for (const [heading, items] of sections(doc)) {
    y += 2
    write(heading, { size: 12, style: 'bold' })
    for (const item of items) write(`• ${item}`, { size: 10, indent: 4 })
  }
  y += 4
  write(doc.disclaimer, { size: 8, style: 'italic' })
  saveBlob(pdf.output('blob'), filename(doc, 'pdf'))
}
