import { USE_MOCKS } from './config.js'
import { ANSWER_TIMEOUT_MS } from './runtimeOptions.js'
import { ApiError, apiRequest } from './http.js'
import { mockAnswer } from './mocks.js'

function waitFor(ms, signal) {
  return new Promise((resolve, reject) => {
    const aborted = () => reject(new ApiError('aborted', 'La requête a été arrêtée.'))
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
    partial,
    demo,
  }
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
  files = [],
  signal,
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
  }

  let body = payload
  if (files.length) {
    body = new FormData()
    Object.entries(payload).forEach(([key, value]) => {
      if (value === undefined || value === null) return
      body.append(key, typeof value === 'string' ? value : JSON.stringify(value))
    })
    files.forEach(({ file }) => body.append('files', file))
  }

  const result = await apiRequest('/api/v1/answers', {
    method: 'POST',
    body,
    signal,
    timeout: ANSWER_TIMEOUT_MS,
    notFoundMessage: 'Le service de réponses n’est pas configuré sur le serveur.',
  })
  return toAnswer(result, context)
}
