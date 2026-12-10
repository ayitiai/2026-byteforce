import { normalizeCitation } from './citations.js'

// Warning types sent by the engine (ai-engine/app/demo, ai-engine/app/claude).
/** The text cited may not be the law that applies today. */
const APPLICABILITY = new Set([
  'not_in_force', 'future_law_version', 'amended_article', 'repealed_article',
  'consolidated_derived_text', 'applicable_law_not_indexed', 'outdated',
])
/** Part of the answer is not covered by the passages found. */
const COVERAGE = new Set(['unsupported_reference', 'invalid_source_reference', 'evidence_coverage'])
/** True of every answer (unreviewed corpus) or about its wording: read after the answer. */
const GENERAL = new Set(['demo_unverified', 'machine_translation', 'language_fallback'])

/** Citation statuses that do not describe the current text. */
const NOT_CURRENT = new Set(['repealed', 'amended', 'historical'])

export function isGeneralWarning({ type }) {
  return GENERAL.has(type)
}

/**
 * Reliability state of an answer, the most serious first. It only reads what the
 * service reported (warnings, sources, status): never the length or the wording
 * of the answer. Even the best state speaks of sources, never of legal certainty.
 * @returns {{ id: string, label: string, tone: 'neutral' | 'success' | 'warning' | 'danger' }}
 */
export function answerReliability(message) {
  const types = new Set((message.warnings ?? []).map(({ type }) => type))
  const has = (set) => [...types].some((type) => set.has(type))
  const citations = (message.citations ?? []).map((citation) => normalizeCitation(citation))

  if (message.clarification) return { id: 'clarification', label: 'Précision demandée', tone: 'neutral' }
  if (message.abstained) return { id: 'abstained', label: 'Pas de réponse fiable dans les textes disponibles', tone: 'warning' }
  if (message.engine === 'pretrained' || !citations.length) return { id: 'no_source', label: 'Sans source documentaire', tone: 'danger' }
  if (types.has('contradiction')) return { id: 'contradiction', label: 'Sources contradictoires', tone: 'danger' }
  if (has(APPLICABILITY) || citations.some(({ legalStatus }) => NOT_CURRENT.has(legalStatus))) {
    return { id: 'applicability', label: 'Texte peut-être non applicable aujourd’hui', tone: 'danger' }
  }
  if (message.partial || has(COVERAGE)) return { id: 'incomplete', label: 'Réponse incomplète', tone: 'warning' }
  if (types.has('evidence_review') || types.has('demo_unverified') || !citations.every(({ verified }) => verified)) {
    return { id: 'unverified', label: 'Sources citées, non vérifiées', tone: 'warning' }
  }
  return { id: 'verified', label: 'Sources vérifiées par le service', tone: 'success' }
}
