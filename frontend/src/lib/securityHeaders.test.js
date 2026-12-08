import { describe, expect, it } from 'vitest'
import vercel from '../../vercel.json'

// The Supabase session lives in browser storage: the Content-Security-Policy is
// the main defense against a script injected into the page reading it.
const pageHeaders = Object.fromEntries(
  vercel.headers.find((rule) => rule.source === '/(.*)').headers.map(({ key, value }) => [key, value]),
)
const directives = Object.fromEntries(
  pageHeaders['Content-Security-Policy'].split(';').map((part) => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]),
)

describe('security headers (vercel.json)', () => {
  it('enforces the CSP instead of only reporting it', () => {
    expect(pageHeaders['Content-Security-Policy']).toBeDefined()
    expect(pageHeaders['Content-Security-Policy-Report-Only']).toBeUndefined()
  })

  it('allows scripts from the site only, never inline or eval', () => {
    expect(directives['script-src']).toEqual(["'self'"])
    expect(directives['object-src']).toEqual(["'none'"])
    expect(directives['base-uri']).toEqual(["'self'"])
    expect(directives['frame-ancestors']).toEqual(["'self'"])
  })

  it('connects only to the site, the API and Supabase', () => {
    expect(directives['connect-src']).toEqual([
      "'self'", 'https://two026-byteforce.onrender.com', 'https://*.supabase.co', 'wss://*.supabase.co',
    ])
  })

  it('keeps the other protective headers', () => {
    expect(pageHeaders).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    })
  })
})
