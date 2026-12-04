import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISCLAIMER, answerDocument, downloadAnswerDocx, downloadAnswerPdf, markdownBlocks } from './answerDocument.js'

const MESSAGE = {
  id: 'a1',
  role: 'assistant',
  content: '## Conditions\n\nSelon la Constitution, il faut :\n- être **haïtien d’origine** [1] ;\n- avoir 35 ans [1].\n\nKreyòl : yon moun dwe gen 35 an.',
  createdAt: '2026-12-03T10:00:00Z',
  citations: [{ source_id: 'c1', document: 'Constitution de 1987', article: '135', page: '31', verified: false, verification_status: 'unverified' }],
  warnings: [{ type: 'amended_article', message: 'Article 135 modifié en 2011.' }],
  limitations: ['Corpus de démonstration non vérifié.'],
}

let saved
beforeEach(() => {
  saved = null
  URL.createObjectURL = vi.fn((blob) => { saved = blob; return 'blob:file' })
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

// jsdom's Blob is not the fetch Blob: read it with FileReader.
const bytes = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(new Uint8Array(reader.result))
  reader.onerror = () => reject(reader.error)
  reader.readAsArrayBuffer(blob)
})

describe('answer documents', () => {
  it('turns Markdown into headings, bullets and paragraphs without syntax', () => {
    expect(markdownBlocks(MESSAGE.content)).toEqual([
      { type: 'heading', text: 'Conditions' },
      { type: 'paragraph', text: 'Selon la Constitution, il faut :' },
      { type: 'bullet', text: 'être haïtien d’origine [1] ;' },
      { type: 'bullet', text: 'avoir 35 ans [1].' },
      { type: 'paragraph', text: 'Kreyòl : yon moun dwe gen 35 an.' },
    ])
  })

  it('keeps the question, warnings, limitations, unverified sources and the disclaimer', () => {
    const doc = answerDocument({ message: MESSAGE, question: 'Quelles conditions ?', conversationTitle: 'Président' })
    expect(doc.question).toBe('Quelles conditions ?')
    expect(doc.warnings).toEqual(['Article 135 modifié en 2011.'])
    expect(doc.limitations).toEqual(['Corpus de démonstration non vérifié.'])
    expect(doc.sources).toEqual(['[1] Constitution de 1987 · Art. 135 (page 31 — statut : non vérifiée)'])
    expect(doc.disclaimer).toBe(DISCLAIMER)
  })

  it('produces a Word file containing the answer and the disclaimer', async () => {
    await downloadAnswerDocx(answerDocument({ message: MESSAGE, question: 'Quelles conditions ?', conversationTitle: 'Président' }))
    const data = await bytes(saved)
    expect(String.fromCharCode(data[0], data[1])).toBe('PK') // .docx is a ZIP package
    // fflate is the ZIP library docx itself uses.
    const { unzipSync, strFromU8 } = await import('fflate')
    const xml = strFromU8(unzipSync(data)['word/document.xml'])
    expect(xml).toContain('être haïtien d’origine [1] ;')
    expect(xml).toContain('Kreyòl : yon moun dwe gen 35 an.')
    expect(xml).toContain('statut : non vérifiée')
    expect(xml).toContain('Ce n’est pas un avis juridique.')
  })

  it('produces a PDF file', async () => {
    await downloadAnswerPdf(answerDocument({ message: MESSAGE, question: 'Quelles conditions ?' }))
    const data = await bytes(saved)
    expect(new TextDecoder().decode(data.slice(0, 5))).toBe('%PDF-')
    expect(saved.type).toBe('application/pdf')
  })
})
