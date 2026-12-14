import { afterEach, describe, expect, it } from 'vitest'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { renderHook } from '@testing-library/react'
import { loadWebFonts } from './fonts.js'

afterEach(() => {
  document.head.innerHTML = ''
  document.title = ''
})

describe('loadWebFonts', () => {
  it('turns the preloaded font stylesheet into a stylesheet once', () => {
    document.head.innerHTML = '<link id="jp-fonts" rel="preload" as="style" href="https://fonts.example.test/css">'
    loadWebFonts()
    loadWebFonts()
    const sheets = document.head.querySelectorAll('link[rel="stylesheet"]')
    expect(sheets).toHaveLength(1)
    expect(sheets[0].href).toBe('https://fonts.example.test/css')
  })

  it('does nothing without the preload link', () => {
    loadWebFonts()
    expect(document.head.querySelector('link')).toBeNull()
  })
})

describe('useDocumentTitle', () => {
  it('names the page in the tab and restores the previous title', () => {
    document.title = 'JuriPredict AI — Droit haïtien'
    const { unmount } = renderHook(() => useDocumentTitle('Ressources'))
    expect(document.title).toBe('Ressources · JuriPredict')
    unmount()
    expect(document.title).toBe('JuriPredict AI — Droit haïtien')
  })

  it('keeps the title search engines see on a public page in French', () => {
    window.history.pushState({}, '', '/a-propos')
    try {
      renderHook(() => useDocumentTitle('À propos'))
      expect(document.title).toBe('À propos de JuriPredict AI · Mission, approche et équipe')
    } finally {
      window.history.pushState({}, '', '/')
    }
  })
})
