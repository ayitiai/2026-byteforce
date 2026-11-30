import { getAccessToken } from '../../services/auth.js'
import { API_BASE_URL } from '../../services/config.js'

const BASE = '/api/v1/admin'
const REQUEST_TIMEOUT = 30_000

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const STATUS_MESSAGES = {
  401: 'Votre session a expiré. Reconnectez-vous.',
  403: 'Le serveur a refusé cette action : permission insuffisante.',
  404: 'Cette ressource ou cette opération n’est pas disponible sur le serveur.',
  429: 'Trop de requêtes. Réessayez dans un instant.',
}

function toQuery(params = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, value)
  }
  const text = query.toString()
  return text ? `?${text}` : ''
}

/** Centralized admin API client: bearer token, timeout and Nest error normalization. */
export async function adminRequest(path, { method = 'GET', body, signal } = {}) {
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  const timeoutId = setTimeout(() => {
    timedOut = true
    abort()
  }, REQUEST_TIMEOUT)
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData

  try {
    const token = await getAccessToken()
    if (!token) throw new ApiError(STATUS_MESSAGES[401], 401)

    const response = await fetch(`${API_BASE_URL}${BASE}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    })
    if (!response.ok) {
      const payload = await response.json().catch(() => null)
      const detail = payload?.detail ?? payload?.message
      const message = Array.isArray(detail) ? detail.join(' ') : detail
      throw new ApiError(
        STATUS_MESSAGES[response.status] ?? (typeof message === 'string' ? message : `Erreur du serveur (${response.status}).`),
        response.status,
      )
    }
    return response.status === 204 ? null : await response.json()
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (signal?.aborted && error.name === 'AbortError') throw error
    if (error.name === 'AbortError' && timedOut) throw new ApiError('Le serveur n’a pas répondu à temps.', 0)
    throw new ApiError('Impossible de joindre l’API d’administration.', 0)
  } finally {
    clearTimeout(timeoutId)
    signal?.removeEventListener('abort', abort)
  }
}

/**
 * Data access for one admin API collection. Every operation reaches NestJS;
 * unavailable endpoints return their actual HTTP errors instead of fake data.
 */
export function createResource(path) {
  return {
    path,
    list: (params = {}, signal) => adminRequest(`/${path}${toQuery(params)}`, { signal }),
    get: (id, signal) => adminRequest(`/${path}/${encodeURIComponent(id)}`, { signal }),
    create: (body) => adminRequest(`/${path}`, { method: 'POST', body }),
    update: (id, body) => adminRequest(`/${path}/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
    remove: (id) => adminRequest(`/${path}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    action: (id, name, body) =>
      adminRequest(`/${path}/${id ? `${encodeURIComponent(id)}/` : ''}${name}`, { method: 'POST', body }),
  }
}
