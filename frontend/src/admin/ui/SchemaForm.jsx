import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import Button from '../../components/ui/Button.jsx'
import Dialog from '../../components/ui/Dialog.jsx'
import { cx } from '../../lib/cx.js'
import { useT } from '../../lib/i18n.js'
import { useResourceAction } from '../core/hooks.js'
import Can from './Can.jsx'

const control = 'w-full rounded-xl border bg-canvas px-3 text-sm text-fg outline-none placeholder:text-fg-subtle focus:border-primary'

function Field({ field, form, formId }) {
  const t = useT()
  const id = `${formId}-${field.name}`
  const error = form.formState.errors[field.name]?.message
  const describedBy = [field.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  const shared = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }
  const border = error ? 'border-danger' : 'border-line-strong'

  return (
    <div>
      {field.type === 'switch' ? (
        <label htmlFor={id} className="flex items-center justify-between gap-4 text-sm font-medium text-fg">
          {t(field.label)}
          <input {...shared} type="checkbox" className="size-4 accent-(--jp-primary)" {...form.register(field.name)} />
        </label>
      ) : (
        <>
          <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">{t(field.label)}</label>
          {field.type === 'select' && (
            <select {...shared} className={cx(control, border, 'h-10')} {...form.register(field.name)}>
              <option value="">{t('Choisir…')}</option>
              {field.options.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select>
          )}
          {field.type === 'textarea' && <textarea {...shared} rows={4} className={cx(control, border, 'py-2')} {...form.register(field.name)} />}
          {field.type === 'file' && (
            <Controller
              name={field.name}
              control={form.control}
              render={({ field: { onChange, name, ref } }) => (
                <input {...shared} ref={ref} name={name} type="file" accept={field.accept} onChange={(event) => onChange(event.target.files?.[0])} className={cx(control, border, 'py-2')} />
              )}
            />
          )}
          {(!field.type || ['text', 'email', 'url', 'number'].includes(field.type)) && (
            <input
              {...shared}
              type={field.type ?? 'text'}
              step={field.step}
              className={cx(control, border, 'h-10')}
              {...form.register(field.name, field.type === 'number' ? { valueAsNumber: true } : undefined)}
            />
          )}
        </>
      )}
      {field.hint && <p id={`${id}-hint`} className="mt-1 text-xs leading-relaxed text-fg-muted">{t(field.hint)}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-xs text-danger">{t(error)}</p>}
    </div>
  )
}

/** Form generated from field definitions and validated with a Zod schema. */
export default function SchemaForm({ schema, fields, defaultValues, submitLabel, run, invalidate, success, onDone, permission, footer }) {
  const t = useT()
  const formId = useId()
  const form = useForm({ resolver: zodResolver(schema), defaultValues })
  const action = useResourceAction(run, { invalidate, success, onSuccess: onDone })

  return (
    <form noValidate onSubmit={form.handleSubmit((values) => action.mutate(values))} className="space-y-4">
      {fields.map((field) => <Field key={field.name} field={field} form={form} formId={formId} />)}
      {footer}
      <Can permission={permission}>
        <Button type="submit" variant="primary" disabled={action.isPending}>{t(submitLabel)}</Button>
      </Can>
    </form>
  )
}

/** Button opening a SchemaForm in a dialog. */
export function FormDialogButton({ label, icon: Icon, title, description, permission, variant = 'primary', ...formProps }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <Can permission={permission}>
      <Button size="sm" variant={variant} onClick={() => setOpen(true)}>
        {Icon && <Icon size={15} aria-hidden="true" />} {t(label)}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t(title ?? label)} description={description ? t(description) : undefined}>
        {open && <SchemaForm permission={permission} submitLabel={label} {...formProps} onDone={() => setOpen(false)} />}
      </Dialog>
    </Can>
  )
}
