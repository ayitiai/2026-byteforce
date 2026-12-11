import { beforeEach, describe, expect, it } from 'vitest'
import { readDraft, saveDraft } from './draft.js'
import { purgePersonalData } from './localData.js'

beforeEach(() => sessionStorage.clear())

describe('question drafts', () => {
  it('are kept per conversation, in this tab only', () => {
    saveDraft(undefined, 'Nouvelle question')
    saveDraft('c1', 'Suite')
    expect(readDraft()).toBe('Nouvelle question')
    expect(readDraft('c1')).toBe('Suite')
    expect(readDraft('c2')).toBe('')
    expect(Object.keys(localStorage).filter((key) => key.includes('draft'))).toEqual([])
  })

  it('disappear once emptied', () => {
    saveDraft('c1', 'Question')
    saveDraft('c1', '  ')
    expect(sessionStorage.length).toBe(0)
  })

  it('are erased with the other personal data, and nothing else is', () => {
    saveDraft('c1', 'Question confidentielle')
    sessionStorage.setItem('other', 'x')
    purgePersonalData()
    expect(readDraft('c1')).toBe('')
    expect(sessionStorage.getItem('other')).toBe('x')
  })
})
