import { useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import { useT } from '../../lib/i18n.js'
import { useResourceAction } from '../core/hooks.js'
import Can from './Can.jsx'

/**
 * Permission-gated button for an operation. `confirm` asks first, which every
 * destructive or production-affecting action must do.
 */
export default function ActionButton({ permission, label, icon: Icon, run, invalidate, success, confirm, danger, variant = 'secondary', size = 'sm' }) {
  const t = useT()
  const [confirming, setConfirming] = useState(false)
  const action = useResourceAction(run, { invalidate, success })

  return (
    <Can permission={permission}>
      <Button
        size={size}
        variant={variant}
        disabled={action.isPending}
        className={danger ? 'text-danger!' : undefined}
        onClick={() => (confirm ? setConfirming(true) : action.mutate())}
      >
        {Icon && <Icon size={15} aria-hidden="true" />} {t(label)}
      </Button>
      {confirm && (
        <ConfirmDialog
          open={confirming}
          onClose={() => setConfirming(false)}
          danger={danger}
          title={t(confirm.title)}
          description={t(confirm.description)}
          confirmLabel={t(label)}
          onConfirm={() => action.mutate()}
        />
      )}
    </Can>
  )
}
