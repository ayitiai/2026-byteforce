import { ArrowUp, AudioLines, FileText, Image as ImageIcon, Mic, MicOff, Paperclip, Square, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { cx } from '../../lib/cx.js'
import { useDictation } from '../../hooks/useDictation.js'
import { useServerDictation } from '../../hooks/useServerDictation.js'
import { VOICE_TRANSCRIPTION } from '../../services/runtimeOptions.js'
import { answerLanguage } from '../../lib/engines.js'
import { useT } from '../../lib/i18n.js'
import { usePreferences } from '../../stores/preferences.store.js'
import IconButton from '../ui/IconButton.jsx'
import Menu from '../ui/Menu.jsx'
import { formatFileSize, toAttachments } from './attachments.js'
import { ACCEPTED_FILES } from './options.js'

function AttachmentChip({ attachment, onRemove }) {
  const t = useT()
  return (
    <li className="group/chip relative flex w-56 shrink-0 items-center gap-2.5 rounded-2xl border border-line bg-surface p-2 pr-8">
      {attachment.previewUrl ? (
        <img src={attachment.previewUrl} alt="" className="size-10 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <FileText size={18} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-medium text-fg">{attachment.name}</span>
        <span className="block text-xs text-fg-muted">
          {attachment.name.split('.').pop().toUpperCase()} · {formatFileSize(attachment.size)}
        </span>
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('Retirer {name}', { name: attachment.name })}
        className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-secondary text-canvas opacity-90 hover:opacity-100"
      >
        <X size={13} aria-hidden="true" />
      </button>
    </li>
  )
}

// `tools` are extra controls rendered next to the attachment button (e.g. the corpus selector).
export default function Composer({ draft, onDraftChange, attachments, onAttachmentsChange, pending, onSubmit, onStop, onStartVoice, autoFocus, tools }) {
  const t = useT()
  const textareaRef = useRef(null)
  const fileInputRef = useRef(null)
  const language = answerLanguage(usePreferences((state) => state.responseLanguage))
  const canSend = !pending && (draft.trim().length > 0 || attachments.length > 0)
  const dictationBaseRef = useRef('')
  const onTranscript = (text) => {
    const base = dictationBaseRef.current.trimEnd()
    onDraftChange(`${base}${base ? ' ' : ''}${text.trimStart()}`)
  }
  // Both hooks are always called (rules of hooks); the configured engine is used.
  const browserDictation = useDictation({ onTranscript })
  const serverDictation = useServerDictation({ onTranscript })
  const dictation = VOICE_TRANSCRIPTION === 'server' ? serverDictation : browserDictation

  function toggleDictation() {
    if (dictation.listening) {
      dictation.stop()
      return
    }
    dictationBaseRef.current = draft
    dictation.start()
    textareaRef.current?.focus()
  }

  function send() {
    dictation.cancel()
    onSubmit()
  }

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [draft])

  useEffect(() => {
    if (autoFocus && window.matchMedia?.('(pointer: fine)').matches) textareaRef.current?.focus()
  }, [autoFocus])

  function addFiles(fileList) {
    const next = toAttachments(fileList)
    if (next.length) onAttachmentsChange([...attachments, ...next])
  }

  function removeAttachment(id) {
    const removed = attachments.find((attachment) => attachment.id === id)
    if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl)
    onAttachmentsChange(attachments.filter((attachment) => attachment.id !== id))
    textareaRef.current?.focus()
  }

  function submit(event) {
    event.preventDefault()
    if (canSend) send()
  }

  const placeholder = language.code === 'ht' ? 'Poze yon kesyon sou lwa ayisyen yo…' : t('Posez votre question sur le droit haïtien…')

  return (
    <form
      onSubmit={submit}
      className="rounded-[1.75rem] border border-line bg-surface p-2 shadow-[0_2px_12px_-4px_rgb(15_27_45/0.12)] transition-colors focus-within:border-line-strong"
    >
      {attachments.length > 0 && (
        <ul aria-label={t('Pièces jointes')} className="flex gap-2 overflow-x-auto px-1 pb-2 pt-1">
          {attachments.map((attachment) => (
            <AttachmentChip key={attachment.id} attachment={attachment} onRemove={() => removeAttachment(attachment.id)} />
          ))}
        </ul>
      )}

      <label htmlFor="jp-prompt" className="sr-only">{t('Votre question juridique')}</label>
      <textarea
        id="jp-prompt"
        ref={textareaRef}
        rows={1}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => {
          // Typing takes over from dictation so recognized text never overwrites it.
          dictation.cancel()
          onDraftChange(event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            if (canSend) send()
          }
        }}
        onPaste={(event) => {
          if (event.clipboardData.files.length) {
            event.preventDefault()
            addFiles(event.clipboardData.files)
          }
        }}
        className="block max-h-[40dvh] min-h-11 w-full resize-none bg-transparent px-3 py-2.5 text-base leading-6 text-fg outline-none focus-visible:outline-none placeholder:text-fg-subtle"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_FILES}
        multiple
        hidden
        onChange={(event) => {
          addFiles(event.target.files)
          event.target.value = ''
        }}
      />

      <div className="flex items-center gap-1 pt-1">
        <Menu
          label={t('Ajouter')}
          placement="top-start"
          items={[
            { id: 'document', label: t('Joindre un document'), description: t('PDF, DOCX, TXT, MD ou CSV · 20 Mo max.'), icon: FileText, onSelect: () => fileInputRef.current?.click() },
            { id: 'image', label: t('Joindre une image'), description: t('PNG, JPG ou WEBP · 20 Mo max.'), icon: ImageIcon, onSelect: () => fileInputRef.current?.click() },
          ]}
          trigger={(triggerProps) => (
            <IconButton label={t('Ajouter des fichiers')} tooltipPlacement="top" className="rounded-full" {...triggerProps}>
              <Paperclip size={18} aria-hidden="true" />
            </IconButton>
          )}
        />
        {tools}
        <div className="flex-1" />
        {dictation.listening && (
          <span className="mr-1 flex items-center gap-1.5 text-xs font-medium text-danger" aria-hidden="true">
            <span className="size-2 animate-pulse rounded-full bg-danger" />
            {t('Écoute…')}
          </span>
        )}
        {dictation.transcribing && (
          <span className="mr-1 flex items-center gap-1.5 text-xs font-medium text-fg-muted" aria-hidden="true">
            <span className="size-2 animate-pulse rounded-full bg-primary" />
            {t('Transcription…')}
          </span>
        )}
        <span className="sr-only" aria-live="polite">
          {dictation.listening
            ? t('Dictée en cours. Parlez, puis arrêtez la dictée.')
            : dictation.transcribing ? t('Transcription de votre message en cours.') : ''}
        </span>
        {dictation.supported && (
          <IconButton
            label={t(dictation.listening ? 'Arrêter la dictée' : 'Dicter un message')}
            tooltipPlacement="top"
            aria-pressed={dictation.listening}
            onClick={toggleDictation}
            className={cx('rounded-full', dictation.listening && 'bg-danger-soft! text-danger!')}
          >
            {dictation.listening ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          </IconButton>
        )}
        {pending ? (
          <IconButton
            label={t('Arrêter la génération')}
            tooltipPlacement="top"
            onClick={onStop}
            className="rounded-full bg-fg text-canvas hover:bg-fg hover:text-canvas hover:opacity-85"
          >
            <Square size={13} fill="currentColor" aria-hidden="true" />
          </IconButton>
        ) : !canSend && onStartVoice && !dictation.listening ? (
          <IconButton
            label={t('Démarrer une conversation vocale')}
            tooltipPlacement="top"
            onClick={() => {
              dictation.cancel()
              onStartVoice()
            }}
            className="rounded-full bg-secondary! text-canvas! hover:opacity-85"
          >
            <AudioLines size={18} aria-hidden="true" />
          </IconButton>
        ) : (
          <IconButton
            label={t('Envoyer le message')}
            tooltipPlacement="top"
            type="submit"
            disabled={!canSend}
            className={cx(
              'rounded-full',
              canSend ? 'bg-primary text-on-primary hover:bg-primary-hover hover:text-on-primary' : 'bg-hover text-fg-subtle',
            )}
          >
            <ArrowUp size={19} aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </form>
  )
}
