import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useT } from '../../lib/i18n.js'

const inputClass =
  'h-12 w-full rounded-xl border bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:ring-4'
const stateClass = (error) =>
  error ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : 'border-slate-200 focus:border-brand focus:ring-brand/10'

/** Labelled input/select with an accessible error message. */
export function Field({ id, label, hint, error, optional, as = 'input', children, className = '', placeholder, ...props }) {
  const t = useT()
  const Control = as
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-700">
        {t(label)}
        {optional && <span className="font-normal text-slate-400"> ({t('facultatif')})</span>}
      </label>
      <Control
        id={id}
        name={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputClass} ${stateClass(error)}`}
        placeholder={placeholder ? t(placeholder) : undefined}
        {...props}
      >
        {children}
      </Control>
      {hint && !error && <p id={`${id}-hint`} className="mt-1.5 text-xs leading-5 text-slate-500">{t(hint)}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs leading-5 text-red-600">{t(error)}</p>}
    </div>
  )
}

export function PasswordField({ id, label, error, placeholder, ...props }) {
  const t = useT()
  const [visible, setVisible] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-700">{t(label)}</label>
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`${inputClass} ${stateClass(error)} pr-12`}
          placeholder={placeholder ? t(placeholder) : undefined}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={t(visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe')}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-slate-400 transition hover:text-slate-700"
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs leading-5 text-red-600">{t(error)}</p>}
    </div>
  )
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  )
}

export function GoogleButton({ label, loading, onClick }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
    >
      {loading ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin" /> : <GoogleLogo />}
      {t(label)}
    </button>
  )
}

export function GitHubButton({ label, loading, onClick }) {
  const t = useT()
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="mt-3 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
    >
      {loading ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin" /> : <GitHubLogo />}
      {t(label)}
    </button>
  )
}

function GitHubLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] fill-current">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.91-.015 3.315 0 .315.225.69.825.57A12.015 12.015 0 0024 12C24 5.37 18.63 0 12 0z" />
    </svg>
  )
}

export function Divider({ children }) {
  const t = useT()
  return (
    <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400" role="separator">
      <span className="h-px flex-1 bg-slate-200" />
      {t(children)}
      <span className="h-px flex-1 bg-slate-200" />
    </div>
  )
}

export function Notice({ tone = 'warning', children }) {
  const t = useT()
  const styles = {
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  }
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border p-3 text-sm leading-6 ${styles[tone]}`}>
      {t(children)}
    </p>
  )
}

export function SubmitButton({ loading, icon: Icon, children }) {
  const t = useT()
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
    >
      {loading ? <LoaderCircle size={17} aria-hidden="true" className="animate-spin" /> : Icon && <Icon size={17} aria-hidden="true" />}
      {t(children)}
    </button>
  )
}
