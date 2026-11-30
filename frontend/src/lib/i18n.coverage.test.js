import { describe, expect, it } from 'vitest'
import { HT } from './i18n.ht.js'

// Raw sources so the check needs no Node filesystem access and stays portable.
const sources = import.meta.glob('/src/**/*.{js,jsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const IGNORED = /(\.test\.jsx?$|^\/src\/lib\/i18n\.(ht\.)?js$|^\/src\/test\/)/

// Admin pages and the shell pass their titles and labels as props to shared
// components (PageHeader, Panel, ActionButton…) that call t() internally, so the
// literal keys never appear inside a t() call in the page file itself.
const PROP_SOURCES = /^(\/src\/admin\/|\/src\/App\.jsx$)/
const PROP_PATTERN = /\b(?:label|title|description|hint|valueLabel|confirmLabel)="([^"]{2,})"/g

function propKeysIn(path, source) {
  const keys = new Set()
  if (!PROP_SOURCES.test(path)) return keys
  for (const match of source.matchAll(PROP_PATTERN)) keys.add(match[1])
  return keys
}

function tKeysIn(source) {
  const keys = new Set()
  const patterns = [
    /\b(?:t|translateNow)\(\s*'((?:[^'\\]|\\.)*)'/g,
    /\b(?:t|translateNow)\(\s*"((?:[^"\\]|\\.)*)"/g,
    /\b(?:t|translateNow)\(\s*`([^`$\\]*)`/g,
  ]
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      keys.add(match[1].replaceAll("\\'", "'").replaceAll('\\"', '"'))
    }
  }
  return keys
}

function placeholders(text) {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()
}

const used = new Set()
for (const [path, source] of Object.entries(sources)) {
  if (IGNORED.test(path)) continue
  for (const key of tKeysIn(source)) used.add(key)
  for (const key of propKeysIn(path, source)) used.add(key)
}
const dictionarySource = sources['/src/lib/i18n.ht.js']
const declaredKeys = [...(dictionarySource ?? '').matchAll(/^\s+'((?:\\.|[^'])*)'\s*:/gm)].map((match) => match[1])
const duplicateKeys = declaredKeys.filter((key, index) => declaredKeys.indexOf(key) !== index)
const untranslatedValues = Object.entries(HT).filter(([key, value]) => key === value).map(([key]) => key).sort()
const intentionalSameText = ['Kreyòl ayisyen', 'Markdown', 'Pipeline RAG', 'Skills', 'Tout', 'p.']

describe('Haitian Creole dictionary', () => {
  it('translates every French string passed to t() in the application', () => {
    const missing = [...used].filter((key) => !(key in HT)).sort()
    expect(missing, `Missing HT translations:\n${missing.join('\n')}`).toEqual([])
  })

  it('keeps interpolation placeholders identical in both languages', () => {
    const mismatched = Object.entries(HT)
      .filter(([key, value]) => placeholders(key).join() !== placeholders(value).join())
      .map(([key, value]) => `${key} -> ${value}`)
    expect(mismatched, `Placeholder mismatch:\n${mismatched.join('\n')}`).toEqual([])
  })

  it('never ships an empty translation', () => {
    const empty = Object.entries(HT).filter(([, value]) => !String(value).trim())
    expect(empty).toEqual([])
  })

  it('has no duplicate keys and documents intentional identical terms', () => {
    expect(duplicateKeys).toEqual([])
    expect(untranslatedValues).toEqual(intentionalSameText)
  })

  it('keeps interpolation placeholders aligned', () => {
    const mismatched = Object.entries(HT)
      .filter(([key, value]) => placeholders(key).join() !== placeholders(value).join())
      .map(([key]) => key)
    expect(mismatched).toEqual([])
  })
})
