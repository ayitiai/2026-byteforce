import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HT } from '../src/lib/i18n.ht.js'

const root = fileURLToPath(new URL('../src/', import.meta.url))
const files = []

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) await walk(path)
    else if (/\.(?:js|jsx)$/.test(entry.name) && !/\.test\./.test(entry.name)) files.push(path)
  }
}

await walk(root)

const ignored = /(?:\.test\.jsx?$|^lib[\\/]i18n\.(?:ht\.)?js$|^test[\\/])/
const propSources = /^(?:admin[\\/]|App\.jsx$)/
const propPattern = /\b(?:label|title|description|hint|valueLabel|confirmLabel)="([^"]{2,})"/g
const tPatterns = [
  /\b(?:t|translateNow)\(\s*'((?:[^'\\]|\\.)*)'/g,
  /\b(?:t|translateNow)\(\s*"((?:[^"\\]|\\.)*)"/g,
  /\b(?:t|translateNow)\(\s*`([^`$\\]*)`/g,
]
const used = new Set()
const hardcoded = new Set()
const mojibake = []
const placeholders = (value) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join('|')

for (const path of files) {
  const source = await readFile(path, 'utf8')
  const name = relative(root, path).split(sep).join('/')
  if (/[ÃÂ][\u0080-\u00bf]|�/.test(source)) mojibake.push(name)
  if (!ignored.test(name)) {
    for (const pattern of tPatterns) {
      for (const match of source.matchAll(pattern)) used.add(match[1].replaceAll("\\'", "'").replaceAll('\\"', '"'))
    }
    if (propSources.test(name)) {
      for (const match of source.matchAll(propPattern)) used.add(match[1])
    }
  }
  // Approximate scan of literal JSX text and common user-facing attributes.
  // Dynamic data and conditional expression content require human review.
  for (const match of source.matchAll(/>([^<>\r\n{}]+)</g)) {
    const text = match[1].trim()
    if (/[\p{L}]{2}/u.test(text) && !/^[{(]/.test(text)) hardcoded.add(`${name}:${text}`)
  }
  for (const match of source.matchAll(/\b(?:aria-label|title|placeholder|alt|label|description|hint)="([^"]{2,})"/g)) {
    hardcoded.add(`${name}:${match[1]}`)
  }
}

const dictionarySource = await readFile(new URL('../src/lib/i18n.ht.js', import.meta.url), 'utf8')
const declarations = [...dictionarySource.matchAll(/^\s+'((?:\\.|[^'])*)'\s*:/gm)].map((match) => match[1])
const duplicateKeys = declarations.filter((key, index) => declarations.indexOf(key) !== index)
const missing = [...used].filter((key) => !(key in HT)).sort()
const empty = Object.entries(HT).filter(([, value]) => typeof value !== 'string' || !value.trim()).map(([key]) => key)
const identical = Object.entries(HT).filter(([key, value]) => key === value).map(([key]) => key).sort()
const applicableIdentical = [...used].filter((key) => key in HT && key === HT[key]).sort()
const placeholderMismatch = Object.entries(HT).filter(([key, value]) => placeholders(key) !== placeholders(value)).map(([key]) => key)
const translated = [...used].filter((key) => key in HT && HT[key].trim() && key !== HT[key]).length
const coverage = used.size ? (translated / used.size) * 100 : 100
const report = {
  interfaceLanguages: ['fr', 'ht'],
  englishInterface: false,
  sourceFilesScanned: files.length,
  haitianDictionaryKeys: Object.keys(HT).length,
  applicableSourceStrings: used.size,
  validHaitianTranslations: translated,
  missingKeys: missing,
  emptyValues: empty,
  duplicateKeys: [...new Set(duplicateKeys)].sort(),
  identityValues: identical,
  applicableIdentityValues: applicableIdentical,
  interpolationMismatches: placeholderMismatch,
  probableHardcodedStringOccurrences: hardcoded.size,
  unusedDictionaryKeys: Object.keys(HT).filter((key) => !used.has(key)).length,
  hardcodedByFile: [...hardcoded].reduce((counts, item) => {
    const path = item.slice(0, item.indexOf(':'))
    counts[path] = (counts[path] ?? 0) + 1
    return counts
  }, {}),
  mojibakeFiles: mojibake,
  coveragePercent: Number(coverage.toFixed(2)),
}
console.log(JSON.stringify(report, null, 2))
if (process.env.I18N_VERBOSE === '1') console.log(JSON.stringify([...hardcoded].slice(0, 100), null, 2))
if (missing.length || empty.length || duplicateKeys.length || placeholderMismatch.length || mojibake.length) process.exitCode = 1
