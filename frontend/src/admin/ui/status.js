import { CircleAlert, CircleCheck, CircleDashed, CircleX, LoaderCircle } from 'lucide-react'

const SUCCESS = { tone: 'success', icon: CircleCheck }
const WARNING = { tone: 'warning', icon: CircleAlert }
const DANGER = { tone: 'danger', icon: CircleX }
const RUNNING = { tone: 'primary', icon: LoaderCircle }
const NEUTRAL = { tone: 'neutral', icon: CircleDashed }

// Label + tone + icon: a state is never conveyed by color alone.
export const STATUSES = {
  active: { label: 'Actif', ...SUCCESS },
  available: { label: 'Disponible', ...SUCCESS },
  healthy: { label: 'Opérationnel', ...SUCCESS },
  completed: { label: 'Terminé', ...SUCCESS },
  deployed: { label: 'Déployé', ...SUCCESS },
  approved: { label: 'Approuvé', ...SUCCESS },
  verified: { label: 'Source vérifiée', ...SUCCESS },
  indexed: { label: 'Indexé', ...SUCCESS },
  configured: { label: 'Configuré', ...SUCCESS },
  running: { label: 'En cours', ...RUNNING },
  indexing: { label: 'Indexation en cours', ...RUNNING },
  queued: { label: 'En file d’attente', ...NEUTRAL },
  pending: { label: 'En attente', ...WARNING },
  degraded: { label: 'Dégradé', ...WARNING },
  maintenance: { label: 'En maintenance', ...WARNING },
  changes_requested: { label: 'Modifications demandées', ...WARNING },
  unverified: { label: 'Source non vérifiée', ...WARNING },
  invited: { label: 'Invité', ...WARNING },
  failed: { label: 'Échec', ...DANGER },
  down: { label: 'Indisponible', ...DANGER },
  unavailable: { label: 'Indisponible', ...DANGER },
  rejected: { label: 'Rejeté', ...DANGER },
  suspended: { label: 'Suspendu', ...DANGER },
  revoked: { label: 'Révoquée', ...DANGER },
  draft: { label: 'Brouillon', ...NEUTRAL },
  planned: { label: 'Bientôt disponible', ...NEUTRAL },
  archived: { label: 'Archivé', ...NEUTRAL },
  rolled_back: { label: 'Restauré', ...NEUTRAL },
  not_configured: { label: 'Non configuré', ...NEUTRAL },
}

export const statusOptions = (...ids) => ids.map((id) => [id, STATUSES[id].label])
