import { describe, expect, it } from 'vitest'
import { resolveApiBaseUrl } from './config.js'

describe('resolveApiBaseUrl', () => {
  it('accepts HTTPS production origins and normalizes trailing slashes', () => {
    expect(resolveApiBaseUrl('https://api.example.test/', { isProduction: true })).toBe('https://api.example.test')
  })
  it('rejects HTTP in production', () => {
    expect(() => resolveApiBaseUrl('http://api.example.test', { isProduction: true })).toThrow(/HTTPS/)
  })
  it.each(['https://localhost', 'https://127.0.0.1', 'https://[::1]'])('rejects production loopback destinations: %s', (value) => {
    expect(() => resolveApiBaseUrl(value, { isProduction: true })).toThrow(/backend hostname/)
  })
  it('allows loopback HTTP only in development', () => {
    expect(resolveApiBaseUrl('http://localhost:3000')).toBe('http://localhost:3000')
    expect(resolveApiBaseUrl('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000')
  })
  it.each(['not a URL', 'https://user:pass@api.example.test', 'https://api.example.test/path?token=x', 'https://api.example.test/#hash'])('rejects malformed or unsafe URLs: %s', (value) => {
    expect(() => resolveApiBaseUrl(value, { isProduction: true })).toThrow()
  })
  it('requires an explicit production URL and keeps a local development default', () => {
    expect(() => resolveApiBaseUrl(undefined, { isProduction: true })).toThrow(/configured/)
    expect(resolveApiBaseUrl(undefined)).toBe('http://localhost:3000')
  })
})
