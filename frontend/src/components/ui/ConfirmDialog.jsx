import { useT } from '../../lib/i18n.js'
import Button from './Button.jsx'
import Dialog from './Dialog.jsx'

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  danger = false,
}) {
  const t = useT()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      bodyClassName="hidden"
      footer={
        <>
          <Button onClick={onClose} data-autofocus={danger || undefined}>{t('Annuler')}</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            data-autofocus={!danger || undefined}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel ?? t('Confirmer')}
          </Button>
        </>
      }
    />
  )
}
