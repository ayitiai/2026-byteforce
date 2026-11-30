/**
 * Legal statuses the backend may report for a text. The interface never
 * infers a status: an absent value stays absent, an unknown one is "Inconnu".
 */
export const LEGAL_STATUSES = {
  in_force: { label: 'En vigueur', tone: 'success' },
  repealed: { label: 'Abrogé', tone: 'danger' },
  amended: { label: 'Modifié', tone: 'warning' },
  historical: { label: 'Version historique', tone: 'neutral' },
  to_be_verified: { label: 'Statut à vérifier', tone: 'warning' },
  unknown: { label: 'Statut inconnu', tone: 'neutral' },
}

const text = (value) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '')

function legalStatus(value) {
  const key = text(value).toLowerCase()
  if (!key) return ''
  return LEGAL_STATUSES[key] ? key : 'unknown'
}

/**
 * Normalizes a citation from the backend contract (document, article,
 * source_url…), from the multi-corpus `sources` shape (document_title,
 * article_number, corpus_id, content_excerpt…) or from older stored messages.
 * Every date keeps its own meaning: publication, entry into force, amendment
 * and indexing are never merged; `date` is a date whose meaning was not given.
 * @param {object} raw
 */
export function normalizeCitation(raw = {}) {
  const score = Number(raw.relevance_score)
  const quoteType = text(raw.quote_type).toLowerCase()
  return {
    id: raw.id ?? raw.source_id ?? null,
    documentId: text(raw.document_id),
    document: text(raw.document ?? raw.document_title ?? raw.title),
    article: text(raw.article ?? raw.article_number),
    title: raw.document || raw.document_title ? text(raw.title) : '',
    documentType: text(raw.document_type),
    corpusId: text(raw.corpus_id),
    jurisdiction: text(raw.jurisdiction),
    chapter: text(raw.chapter),
    section: text(raw.section),
    page: text(raw.page),
    version: text(raw.version ?? raw.document_version),
    date: text(raw.date),
    publicationDate: text(raw.publication_date ?? raw.published_at),
    effectiveDate: text(raw.effective_date),
    amendmentDate: text(raw.amendment_date),
    indexedAt: text(raw.indexed_at),
    legalStatus: legalStatus(raw.legal_status),
    url: text(raw.source_url ?? raw.url),
    reference: text(raw.source_reference),
    excerpt: text(raw.excerpt ?? raw.content_excerpt),
    // 'direct' (verbatim passage) or 'paraphrase'; empty when the backend does not say.
    quoteType: quoteType === 'direct' || quoteType === 'paraphrase' ? quoteType : '',
    verified: raw.verified === true || raw.verification_status === 'verified',
    verificationStatus: text(raw.verification_status),
    // Technical retrieval score: never a measure of legal certainty.
    relevanceScore: raw.relevance_score != null && Number.isFinite(score) ? score : null,
  }
}

const dateFormat = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric' })

/** Formats an ISO date for display; other strings are shown unchanged. */
export function formatCitationDate(value) {
  if (!value) return ''
  if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value
  // A date without time is a calendar date: read it locally, not as UTC midnight.
  const [, year, month, day] = value.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? []
  const date = year ? new Date(Number(year), Number(month) - 1, Number(day)) : new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}

export function citationLabel(citation) {
  const { document, article } = normalizeCitation(citation)
  return [document, article && `Art. ${article}`].filter(Boolean).join(' · ') || 'Source juridique'
}

/** Only http(s) links from the backend are rendered: no javascript:, data: or relative URLs. */
export function safeExternalUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return ''
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : ''
  } catch {
    return ''
  }
}

/**
 * Link to the source document, opened at the cited page for a PDF
 * (`#page=N`, understood by browser PDF viewers and by a future in-app viewer).
 */
export function documentUrl(citation) {
  const { url: raw, page } = normalizeCitation(citation)
  const url = safeExternalUrl(raw)
  if (!url) return ''
  if (page && /^\d+$/.test(page) && /\.pdf(?:$|\?)/i.test(url) && !url.includes('#')) return `${url}#page=${page}`
  return url
}

/** One plain-text reference line, built only from the fields the backend sent. */
export function formatReference(citation, { corpusName } = {}) {
  const c = normalizeCitation(citation)
  const parts = [
    c.document || 'Document non précisé',
    c.article && `art. ${c.article}`,
    c.chapter,
    c.section,
    c.page && `p. ${c.page}`,
    c.version && `version : ${c.version}`,
    c.corpusId && corpusName && `corpus : ${corpusName(c.corpusId)}`,
    c.reference && `réf. ${c.reference}`,
  ].filter(Boolean)
  return `${parts.join(', ')}${c.url ? ` — ${c.url}` : ''}`
}

export function formatReferences(citations = [], options) {
  return citations.map((citation, index) => `[${index + 1}] ${formatReference(citation, options)}`).join('\n')
}
