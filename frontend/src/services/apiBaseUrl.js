/**
 * Validates the backend base URL. Used in the browser by services/config.js and
 * at build time by vite.config.js, so a production build pointing at a local or
 * plain-HTTP backend is caught before it ships (it would otherwise throw at
 * startup and show an empty page).
 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]'])

export function resolveApiBaseUrl(value, { isProduction = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) {
    if (isProduction) throw new Error('VITE_API_BASE_URL must be configured for production.')
    return 'http://localhost:3000'
  }
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new Error('VITE_API_BASE_URL must be a valid absolute URL.')
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must use HTTPS and must not contain credentials, a query, or a fragment.')
  }
  const isLocal = LOCAL_HOSTS.has(url.hostname.toLowerCase())
  const isIpLiteral = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(url.hostname) || /^\[.*\]$/.test(url.hostname)
  if (isProduction && (isLocal || isIpLiteral)) {
    throw new Error('VITE_API_BASE_URL must use the configured backend hostname in production.')
  }
  if (url.protocol !== 'https:' && (isProduction || !isLocal)) {
    throw new Error('VITE_API_BASE_URL must use HTTPS outside local development.')
  }
  if (isProduction && url.port && url.port !== '443') {
    throw new Error('VITE_API_BASE_URL may only use the standard HTTPS port in production.')
  }
  return url.toString().replace(/\/+$/, '')
}
