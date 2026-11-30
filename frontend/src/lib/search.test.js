import { describe, expect, it } from 'vitest'
import { foldText, searchConversations } from './search.js'

const conversation = (id, title, contents, updatedAt = '2026-10-01T00:00:00.000Z') => ({
  id,
  title,
  updatedAt,
  messages: contents.map((content, index) => ({ id: `${id}-${index}`, role: 'user', content })),
})

describe('foldText', () => {
  it('ignores case and accents while keeping offsets', () => {
    expect(foldText('Égalité Pénale')).toBe('egalite penale')
    expect(foldText('Égalité').length).toBe('Égalité'.length)
  })
})

describe('searchConversations', () => {
  const conversations = [
    conversation('a', 'Contrat de bail', ['Durée du bail']),
    conversation('b', 'Succession', ['Le régime matrimonial et la pénalité'], '2026-10-05T00:00:00.000Z'),
  ]

  it('matches titles before message contents', () => {
    expect(searchConversations(conversations, 'BAIL').map((result) => result.conversation.id)).toEqual(['a'])
  })

  it('finds accented content and returns a highlight range', () => {
    const [result] = searchConversations(conversations, 'penalite')
    expect(result.conversation.id).toBe('b')
    const chars = Array.from(result.snippet.text)
    expect(chars.slice(result.snippet.start, result.snippet.start + result.snippet.length).join('')).toBe('pénalité')
  })

  it('keeps highlight offsets when whitespace precedes the match', () => {
    const spaced = [conversation('c', 'Texte', ['Introduction\n\n\n   Le   contrat   est   nul.'])]

    const [result] = searchConversations(spaced, 'contrat')
    const chars = Array.from(result.snippet.text)
    expect(chars.slice(result.snippet.start, result.snippet.start + result.snippet.length).join('')).toBe('contrat')
  })

  it('returns nothing for a blank query', () => {
    expect(searchConversations(conversations, '   ')).toEqual([])
  })
})
