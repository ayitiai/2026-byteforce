import { AlertTriangle, AudioLines, Bookmark, BrainCircuit, Check, Copy, FileQuestion, FileType, FileText, FlaskConical, Languages, Library, MoreHorizontal, Pencil, SplitSquareVertical, RefreshCw, Share2, ThumbsDown, ThumbsUp, Volume2, VolumeX } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { regenerate, sendMessage } from '../../hooks/useChat.js'
import { SHOW_ANSWER_NOTICES } from '../../services/config.js'
import { citationLabel } from '../../lib/citations.js'
import { corpusLabel } from '../../lib/corpora.js'
import { cx } from '../../lib/cx.js'
import { formatMessageTime } from '../../lib/dates.js'
import { answerReliability, isGeneralWarning } from '../../lib/reliability.js'
import { useT } from '../../lib/i18n.js'
import { answerDocument, downloadAnswerDocx, downloadAnswerPdf } from '../../lib/answerDocument.js'
import { toggleReadAloud } from '../../lib/speech.js'
import { useConversations } from '../../stores/conversations.store.js'
import { useCorpora } from '../../stores/corpora.store.js'
import { answerItem, useLibrary } from '../../stores/library.store.js'
import { toast } from '../../stores/toast.store.js'
import { useUi } from '../../stores/ui.store.js'
import LogoMark from '../layout/LogoMark.jsx'
import Badge from '../ui/Badge.jsx'
import Button from '../ui/Button.jsx'
import IconButton from '../ui/IconButton.jsx'
import Menu from '../ui/Menu.jsx'
import { formatFileSize } from './attachments.js'
import LegalSources from './LegalSources.jsx'
import Markdown from './Markdown.jsx'
import SourcePreview from './SourcePreview.jsx'

async function copyToClipboard(text, t) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (error) {
    console.error('Impossible de copier le texte.', error)
    toast({ tone: 'warning', title: t('Copie indisponible'), description: t('Ce navigateur n’autorise pas la copie automatique.') })
    return false
  }
}

function CopyButton({ text, withText = false }) {
  const [copied, setCopied] = useState(false)
  const t = useT()
  const label = t(copied ? 'Copié' : 'Copier')
  const icon = copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />
  async function copy() {
    if (!(await copyToClipboard(text, t))) return
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  if (withText) return <Button size="sm" variant="ghost" className="text-fg-muted" onClick={copy}>{icon} {label}</Button>
  return (
    <IconButton label={label} size="sm" onClick={copy}>
      {icon}
    </IconButton>
  )
}

function VoiceBadge({ message }) {
  const t = useT()
  if (message.channel !== 'voice') return null
  return (
    <span className="inline-flex items-center gap-1 px-1 text-xs text-fg-subtle">
      <AudioLines size={12} aria-hidden="true" /> {t('Vocal')}
    </span>
  )
}

function DemoBadge({ message }) {
  const t = useT()
  if (!message.demo) return null
  return (
    <div className="mb-1.5">
      <Badge tone="warning" className="uppercase">
        <FlaskConical size={11} aria-hidden="true" /> {t('Réponse de démonstration')}
      </Badge>
    </div>
  )
}

/** One line above every answer: how far the service's own data supports it. */
function ReliabilityState({ message }) {
  const t = useT()
  const { id, label, tone } = answerReliability(message)
  return (
    <p data-reliability={id} className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-fg-muted">{t('Fiabilité')} :</span>
      <Badge tone={tone}>{t(label)}</Badge>
    </p>
  )
}

/** Pre-trained answers are not grounded in retrieved documents: say so explicitly. */
function PretrainedNotice({ message }) {
  const t = useT()
  if (message.engine !== 'pretrained') return null
  return (
    <p className="flex gap-2 rounded-r-lg border-l-2 border-warning bg-warning-soft px-3.5 py-2.5 text-sm leading-relaxed text-fg">
      <BrainCircuit size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
      <span>
        {t('Réponse Standard, rédigée sans recherche dans les textes : aucune source ne l’appuie. Vérifiez-la dans la Constitution ou les codes concernés, ou reposez la question avec Pro.')}
      </span>
    </p>
  )
}

function Limitations({ items }) {
  const t = useT()
  if (!items?.length) return null
  return (
    <aside aria-label={t('Limites de la réponse')} className="mt-3 rounded-r-lg border-l-2 border-warning bg-warning-soft px-3.5 py-2.5 text-sm">
      <p className="flex items-center gap-1.5 font-medium text-warning">
        <AlertTriangle size={14} aria-hidden="true" /> {t('Limites de cette réponse')}
      </p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 leading-relaxed text-fg">
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </aside>
  )
}

/** Retrieval answers without any source: say so instead of leaving it implicit. */
function NoSourcesNotice({ message }) {
  const t = useT()
  // A precision request is a question back to the user, not an unsourced answer.
  if (message.engine !== 'rag' || message.citations?.length || message.clarification || message.abstained) return null
  return (
    <p className="flex gap-2 rounded-r-lg border-l-2 border-warning bg-warning-soft px-3.5 py-2.5 text-sm leading-relaxed text-fg">
      <FileQuestion size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
      <span>{t('Aucune source n’a été retrouvée dans les textes consultés : cette réponse n’est appuyée par aucun document. Vérifiez-la dans les textes officiels.')}</span>
    </p>
  )
}

function PartialNotice({ message }) {
  const t = useT()
  if (!message.partial || message.clarification || message.abstained) return null
  return (
    <p role="note" className="flex gap-2 rounded-r-lg border-l-2 border-warning bg-warning-soft px-3.5 py-2.5 text-sm leading-relaxed text-fg">
      <AlertTriangle size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
      <span>{t('Réponse partielle : le service n’a transmis qu’une partie des informations. Seules les données reçues sont affichées.')}</span>
    </p>
  )
}

/** Corpora the backend reports having searched (labels only, never technical ids). */
function CorporaUsed({ ids }) {
  const t = useT()
  const corpora = useCorpora((state) => state.corpora)
  if (!ids?.length) return null
  return (
    <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm text-fg-muted">
      <Library size={13} aria-hidden="true" />
      <span>{t('Textes consultés')} :</span>
      {ids.map((id) => (
        <span key={id} className="rounded-full bg-surface-2 px-2 py-0.5 font-medium text-fg">{t(corpusLabel(id, corpora))}</span>
      ))}
    </p>
  )
}

const WARNING_TITLES = {
  contradiction: 'Contradiction possible entre les sources',
  outdated: 'Texte peut-être modifié ou abrogé',
}

function Warnings({ items }) {
  const t = useT()
  if (!items?.length) return null
  return (
    <aside aria-label={t('Avertissements')} className="rounded-r-lg border-l-2 border-danger bg-danger-soft px-3.5 py-2.5 text-sm">
      <p className="flex items-center gap-1.5 font-medium text-danger">
        <SplitSquareVertical size={14} aria-hidden="true" /> {t('Avertissements')}
      </p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 leading-relaxed text-fg">
        {items.map(({ type, message }) => (
          <li key={`${type}-${message}`}>
            {WARNING_TITLES[type] && <strong className="font-medium">{t(WARNING_TITLES[type])} : </strong>}
            {message}
          </li>
        ))}
      </ul>
    </aside>
  )
}

/**
 * Limitations and the general warnings (unreviewed corpus, translation), after
 * the answer. A regenerated answer repeats them, so they are folded behind one
 * line (one click away, never removed). Specific warnings are never folded.
 */
function LimitationsNotice({ message }) {
  const t = useT()
  const general = (message.warnings ?? []).filter(isGeneralWarning).map((warning) => warning.message)
  const items = [...new Set([...general, ...(message.limitations ?? [])])]
  if (!message.regenerated || !items.length) return <Limitations items={items} />
  return (
    <details className="group/notices mt-3 text-sm">
      <summary className="flex w-fit cursor-pointer items-center gap-1.5 rounded-lg text-fg-muted hover:text-fg">
        <AlertTriangle size={14} aria-hidden="true" />
        {t('Limites de cette réponse')} ({items.length})
      </summary>
      <Limitations items={items} />
    </details>
  )
}

/**
 * The engine's own answer when Claude rewrote it (structure or Kreyòl
 * translation): kept one click away, so the RAG output is never hidden.
 */
function OriginalAnswer({ message }) {
  const t = useT()
  if (!message.originalContent) return null
  const translated = message.postprocessing?.tasks?.includes('translate')
  return (
    <details className="mt-2 text-sm">
      <summary className="flex w-fit cursor-pointer items-center gap-1.5 rounded-lg text-fg-muted hover:text-fg">
        <FileText size={14} aria-hidden="true" />
        {translated ? t('Texte d’origine en français') : t('Réponse d’origine, avant mise en forme')}
      </summary>
      <Markdown content={message.originalContent} className="mt-2 space-y-2 break-words border-l-2 border-line pl-3 leading-relaxed text-fg-muted" />
    </details>
  )
}

const CONFIDENCE_LABELS = { high: 'élevée', medium: 'moyenne', low: 'faible' }
const FINAL_STATUS_LABELS = {
  // An automatic check, never worded as a legal approval.
  APPROVED: 'Cohérente avec les sources (contrôle automatique)',
  APPROVED_WITH_LIMITATIONS: 'Cohérente avec les sources, avec réserves (contrôle automatique)',
  REQUIRES_REVISION: 'À réviser',
  BLOCKED: 'Non fiable',
}
const FINAL_STATUS_TONES = {
  APPROVED: 'text-fg',
  APPROVED_WITH_LIMITATIONS: 'text-warning',
  REQUIRES_REVISION: 'text-warning',
  BLOCKED: 'text-danger',
}
const CLAIM_STATUS_LABELS = {
  PARTIALLY_SUPPORTED: 'partiellement appuyée',
  UNSUPPORTED: 'non soutenue',
  INCORRECT_CITATION: 'citation erronée',
  TEMPORALLY_INVALID: 'pas applicable à ce jour',
}

/**
 * Claude's audit of a regenerated answer against the passages the RAG
 * retrieved (citation audit, uncertainty, final decision) and its quality
 * review. Folded by default; the final decision stays visible in the summary.
 */
function AnswerAnalysis({ analysis, review }) {
  const t = useT()
  if (!analysis && !review) return null
  const source = (item) => [item.document, item.article].filter(Boolean).join(', ')
  return (
    <details className="mt-3 rounded-2xl border border-primary/30 bg-surface-2 px-3.5 py-2.5 text-sm">
      <summary className="flex cursor-pointer flex-wrap items-center gap-1.5 font-medium text-fg">
        <BrainCircuit size={14} aria-hidden="true" className="text-link" />
        {t('Analyse approfondie')}
        {analysis && (
          <>
            <span className={cx('font-medium', FINAL_STATUS_TONES[analysis.finalStatus])}>· {t(FINAL_STATUS_LABELS[analysis.finalStatus])}</span>
            <span className="font-normal text-fg-muted">
              · {t('{supported} appuyée(s), {unsupported} non soutenue(s)', { supported: analysis.supporting.length, unsupported: analysis.unsupported.length })}
            </span>
          </>
        )}
        {review && <span className="font-normal text-fg-muted">· {t('Qualité : {score}/5', { score: review.average })}</span>}
      </summary>
      <div className="mt-2 space-y-3 leading-relaxed text-fg">
        {analysis && <Markdown content={analysis.legalAnalysis} className="space-y-2 break-words" />}
        {analysis?.supporting.length > 0 && (
          <section>
            <h4 className="font-medium">{t('Affirmations appuyées par les passages')}</h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {analysis.supporting.map((item) => (
                <li key={`${item.sourceNumber}-${item.claim}`}>
                  {item.claim}
                  {item.status === 'PARTIALLY_SUPPORTED' ? <em className="text-fg-muted"> ({t(CLAIM_STATUS_LABELS.PARTIALLY_SUPPORTED)})</em> : null}
                  {' '}<span className="text-fg-muted">[{item.sourceNumber}]{source(item) ? ` ${source(item)}` : ''}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {analysis?.unsupported.length > 0 && (
          <section className="rounded-xl border border-warning/30 bg-warning-soft px-3 py-2">
            <h4 className="flex items-center gap-1.5 font-medium text-warning">
              <AlertTriangle size={14} aria-hidden="true" /> {t('Affirmations non soutenues par les passages')}
            </h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {analysis.unsupported.map((item) => (
                <li key={item.claim}>
                  {item.claim} <strong className="font-medium">({t(CLAIM_STATUS_LABELS[item.status] ?? CLAIM_STATUS_LABELS.UNSUPPORTED)})</strong>
                  {item.reason ? <span className="text-fg-muted"> — {item.reason}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        )}
        {analysis?.contradictions.length > 0 && (
          <section className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2">
            <h4 className="font-medium text-danger">{t('Contradictions entre les sources')}</h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {analysis.contradictions.map((item) => (
                <li key={item.description}>
                  {item.description}{item.sourceNumbers.length ? <span className="text-fg-muted"> [{item.sourceNumbers.join(', ')}]</span> : null}
                </li>
              ))}
            </ul>
          </section>
        )}
        {analysis?.limitationsToDisclose.length > 0 && (
          <section>
            <h4 className="font-medium">{t('Réserves à connaître')}</h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">{analysis.limitationsToDisclose.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        )}
        {analysis?.missing.length > 0 && (
          <section>
            <h4 className="font-medium">{t('À vérifier aussi')}</h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">{analysis.missing.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        )}
        {review && (review.criticalErrors.length > 0 || review.weaknesses.length > 0) && (
          <section>
            <h4 className="font-medium">{t('Qualité de la réponse : {score}/5', { score: review.average })}</h4>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {review.criticalErrors.map((item) => <li key={`e-${item}`} className="text-danger">{t('Erreur critique')} : {item}</li>)}
              {review.weaknesses.map((item) => <li key={`w-${item}`}>{item}</li>)}
            </ul>
          </section>
        )}
        <p className="text-xs text-fg-muted">
          {analysis ? `${t('Confiance : {level}', { level: t(CONFIDENCE_LABELS[analysis.confidence]) })} · ` : ''}
          {t('Relecture par un juriste nécessaire.')}
          {analysis?.disclaimer ? ` ${analysis.disclaimer}` : ''}
        </p>
      </div>
    </details>
  )
}

function Attachments({ attachments, align }) {
  const t = useT()
  if (!attachments?.length) return null
  return (
    <ul className={cx('mb-2 flex flex-wrap gap-2', align === 'end' && 'justify-end')} aria-label={t('Pièces jointes')}>
      {attachments.map((file) => (
        <li
          key={file.id}
          title={t('Le contenu du fichier n’est pas conservé dans l’historique local.')}
          className="flex max-w-60 items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2 text-sm"
        >
          <FileText size={16} aria-hidden="true" className="shrink-0 text-link" />
          <span className="min-w-0">
            <span className="block truncate font-medium text-fg">{file.name}</span>
            <span className="block text-xs text-fg-muted">{formatFileSize(file.size)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function UserMessage({ conversationId, message, pending }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(message.content)
  const textareaRef = useRef(null)

  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!editing || !textarea) return
    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [editing, value])

  function submitEdit() {
    if (!value.trim() || pending) return
    setEditing(false)
    sendMessage({ conversationId, content: value, editMessageId: message.id })
  }

  if (editing) {
    return (
      <div className="ml-auto w-full max-w-[85%] rounded-2xl bg-surface-2 p-3">
        <label htmlFor={`edit-${message.id}`} className="sr-only">{t('Modifier le message')}</label>
        <textarea
          id={`edit-${message.id}`}
          ref={textareaRef}
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setEditing(false)
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              submitEdit()
            }
          }}
          className="block max-h-[50dvh] w-full resize-none bg-transparent px-1 text-base leading-7 text-fg outline-none focus-visible:outline-none"
        />
        {message.attachments?.length > 0 && (
          <p className="px-1 pt-1 text-xs text-fg-muted">{t('Les pièces jointes ne seront pas renvoyées.')}</p>
        )}
        <div className="mt-2 flex justify-end gap-2">
          <Button size="sm" onClick={() => { setEditing(false); setValue(message.content) }}>{t('Annuler')}</Button>
          <Button size="sm" variant="primary" disabled={!value.trim() || pending} onClick={submitEdit}>{t('Envoyer')}</Button>
        </div>
        <p className="px-1 pt-2 text-xs text-fg-subtle">{t('Les réponses qui suivent ce message seront remplacées.')}</p>
      </div>
    )
  }

  return (
    <div className="group/message flex flex-col items-end">
      <Attachments attachments={message.attachments} align="end" />
      {message.content && (
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-surface-2 px-4 py-2.5 text-base leading-7 text-fg">
          {message.content}
        </div>
      )}
      <div className="mt-1 flex items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover/message:opacity-100 [@media(hover:none)]:opacity-100">
        <VoiceBadge message={message} />
        <time dateTime={message.createdAt} className="px-1 text-xs text-fg-subtle">{formatMessageTime(message.createdAt)}</time>
        {message.content && <CopyButton text={message.content} />}
        <IconButton label={t('Modifier')} size="sm" disabled={pending} onClick={() => setEditing(true)}>
          <Pencil size={15} aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  )
}

function AssistantMessage({ conversationId, message, isLast, pending }) {
  const t = useT()
  const updateMessage = useConversations((state) => state.updateMessage)
  const conversation = useConversations((state) => state.getConversation(conversationId))
  const speaking = useUi((state) => state.speakingMessageId === message.id)
  const saved = useLibrary((state) => state.items.some(({ key }) => key === `answer:${message.id}`))
  const toggleItem = useLibrary((state) => state.toggleItem)
  const [openSource, setOpenSource] = useState(null)

  // The engine numbers its markers in the order of `citations`, so [1] is the
  // first source. A number without a source stays plain text.
  function renderCitation(number) {
    const citation = message.citations?.[number - 1]
    if (!citation) return null
    return (
      <button
        type="button"
        aria-label={t('Voir la source [{number}] : {label}', { number, label: citationLabel(citation) })}
        onClick={() => setOpenSource(citation)}
        className="inline-block min-w-6 rounded px-0.5 text-center text-sm font-semibold leading-6 text-link hover:underline"
      >
        [{number}]
      </button>
    )
  }

  function setFeedback(value) {
    updateMessage(conversationId, message.id, { feedback: message.feedback === value ? null : value })
  }

  // The question this answer replies to: the closest previous user message.
  function questionFor() {
    const messages = conversation?.messages ?? []
    const index = messages.findIndex((item) => item.id === message.id)
    return messages.slice(0, index < 0 ? messages.length : index).reverse().find((item) => item.role === 'user')?.content ?? ''
  }

  async function download(format) {
    try {
      const doc = answerDocument({ message, question: questionFor(), conversationTitle: conversation?.title })
      await (format === 'docx' ? downloadAnswerDocx(doc) : downloadAnswerPdf(doc))
    } catch (error) {
      console.error('Échec de l’export de la réponse.', error)
      toast({ tone: 'warning', title: t('Le téléchargement a échoué.') })
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: t('Réponse JuriPredict'), text: message.content })
      } catch (error) {
        if (error.name !== 'AbortError') toast({ tone: 'warning', title: t('Le partage a échoué.') })
      }
      return
    }
    if (await copyToClipboard(message.content, t)) {
      toast({ tone: 'success', title: t('Réponse copiée'), description: t('Le partage natif n’est pas disponible ; le texte a été copié.') })
    }
  }

  const otherLanguage = message.language === 'ht' ? 'fr' : 'ht'
  const moreActions = [
    { id: 'read', label: t(speaking ? 'Arrêter la lecture' : 'Lire à voix haute'), icon: speaking ? VolumeX : Volume2, onSelect: () => toggleReadAloud(message) },
    { id: 'share', label: t('Partager la réponse'), icon: Share2, onSelect: share },
    ...(message.content ? [
      { id: 'docx', label: t('Télécharger en Word'), icon: FileType, onSelect: () => download('docx') },
      { id: 'pdf', label: t('Télécharger en PDF'), icon: FileText, onSelect: () => download('pdf') },
    ] : []),
    // Same question, answered in the other language; the saved preference is unchanged.
    ...(isLast ? [{ id: 'language', label: t(otherLanguage === 'fr' ? 'Régénérer en français' : 'Régénérer en kreyòl'), icon: Languages, disabled: pending, onSelect: () => regenerate(conversationId, { language: otherLanguage }) }] : []),
    { id: 'up', type: 'checkbox', separatorBefore: true, label: t('Réponse utile'), icon: ThumbsUp, checked: message.feedback === 'up', onSelect: () => setFeedback('up') },
    { id: 'down', type: 'checkbox', label: t('Réponse à améliorer'), icon: ThumbsDown, checked: message.feedback === 'down', onSelect: () => setFeedback('down') },
  ]

  return (
    <div className="group/message flex gap-3 sm:gap-4">
      <LogoMark className="mt-0.5 size-8 shrink-0" />
      <div className="min-w-0 flex-1">
        {/* Lets screen readers jump from answer to answer; the answer's own headings start at h3. */}
        <h2 className="sr-only">{t('Réponse de JuriPredict')}</h2>
        {SHOW_ANSWER_NOTICES && <DemoBadge message={message} />}
        {/* What makes the answer less reliable is read before the answer itself. */}
        {SHOW_ANSWER_NOTICES && (
          <div className="mb-3 space-y-2">
            <ReliabilityState message={message} />
            <PartialNotice message={message} />
            <PretrainedNotice message={message} />
            <NoSourcesNotice message={message} />
            <Warnings items={message.warnings?.filter((warning) => !isGeneralWarning(warning))} />
          </div>
        )}
        {message.content && <Markdown content={message.content} renderCitation={renderCitation} className="space-y-4 break-words text-base leading-[1.75] text-fg" />}
        {openSource && <SourcePreview citation={openSource} open onClose={() => setOpenSource(null)} />}
        {SHOW_ANSWER_NOTICES && <OriginalAnswer message={message} />}
        <AnswerAnalysis analysis={message.analysis} review={message.review} />
        {SHOW_ANSWER_NOTICES && <LimitationsNotice message={message} />}
        <CorporaUsed ids={message.corporaUsed} />
        <LegalSources sources={message.citations} saveConversationId={conversation?.ephemeral ? null : conversationId} />
        <div
          className={cx(
            'mt-2 flex flex-wrap items-center gap-0.5 transition-opacity print:hidden',
            isLast ? 'opacity-100' : 'opacity-0 focus-within:opacity-100 group-hover/message:opacity-100 [@media(hover:none)]:opacity-100',
          )}
        >
          {/* The three useful actions in sight, the others one click away. */}
          {message.content && <CopyButton text={message.content} withText />}
          {!conversation?.ephemeral && (
            <Button
              size="sm"
              variant="ghost"
              className="text-fg-muted"
              aria-pressed={saved}
              onClick={() => toggleItem(answerItem({ conversationId, conversationTitle: conversation?.title ?? '', message }))}
            >
              <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" /> {t(saved ? 'Enregistré' : 'Enregistrer')}
            </Button>
          )}
          {speaking && (
            <IconButton label={t('Arrêter la lecture')} size="sm" active onClick={() => toggleReadAloud(message)}>
              <VolumeX size={15} aria-hidden="true" />
            </IconButton>
          )}
          {isLast && (
            <IconButton label={t('Régénérer la réponse')} size="sm" disabled={pending} onClick={() => regenerate(conversationId)}>
              <RefreshCw size={15} aria-hidden="true" />
            </IconButton>
          )}
          <Menu
            label={t('Plus d’actions')}
            items={moreActions}
            trigger={(triggerProps) => (
              <IconButton label={t('Plus d’actions')} size="sm" {...triggerProps}>
                <MoreHorizontal size={16} aria-hidden="true" />
              </IconButton>
            )}
          />
          <VoiceBadge message={message} />
          <time dateTime={message.createdAt} className="px-1 text-xs text-fg-subtle">{formatMessageTime(message.createdAt)}</time>
        </div>
      </div>
    </div>
  )
}

export default function Message({ conversationId, message, isLast, pending }) {
  const t = useT()
  return (
    <article aria-label={t(message.role === 'user' ? 'Votre message' : 'Réponse de JuriPredict')} data-message-role={message.role} className="animate-rise-in">
      {message.role === 'user' ? (
        <UserMessage conversationId={conversationId} message={message} pending={pending} />
      ) : (
        <AssistantMessage conversationId={conversationId} message={message} isLast={isLast} pending={pending} />
      )}
    </article>
  )
}
