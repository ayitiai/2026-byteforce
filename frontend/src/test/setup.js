import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Lazy-loaded routes can take more than the 1 s findBy default on a loaded machine.
configure({ asyncUtilTimeout: 5000 })

afterEach(() => cleanup())

// jsdom has no layout engine: emulate a desktop pointer device.
window.matchMedia = (query) => ({
  matches: /min-width: 768px|pointer: fine/.test(query),
  media: query,
  addEventListener() {},
  removeEventListener() {},
})
Element.prototype.scrollTo = function scrollTo() {}
// jsdom implements the method only to log "not implemented"; navigation helpers
// call it on mount (e.g. new conversation), so silence it without changing layout.
window.scrollTo = function scrollTo() {}
