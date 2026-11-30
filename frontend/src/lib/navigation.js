/**
 * Only internal paths are accepted as a post-login destination (no open
 * redirect through "//evil.example" or "/\evil.example").
 */
export function safeNext(value, fallback = '/assistant') {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')
    ? value
    : fallback
}
