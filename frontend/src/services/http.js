import { getAccessToken } from './auth.js'
import { API_BASE_URL } from './config.js'

export const DEFAULT_TIMEOUT = 30_000

/**
 * Error raised by every call to the JuriPredict API. `message` is always a
 * French sentence safe to show to the user; `status`, `code` and `detail` are
 * kept for logs and for UI decisions (e.g. "reconnect" on `unauthorized`).
 *
 * kind: network | timeout | aborted | unauthorized | forbidden | not_found |
 *       invalid_request | payload_too_large | rate_limited | corpus_unavailable |
 *       server | invalid_response
 */
export class ApiError extends Error {
  constructor(kind, message, { status = 0, code = '', detail = '' } = {}) {
    super(message)
    // Callers stop quietly on AbortError, as with a native fetch abort.
    this.name = kind === 'aborted' ? 'AbortError' : 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
    this.detail = detail
  }
}

const KIND_BY_STATUS = {
  400: 'invalid_request',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  413: 'payload_too_large',
  422: 'invalid_request',
  429: 'rate_limited',
}

const MESSAGES = {
  network: 'Le service est injoignable. Vérifiez votre connexion internet, puis réessayez.',
  aborted: 'Vous avez arrêté la demande.',
  unauthorized: 'Votre session a expiré ou vous n’êtes pas connecté·e. Reconnectez-vous pour continuer.',
  forbidden: 'Votre compte n’a pas accès à ce service.',
  not_found: 'Ce service n’est pas encore disponible.',
  invalid_request: 'La demande n’a pas pu être traitée.',
  payload_too_large: 'Les fichiers joints sont trop volumineux.',
  rate_limited: 'Trop de demandes à la fois. Patientez un instant avant de réessayer.',
  corpus_unavailable: 'Ces textes sont momentanément indisponibles. Choisissez « Tous les textes » ou réessayez plus tard.',
  server: 'Le service est momentanément indisponible. Réessayez dans un instant.',
  timeout: 'Le service met trop de temps à répondre. Réessayez dans un instant.',
  invalid_response: 'Le service a donné une réponse illisible. Réessayez.',
}

// Wording of the API itself (framework defaults, internal vocabulary): kept in
// `detail` for the logs, never shown to the reader.
const TECHNICAL_DETAIL = /\b(?:api|corpus|corpora|rag|json|http|llm|endpoint|token)\b|^(?:not found|method not allowed|forbidden|bad request|unprocessable)/i

export function errorMessage(kind) {
  return MESSAGES[kind] ?? MESSAGES.server
}

async function readErrorBody(response) {
  try {
    const body = await response.json()
    const detail = typeof body?.detail === 'string' ? body.detail : typeof body?.message === 'string' ? body.message : ''
    return { detail: detail.trim(), code: typeof body?.code === 'string' ? body.code : '' }
  } catch {
    return { detail: '', code: '' }
  }
}

/** Maps an HTTP failure to an ApiError. Server details are only shown for 4xx (never for 5xx). */
export async function toHttpError(response, { notFoundMessage } = {}) {
  const { status } = response
  const { detail, code } = await readErrorBody(response)
  const kind = code === 'corpus_unavailable' ? 'corpus_unavailable' : KIND_BY_STATUS[status] ?? 'server'
  const base = kind === 'not_found' && notFoundMessage ? notFoundMessage : errorMessage(kind)
  const showDetail = detail && status < 500 && kind !== 'unauthorized' && !TECHNICAL_DETAIL.test(detail)
  return new ApiError(kind, `${base} (erreur ${status})${showDetail ? ` ${detail}` : ''}`, { status, code, detail })
}

async function authorizationHeader() {
  try {
    const token = await getAccessToken()
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    // An unavailable auth service must not block public endpoints.
    return {}
  }
}

/**
 * Single entry point for HTTP calls to `${VITE_API_BASE_URL}${path}`.
 * Adds the Supabase bearer token when a session exists, JSON headers (not for
 * FormData), a timeout and caller cancellation, and normalizes every failure
 * into an ApiError. Resolves to the parsed JSON body (null for 204).
 */
export async function apiRequest(path, {
  method = 'GET',
  body,
  signal,
  timeout = DEFAULT_TIMEOUT,
  auth = true,
  notFoundMessage,
  responseType = 'json',
} = {}) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(path)) {
    throw new ApiError('invalid_request', errorMessage('invalid_request'))
  }
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', abort, { once: true })
  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeout)
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  // Binary uploads (e.g. recorded audio) are sent as-is with their own MIME type.
  const isBlob = typeof Blob !== 'undefined' && body instanceof Blob

  try {
    const headers = {
      Accept: 'application/json',
      ...(body !== undefined && !isForm
        ? { 'Content-Type': isBlob ? body.type || 'application/octet-stream' : 'application/json' }
        : {}),
      ...(auth ? await authorizationHeader() : {}),
    }
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      signal: controller.signal,
      redirect: 'error',
      body: body === undefined ? undefined : isForm || isBlob ? body : JSON.stringify(body),
    })
    if (!response.ok) throw await toHttpError(response, { notFoundMessage })
    if (response.status === 204) return null
    // Binary responses (e.g. synthesized speech) are returned as a Blob.
    if (responseType === 'blob') return await response.blob()
    try {
      return await response.json()
    } catch {
      throw new ApiError('invalid_response', errorMessage('invalid_response'), { status: response.status })
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error?.name === 'AbortError') {
      if (timedOut) {
        throw new ApiError('timeout', errorMessage('timeout'))
      }
      throw new ApiError('aborted', errorMessage('aborted'))
    }
    throw new ApiError('network', errorMessage('network'))
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', abort)
  }
}

/**
 * Authenticated Server-Sent Events over POST (EventSource cannot send a body or
 * the bearer token). Calls `onEvent({ event, data })` for every event; SSE
 * comments (keep-alive) are ignored. Resolves when the stream ends; a failure
 * before the first byte throws the same ApiError as `apiRequest`.
 */
export async function apiStream(path, { body, signal, timeout = DEFAULT_TIMEOUT, onEvent }) {
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort()
  if (signal?.aborted) controller.abort()
  else signal?.addEventListener('abort', abort, { once: true })
  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeout)
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { Accept: 'text/event-stream', 'Content-Type': 'application/json', ...(await authorizationHeader()) },
      signal: controller.signal,
      redirect: 'error',
      body: JSON.stringify(body),
    })
    if (!response.ok) throw await toHttpError(response)
    if (!response.body) throw new ApiError('invalid_response', errorMessage('invalid_response'), { status: response.status })
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let end
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        const lines = block.split('\n')
        const event = lines.find((line) => line.startsWith('event: '))?.slice(7)
        const data = lines.find((line) => line.startsWith('data: '))?.slice(6)
        if (!event || data === undefined) continue
        try {
          onEvent({ event, data: JSON.parse(data) })
        } catch (error) {
          if (error instanceof SyntaxError) continue // malformed block: dropped
          throw error
        }
      }
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error?.name === 'AbortError') {
      if (timedOut) throw new ApiError('timeout', errorMessage('timeout'))
      throw new ApiError('aborted', errorMessage('aborted'))
    }
    throw new ApiError('network', errorMessage('network'))
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', abort)
  }
}
