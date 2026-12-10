import { describe, expect, it } from 'vitest'

// Design rules of the whole interface (docs/audits/frontend-ui-ux/06): colors come
// from the tokens, three radii, shadows only on floating windows, no « AI » effects.
const sources = Object.fromEntries(
  Object.entries(import.meta.glob('/src/**/*.jsx', { query: '?raw', import: 'default', eager: true }))
    .filter(([path]) => !path.includes('.test.')),
)

/** Brand artwork and the QR code need their real colors. */
const REAL_COLORS = ['SocialLinks.jsx', 'LogoMark.jsx', 'AdminGuard.jsx', 'SettingsDialog.jsx', 'SiteFooter.jsx']

const RULES = [
  ['radius outside the scale', /\brounded(?:-[a-z]{1,2})?-\[[^\]]+\]/g],
  ['shadow outside floating windows', /(?<=[\s"'`:])shadow(?:-(?!pop\b|none\b)[\w[]|(?=[\s"'`]*["'`]))/g],
  ['decorative effect', /radial-gradient|bg-gradient|backdrop-blur|\bSparkles\b|hover:-translate-y/g],
  ['color outside the tokens', /\b(?:text|bg|border|ring|divide|from|via|to)-(?:slate|gray|zinc|amber|emerald|red|blue|green|navy|brand|info|mist|edge|warn|white|black)\b(?![\w]*-soft)/g, REAL_COLORS],
  ['color outside the tokens', /\b(?:text|bg|border|ring|divide)-\[#/g, REAL_COLORS],
]

describe('design rules', () => {
  it.each(RULES)('no %s (%s)', (_label, pattern, exempt = []) => {
    const found = Object.entries(sources)
      .filter(([path]) => !exempt.some((name) => path.endsWith(`/${name}`)))
      .flatMap(([path, source]) => [...source.matchAll(pattern)].map(([match]) => `${path}: ${match}`))
    expect(found).toEqual([])
  })
})
