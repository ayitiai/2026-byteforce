import { USE_MOCKS } from './config.js'
import { AI_STREAMING, ANSWER_TIMEOUT_MS } from './runtimeOptions.js'
import { ApiError, apiRequest, apiStream } from './http.js'
import { mockAnswer } from './mocks.js'

function waitFor(ms, signal) {
  return new Promise((resolve, reject) => {
    const aborted = () => reject(new ApiError('aborted', 'Vous avez arrêté la demande.'))
    if (signal?.aborted) return aborted()
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      aborted()
    }, { once: true })
  })
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : [])

/** Warnings may be plain strings or { type, message } (e.g. type "contradiction"). */
function toWarnings(value) {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? { type: 'general', message: item } : item))
    .filter((item) => isObject(item) && typeof item.message === 'string' && item.message.trim())
    .map(({ type, message }) => ({ type: typeof type === 'string' ? type : 'general', message: message.trim() }))
}

function toProcessing(value) {
  if (!isObject(value)) return null
  const retrievedDocuments = Number.isFinite(value.retrieved_documents) ? value.retrieved_documents : null
  const retrievalMode = typeof value.retrieval_mode === 'string' ? value.retrieval_mode : ''
  return retrievedDocuments === null && !retrievalMode ? null : { retrievalMode, retrievedDocuments }
}

/**
 * Normalizes an AnswerResponse (types/api.js). Throws when the backend reports
 * a failure or returns nothing usable, so nothing is ever invented. A
 * `partial` response is kept with whatever the backend actually sent.
 */
export function toAnswer(result, { demo = false, engine, language, searchMode, corpora } = {}) {
  const status = result?.status ?? 'success'
  if (status !== 'success' && status !== 'partial') {
    const message = typeof result?.message === 'string' && result.message.trim()
      ? result.message.trim()
      : 'Le service n’a pas pu produire de réponse.'
    throw new ApiError(result?.code === 'corpus_unavailable' ? 'corpus_unavailable' : 'server', message, { code: result?.code ?? '' })
  }
  const partial = status === 'partial' || result?.partial === true
  // `sources` is the multi-corpus name of the shared contract's `citations`.
  const rawSources = Array.isArray(result?.sources) && result.sources.length ? result.sources : result?.citations
  const citations = Array.isArray(rawSources) ? rawSources.filter(isObject) : []
  const answer = typeof result?.answer === 'string' ? result.answer : ''
  if (!answer.trim() && !(partial && citations.length)) {
    throw new ApiError('invalid_response', 'Le service n’a retourné aucune réponse.')
  }
  return {
    id: result.id ?? result.message_id,
    requestId: typeof result.request_id === 'string' ? result.request_id : undefined,
    content: answer,
    citations,
    limitations: strings(result.limitations),
    warnings: toWarnings(result.warnings),
    jurisdictions: Array.isArray(result.jurisdictions) ? result.jurisdictions : [],
    // What the backend reports it used; otherwise what was requested.
    engine: result.engine ?? engine,
    language: result.language ?? language,
    searchMode: result.search_mode ?? searchMode,
    corporaRequested: Array.isArray(corpora) ? corpora : [],
    corporaUsed: strings(result.corpora_used),
    processing: toProcessing(result.processing),
    // Claude post-processing (backend): the engine's own answer when it was
    // rewritten, and the in-depth analysis of a regenerated answer.
    originalContent: typeof result.original_answer === 'string' && result.original_answer.trim() ? result.original_answer : undefined,
    analysis: toAnalysis(result.analysis),
    review: toReview(result.review),
    postprocessing: toPostprocessing(result.postprocessing),
    partial,
    // The engine asks for a precision instead of answering (query understanding).
    ...(result.code === 'clarification_required' ? { clarification: true } : {}),
    // The engine refuses to answer: its texts do not cover the question.
    ...(result.code === 'insufficient_evidence' ? { abstained: true } : {}),
    demo,
  }
}

const CONFIDENCE_LEVELS = new Set(['high', 'medium', 'low'])
const CLAIM_STATUSES = new Set(['VERIFIED', 'PARTIALLY_SUPPORTED', 'UNSUPPORTED', 'INCORRECT_CITATION', 'TEMPORALLY_INVALID'])
const EVIDENCE_SITUATIONS = new Set(['SUFFICIENT', 'PARTIAL', 'CONFLICTING', 'UNVALIDATED', 'NO_SOURCE', 'AMBIGUOUS'])
const FINAL_STATUSES = new Set(['APPROVED', 'APPROVED_WITH_LIMITATIONS', 'REQUIRES_REVISION', 'BLOCKED'])
const SCORE_KEYS = ['relevance', 'legal_accuracy', 'source_fidelity', 'reasoning', 'citations', 'temporal_consistency', 'clarity', 'completeness', 'uncertainty_handling', 'consistency']

/** Quality review (scores 0 to 5) of a regenerated answer; malformed scores are dropped. */
export function toReview(value) {
  if (!isObject(value) || !isObject(value.scores)) return undefined
  const scores = Object.fromEntries(SCORE_KEYS
    .filter((key) => Number.isFinite(value.scores[key]))
    .map((key) => [key, Math.min(5, Math.max(0, value.scores[key]))]))
  const values = Object.values(scores)
  if (!values.length) return undefined
  return {
    scores,
    average: Math.round((values.reduce((sum, score) => sum + score, 0) / values.length) * 10) / 10,
    criticalErrors: strings(value.critical_errors),
    weaknesses: strings(value.weaknesses),
  }
}

/** Keeps only well-formed analysis fields; anything unexpected is dropped, never invented. */
export function toAnalysis(value) {
  if (!isObject(value) || typeof value.legal_analysis !== 'string' || !value.legal_analysis.trim()) return undefined
  const objects = (items) => (Array.isArray(items) ? items.filter(isObject) : [])
  const text = (item) => typeof item === 'string' && item.trim()
  return {
    legalAnalysis: value.legal_analysis,
    supporting: objects(value.supporting_articles)
      .filter((item) => Number.isInteger(item.source_number) && text(item.claim))
      .map(({ source_number, document, article, claim, status }) => ({
        sourceNumber: source_number,
        document: text(document) ? document : '',
        article: text(article) ? article : '',
        claim,
        status: status === 'PARTIALLY_SUPPORTED' ? 'PARTIALLY_SUPPORTED' : 'VERIFIED',
      })),
    unsupported: objects(value.unsupported_claims)
      .filter((item) => text(item.text))
      .map(({ text: claim, reason, status }) => ({ claim, reason: text(reason) ? reason : '', status: CLAIM_STATUSES.has(status) ? status : 'UNSUPPORTED' })),
    situation: EVIDENCE_SITUATIONS.has(value.situation) ? value.situation : undefined,
    // Unknown or missing decisions are never shown as an approval.
    finalStatus: FINAL_STATUSES.has(value.final_status) ? value.final_status : 'REQUIRES_REVISION',
    limitationsToDisclose: strings(value.limitations_to_disclose),
    contradictions: objects(value.contradictions)
      .filter((item) => text(item.description))
      .map(({ description, source_numbers }) => ({
        description,
        sourceNumbers: Array.isArray(source_numbers) ? source_numbers.filter(Number.isInteger) : [],
      })),
    missing: strings(value.missing_information),
    confidence: CONFIDENCE_LEVELS.has(value.confidence_level) ? value.confidence_level : 'low',
    // The demo corpus is never legally validated: review is always required.
    requiresHumanReview: true,
    disclaimer: text(value.disclaimer) ? value.disclaimer : '',
  }
}

function toPostprocessing(value) {
  if (!isObject(value) || value.provider !== 'claude') return undefined
  const tasks = strings(value.tasks).filter((task) => ['translate', 'structure', 'analyze', 'review'].includes(task))
  return tasks.length ? { provider: 'claude', tasks, models: strings(value.models) } : undefined
}

function hasFilters(filters) {
  return isObject(filters) && Object.values(filters).some((value) => (Array.isArray(value) ? value.length : value != null))
}

/**
 * POST /api/v1/answers — see README-INTEGRATION.md §4.1.
 * `question`, `jurisdictions` and `language` are the shared contract; the
 * other fields are optional extensions (engine, search scope, filters…).
 * With files, the same fields are sent as multipart/form-data (arrays and
 * objects serialized as JSON).
 */
export async function requestAnswer({
  conversationId,
  question,
  jurisdictions,
  language,
  engine,
  searchMode,
  corpora,
  filters,
  ephemeral,
  preferences = {},
  regenerate = false,
  files = [],
  signal,
  onProgress,
}) {
  // The pre-trained mode searches no document: no search scope is sent.
  const scope = engine === 'pretrained' ? {} : {
    ...(searchMode ? { search_mode: searchMode } : {}),
    ...(Array.isArray(corpora) ? { corpora } : {}),
    ...(hasFilters(filters) ? { filters } : {}),
  }
  const context = { engine, language, searchMode: scope.search_mode, corpora: scope.corpora }

  if (USE_MOCKS) {
    await waitFor(900, signal)
    return toAnswer(mockAnswer({ question, jurisdictions, language, engine, ...scope }), { ...context, demo: true })
  }

  const payload = {
    question,
    jurisdictions,
    language,
    conversation_id: conversationId,
    engine,
    ...scope,
    ephemeral,
    preferences,
    // A regeneration asks the backend for a fresh generation (no cached answer).
    ...(regenerate ? { regenerate: true } : {}),
  }

  // A question with a document: the document is analysed against the corpus
  // (POST /api/v1/documents/analyze), one document per question.
  if (files.length) return analyzeDocument({ question, language, files, signal, context })

  const body = payload

  // Progressive answer when enabled (JSON only, no attachments). Provisional text
  // goes to onProgress; only the server's validated `complete` result is returned.
  if (AI_STREAMING && onProgress && !files.length) {
    const streamed = await streamAnswer(payload, { signal, onProgress })
    if (streamed !== FALL_BACK) return toAnswer(streamed, context)
  }

  const result = await apiRequest('/api/v1/answers', {
    method: 'POST',
    body,
    signal,
    timeout: ANSWER_TIMEOUT_MS,
    notFoundMessage: 'L’assistant n’est pas encore disponible.',
  })
  return toAnswer(result, context)
}

const FALL_BACK = Symbol('fall back to /answers')
const STREAM_INCOMPLETE = 'La réponse a été interrompue avant d’être vérifiée. Aucune réponse n’a été retenue ; vous pouvez réessayer.'

/**
 * POST /api/v1/answers/stream. Returns the final (server-validated) result,
 * or FALL_BACK when streaming is unavailable before anything was received
 * (disabled on the server: 404, or unreachable). Once the stream has started,
 * any failure throws: provisional text is never turned into an answer.
 */
async function streamAnswer(payload, { signal, onProgress }) {
  let started = false
  let text = ''
  let stage = ''
  let final = null
  let failure = null
  try {
    await apiStream('/api/v1/answers/stream', {
      body: payload,
      signal,
      timeout: ANSWER_TIMEOUT_MS,
      onEvent: ({ event, data }) => {
        started = true
        if (final || failure) return
        if (event === 'stage' && typeof data?.stage === 'string') {
          stage = data.stage
          onProgress({ stage, text })
        } else if (event === 'token' && typeof data?.text === 'string') {
          text += data.text
          onProgress({ stage, text })
        } else if (event === 'complete') {
          final = data
        } else if (event === 'error') {
          const message = typeof data?.message === 'string' && data.message.trim() ? data.message.trim() : STREAM_INCOMPLETE
          failure = new ApiError('server', message, { code: typeof data?.code === 'string' ? data.code : '' })
        }
      },
    })
  } catch (error) {
    if (!started && (error.kind === 'not_found' || error.kind === 'network')) return FALL_BACK
    if (started && error.kind === 'network') throw new ApiError('stream_incomplete', STREAM_INCOMPLETE)
    throw error
  }
  if (failure) throw failure
  if (!final) throw new ApiError('stream_incomplete', STREAM_INCOMPLETE)
  return final
}

async function analyzeDocument({ question, language, files, signal, context }) {
  if (files.length > 1) {
    throw new ApiError('invalid_request', 'Joignez un seul document par question : il sera comparé aux textes juridiques.')
  }
  const form = new FormData()
  if (question?.trim()) form.append('question', question.trim())
  form.append('language', language === 'ht' ? 'ht' : 'fr')
  form.append('file', files[0].file)
  const result = await apiRequest('/api/v1/documents/analyze', {
    method: 'POST',
    body: form,
    signal,
    timeout: ANSWER_TIMEOUT_MS,
    notFoundMessage: 'L’analyse de documents n’est pas encore disponible.',
  })
  return toAnswer(result, context)
}
