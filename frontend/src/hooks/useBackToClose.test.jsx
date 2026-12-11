import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useBackToClose } from './useBackToClose.js'

const realMatchMedia = window.matchMedia
let watchers = []

class FakeCloseWatcher {
  constructor() {
    watchers.push(this)
  }
  destroy() {
    watchers = watchers.filter((watcher) => watcher !== this)
  }
}

function Panel({ open, onClose }) {
  useBackToClose(open, onClose)
  return null
}

afterEach(() => {
  window.matchMedia = realMatchMedia
  delete window.CloseWatcher
  watchers = []
})

describe('useBackToClose', () => {
  it('closes the open window on the Back button of a phone', () => {
    window.CloseWatcher = FakeCloseWatcher
    window.matchMedia = (query) => ({ matches: query === '(pointer: coarse)' })
    const onClose = vi.fn()
    const { rerender } = render(<Panel open={false} onClose={onClose} />)
    expect(watchers).toHaveLength(0)
    rerender(<Panel open onClose={onClose} />)
    watchers[0].onclose()
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(<Panel open={false} onClose={onClose} />)
    expect(watchers).toHaveLength(0)
  })

  it('does nothing on a computer or an unsupported browser', () => {
    render(<Panel open onClose={() => {}} />)
    window.CloseWatcher = FakeCloseWatcher
    render(<Panel open onClose={() => {}} />)
    expect(watchers).toHaveLength(0)
  })
})
