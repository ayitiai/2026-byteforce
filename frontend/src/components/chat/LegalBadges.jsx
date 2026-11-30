import { GitCommitVertical, Library } from 'lucide-react'
import { LEGAL_STATUSES } from '../../lib/citations.js'
import { corpusLabel } from '../../lib/corpora.js'
import { useT } from '../../lib/i18n.js'
import { useCorpora } from '../../stores/corpora.store.js'
import Badge from '../ui/Badge.jsx'

/** Corpus a source comes from, by its user-facing name (never the technical id). */
export function CorpusBadge({ corpusId }) {
  const t = useT()
  const corpora = useCorpora((state) => state.corpora)
  if (!corpusId) return null
  return (
    <Badge tone="primary">
      <Library size={11} aria-hidden="true" /> {t(corpusLabel(corpusId, corpora))}
    </Badge>
  )
}

/** Legal status exactly as reported by the backend; nothing is shown when it is absent. */
export function LegalStatusBadge({ status }) {
  const t = useT()
  if (!status) return null
  const { label, tone } = LEGAL_STATUSES[status] ?? LEGAL_STATUSES.unknown
  return <Badge tone={tone}>{t(label)}</Badge>
}

export function DocumentVersionBadge({ version }) {
  const t = useT()
  if (!version) return null
  return (
    <Badge>
      <GitCommitVertical size={11} aria-hidden="true" /> {t('Version')} : {version}
    </Badge>
  )
}
