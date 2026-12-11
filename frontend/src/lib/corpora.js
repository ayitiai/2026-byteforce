/**
 * Legal corpora the assistant can search. The ids are the backend identifiers
 * (API contract, README-INTEGRATION.md §4.1 and §4.7); users only ever see the
 * labels, never the ids, which contain the technical term "RAG".
 *
 * The cross-corpus search is a search mode, not a corpus: it lets the backend
 * query every corpus the user is allowed to search.
 */
export const GLOBAL_CORPUS_ID = 'GLOBAL_MULTI_CORPUS_RAG'

export const KNOWN_CORPORA = [
  { id: 'CONSTITUTIONAL_RAG', label: 'Constitution', description: 'Constitution haïtienne', documentType: 'constitution' },
  { id: 'PENAL_RAG', label: 'Code pénal', description: 'Code pénal haïtien', documentType: 'code' },
]

/** Search scope stored in preferences and sent with each question. */
export const DEFAULT_CORPUS_SELECTION = { mode: 'global', corpora: [] }

/** Statuses reported by the discovery endpoint; anything else is treated as unavailable. */
export const CORPUS_STATUSES = {
  available: { label: 'Disponible', tone: 'success' },
  empty: { label: 'Aucun document disponible', tone: 'neutral' },
  indexing: { label: 'Indexation en cours', tone: 'warning' },
  maintenance: { label: 'En maintenance', tone: 'warning' },
  unavailable: { label: 'Indisponible', tone: 'danger' },
  planned: { label: 'Bientôt disponible', tone: 'neutral' },
}

export function corpusStatusLabel(status) {
  return (CORPUS_STATUSES[status] ?? CORPUS_STATUSES.unavailable).label
}

/**
 * Corpus list from the deployment configuration: declared ids are
 * available, the other known corpora are shown as planned.
 */
export function corporaFromConfig(availableIds = []) {
  return {
    globalAvailable: availableIds.includes(GLOBAL_CORPUS_ID),
    corpora: KNOWN_CORPORA.map((corpus) => ({
      ...corpus,
      status: availableIds.includes(corpus.id) ? 'available' : 'planned',
      documentCount: null,
      lastSyncedAt: null,
    })),
  }
}

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : '')

/**
 * Normalizes GET /api/v1/corpora. Unknown corpora are added dynamically with
 * the label the server gives; an entry without a usable label is skipped so
 * that no technical id is ever displayed.
 */
export function corporaFromDiscovery(body) {
  const entries = Array.isArray(body?.corpora) ? body.corpora : Array.isArray(body) ? body : []
  const byId = new Map(KNOWN_CORPORA.map((corpus) => [corpus.id, corpus]))
  let globalAvailable = false
  const corpora = []

  for (const entry of entries) {
    const id = text(entry?.id ?? entry?.corpus_id).toUpperCase()
    if (!id) continue
    const status = CORPUS_STATUSES[entry.status] ? entry.status : 'unavailable'
    if (id === GLOBAL_CORPUS_ID) {
      globalAvailable = status === 'available'
      continue
    }
    const known = byId.get(id)
    const label = text(entry.label) || known?.label
    if (!label) continue
    corpora.push({
      id,
      label,
      description: text(entry.description) || known?.description || '',
      documentType: text(entry.document_type) || known?.documentType || '',
      jurisdiction: text(entry.jurisdiction),
      status,
      documentCount: Number.isFinite(entry.document_count) ? entry.document_count : null,
      sourceCount: Number.isFinite(entry.source_count) ? entry.source_count : null,
      indexedChunkCount: Number.isFinite(entry.indexed_chunk_count) ? entry.indexed_chunk_count : null,
      lastSyncedAt: text(entry.last_synced_at) || null,
    })
  }
  return { globalAvailable, corpora }
}

export function isCorpusAvailable(corpus) {
  return corpus?.status === 'available'
}

/** Keeps only available corpora; falls back to the global search when none is left. */
export function sanitizeCorpusSelection(selection, corpora) {
  const available = new Set(corpora.filter(isCorpusAvailable).map(({ id }) => id))
  const ids = Array.isArray(selection?.corpora) ? selection.corpora : []
  const kept = [...new Set(ids)].filter((id) => available.has(id))
  if (selection?.mode !== 'targeted' || !kept.length) return DEFAULT_CORPUS_SELECTION
  return { mode: 'targeted', corpora: kept }
}

/** Toggles one corpus; unchecking the last one returns to the global search. */
export function toggleCorpus(selection, id) {
  const current = selection?.mode === 'targeted' ? selection.corpora : []
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  return next.length ? { mode: 'targeted', corpora: next } : DEFAULT_CORPUS_SELECTION
}

/** Request fields: `corpora: []` in global mode means "every corpus the user may search". */
export function corpusRequestFields(selection) {
  return selection?.mode === 'targeted' && selection.corpora.length
    ? { search_mode: 'targeted', corpora: [...selection.corpora] }
    : { search_mode: 'global', corpora: [] }
}

/** User-facing name of a corpus id; never the id itself. */
export function corpusLabel(id, corpora = []) {
  return corpora.find((corpus) => corpus.id === id)?.label
    ?? KNOWN_CORPORA.find((corpus) => corpus.id === id)?.label
    ?? (id === GLOBAL_CORPUS_ID ? 'Tous les textes' : 'Autres textes')
}

const interpolate = (value, values = {}) =>
  Object.entries(values).reduce((result, [key, item]) => result.replaceAll(`{${key}}`, String(item)), value)

/** Short label of the active scope, for the selector trigger; `t` is the i18n function. */
export function selectionLabel(selection, corpora = [], t = interpolate) {
  if (selection?.mode !== 'targeted' || !selection.corpora.length) return t('Tous les textes')
  if (selection.corpora.length === 1) return t(corpusLabel(selection.corpora[0], corpora))
  return t('{count} textes', { count: selection.corpora.length })
}
