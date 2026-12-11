import { describe, expect, it } from 'vitest'
import {
  corporaFromConfig,
  corporaFromDiscovery,
  corpusLabel,
  corpusRequestFields,
  DEFAULT_CORPUS_SELECTION,
  sanitizeCorpusSelection,
  selectionLabel,
  toggleCorpus,
} from './corpora.js'

const available = corporaFromConfig(['GLOBAL_MULTI_CORPUS_RAG', 'PENAL_RAG', 'CONSTITUTIONAL_RAG']).corpora

describe('corpus registry', () => {
  it('only marks the corpora declared by the configuration as available', () => {
    const { globalAvailable, corpora } = corporaFromConfig(['PENAL_RAG'])
    expect(globalAvailable).toBe(false)
    expect(Object.fromEntries(corpora.map(({ id, status }) => [id, status]))).toEqual({
      CONSTITUTIONAL_RAG: 'planned',
      PENAL_RAG: 'available',
    })
  })

  it('reads the discovery endpoint, adds labeled corpora and skips unlabeled ones', () => {
    const { globalAvailable, corpora } = corporaFromDiscovery({
      corpora: [
        { id: 'GLOBAL_MULTI_CORPUS_RAG', status: 'available' },
        { id: 'PENAL_RAG', status: 'maintenance', document_count: 3 },
        { id: 'CIVIL_RAG', label: 'Code civil', status: 'available' },
        { id: 'MYSTERY_RAG', status: 'available' },
        { id: 'CONSTITUTIONAL_RAG', status: 'weird' },
      ],
    })
    expect(globalAvailable).toBe(true)
    expect(corpora.map(({ id, label, status }) => [id, label, status])).toEqual([
      ['PENAL_RAG', 'Code pénal', 'maintenance'],
      ['CIVIL_RAG', 'Code civil', 'available'],
      ['CONSTITUTIONAL_RAG', 'Constitution', 'unavailable'],
    ])
    expect(corpora[0].documentCount).toBe(3)
  })

  it('never displays a technical id', () => {
    expect(corpusLabel('PENAL_RAG')).toBe('Code pénal')
    expect(corpusLabel('UNKNOWN_RAG')).toBe('Autres textes')
    expect(corpusLabel('GLOBAL_MULTI_CORPUS_RAG')).toBe('Tous les textes')
  })
})

describe('corpus selection', () => {
  it('toggles corpora and returns to the global search when none is left', () => {
    let selection = toggleCorpus(DEFAULT_CORPUS_SELECTION, 'PENAL_RAG')
    expect(selection).toEqual({ mode: 'targeted', corpora: ['PENAL_RAG'] })
    selection = toggleCorpus(selection, 'CONSTITUTIONAL_RAG')
    expect(selection.corpora).toEqual(['PENAL_RAG', 'CONSTITUTIONAL_RAG'])
    selection = toggleCorpus(toggleCorpus(selection, 'PENAL_RAG'), 'CONSTITUTIONAL_RAG')
    expect(selection).toEqual(DEFAULT_CORPUS_SELECTION)
  })

  it('drops unavailable corpora before sending', () => {
    const partial = corporaFromConfig(['PENAL_RAG']).corpora
    expect(sanitizeCorpusSelection({ mode: 'targeted', corpora: ['PENAL_RAG', 'CONSTITUTIONAL_RAG'] }, partial))
      .toEqual({ mode: 'targeted', corpora: ['PENAL_RAG'] })
    expect(sanitizeCorpusSelection({ mode: 'targeted', corpora: ['CONSTITUTIONAL_RAG'] }, partial)).toEqual(DEFAULT_CORPUS_SELECTION)
    expect(sanitizeCorpusSelection(undefined, partial)).toEqual(DEFAULT_CORPUS_SELECTION)
  })

  it('maps the selection to the request fields', () => {
    expect(corpusRequestFields(DEFAULT_CORPUS_SELECTION)).toEqual({ search_mode: 'global', corpora: [] })
    expect(corpusRequestFields({ mode: 'targeted', corpora: ['PENAL_RAG'] })).toEqual({ search_mode: 'targeted', corpora: ['PENAL_RAG'] })
  })

  it('labels the active scope', () => {
    expect(selectionLabel(DEFAULT_CORPUS_SELECTION, available)).toBe('Tous les textes')
    expect(selectionLabel({ mode: 'targeted', corpora: ['CONSTITUTIONAL_RAG'] }, available)).toBe('Constitution')
    expect(selectionLabel({ mode: 'targeted', corpora: ['CONSTITUTIONAL_RAG', 'PENAL_RAG'] }, available)).toBe('2 textes')
  })
})
