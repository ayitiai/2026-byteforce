import { describe, expect, it } from 'vitest'
import { answerReliability } from './reliability.js'

const verified = { document: 'Code', article: '1', verified: true, legal_status: 'in_force' }
const base = { engine: 'rag', content: 'Réponse', citations: [verified], warnings: [] }
const state = (changes) => answerReliability({ ...base, ...changes }).id
const warn = (type) => ({ warnings: [{ type, message: 'm' }] })

describe('answerReliability', () => {
  it('reports verified sources only when every source is verified and nothing contradicts it', () => {
    expect(state({})).toBe('verified')
    expect(state({ citations: [verified, { ...verified, verified: false }] })).toBe('unverified')
    expect(state(warn('demo_unverified'))).toBe('unverified')
  })

  it.each([
    ['no citation', { citations: [] }, 'no_source'],
    ['Standard, whatever it cites', { engine: 'pretrained' }, 'no_source'],
    ['refusal of the engine', { abstained: true, citations: [], partial: true }, 'abstained'],
    ['precision request', { clarification: true, citations: [], partial: true }, 'clarification'],
    ['partial', { partial: true }, 'incomplete'],
    ['reference outside the passages', warn('unsupported_reference'), 'incomplete'],
    ['contradiction', warn('contradiction'), 'contradiction'],
    ['text not in force', warn('not_in_force'), 'applicability'],
    ['amended article', warn('amended_article'), 'applicability'],
    ['repealed source', { citations: [{ ...verified, legal_status: 'repealed' }] }, 'applicability'],
  ])('%s', (_name, changes, expected) => expect(state(changes)).toBe(expected))

  it('keeps the most serious state, and never judges by the length of the answer', () => {
    expect(state({ partial: true, ...warn('not_in_force') })).toBe('applicability')
    expect(state({ content: 'x' })).toBe(state({ content: 'x'.repeat(9000) }))
  })

  it('handles messages stored before these fields existed', () => {
    expect(answerReliability({ content: 'Ancienne réponse' }).id).toBe('no_source')
  })
})
