import { DOCUMENT_ANALYSIS } from '../services/runtimeOptions.js'
import { AlertTriangle, ArrowDown, Library, LogIn, MessageCircleDashed, MessageSquareOff, MoreHorizontal, RefreshCw, Share2, Upload } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { releaseAttachments, toAttachments } from '../components/chat/attachments.js'
import Composer from '../components/chat/Composer.jsx'
import StreamingAnswer from '../components/chat/StreamingAnswer.jsx'
import CorpusSelector from '../components/chat/CorpusSelector.jsx'
import Message from '../components/chat/Message.jsx'
import EngineSelector from '../components/chat/EngineSelector.jsx'
import SignInPrompt from '../components/chat/SignInPrompt.jsx'
import Welcome from '../components/chat/Welcome.jsx'
import AppHeader from '../components/shell/AppHeader.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import IconButton from '../components/ui/IconButton.jsx'
import Menu from '../components/ui/Menu.jsx'
import { regenerate, sendMessage, stopGeneration, useChatState } from '../hooks/useChat.js'
import { useAssistantAccess } from '../hooks/useAssistantAccess.js'
import { useConversationActions } from '../hooks/useConversationActions.js'
import { readDraft, saveDraft } from '../lib/draft.js'
import { answerReliability } from '../lib/reliability.js'
import { SHOW_ANSWER_NOTICES } from '../services/config.js'
import { useElapsedSeconds } from '../hooks/useElapsedSeconds.js'
import { DEFAULT_CORPUS_SELECTION } from '../lib/corpora.js'
import { translateError, useT } from '../lib/i18n.js'
import { clearPendingQuestion, keepPendingQuestion, readPendingQuestion } from '../lib/pendingQuestion.js'
import { useConversations } from '../stores/conversations.store.js'
import { usePreferences } from '../stores/preferences.store.js'
import { useUi } from '../stores/ui.store.js'

const NEAR_BOTTOM = 120

/**
 * Shows the latest exchange from its question: the view goes down until the
 * question reaches the top, never further, so an answer is read from its start.
 * It never moves up, which would pull back a reader who is already further down.
 */
function showLatestExchange(container, behavior) {
  const question = [...container.querySelectorAll('[data-message-role="user"]')].at(-1)
  const bottom = container.scrollHeight - container.clientHeight
  const top = question ? Math.min(question.offsetTop - 16, bottom) : bottom
  if (top > container.scrollTop) container.scrollTo({ top, behavior })
}
const DEFAULT_TITLE = 'JuriPredict AI — Recherche et droit haïtien'

function ChatHeaderActions({ conversation, ephemeral }) {
  const t = useT()
  const navigate = useNavigate()
  const openDialog = useUi((state) => state.openConversationDialog)
  const actions = useConversationActions(conversation, { includeExport: true })

  if (!conversation) {
    return (
      <IconButton
        label={t(ephemeral ? 'Quitter la conversation éphémère' : 'Conversation éphémère')}
        active={ephemeral}
        aria-pressed={ephemeral}
        onClick={() => navigate(ephemeral ? '/assistant' : '/assistant?ephemere=1', { replace: true })}
      >
        <MessageCircleDashed size={19} aria-hidden="true" />
      </IconButton>
    )
  }
  if (conversation.ephemeral) {
    return (
      <Badge tone="primary">
        <MessageCircleDashed size={12} aria-hidden="true" /> {t('Éphémère')}
      </Badge>
    )
  }

  return (
    <>
      <Button size="sm" variant="ghost" className="max-sm:hidden" onClick={() => openDialog('share', conversation.id)}>
        <Share2 size={16} aria-hidden="true" /> {t('Partager')}
      </Button>
      <Menu
        label={t('Options de la conversation')}
        placement="bottom-end"
        items={actions}
        trigger={(triggerProps) => (
          <IconButton label={t('Options de la conversation')} {...triggerProps}>
            <MoreHorizontal size={19} aria-hidden="true" />
          </IconButton>
        )}
      />
    </>
  )
}

// A local model can take one to two minutes: the indicator shows the elapsed time
// and says why, so a long wait does not look like a frozen page. The counter is
// hidden from screen readers; only the phase message is announced.
function PendingIndicator() {
  const t = useT()
  const seconds = useElapsedSeconds()
  const phase = seconds < 5
    ? t('En attente de la réponse du service…')
    : seconds < 20
      ? t('Rédaction de la réponse à partir des articles retrouvés…')
      : t('La réponse est longue à préparer ; cela peut prendre une à deux minutes.')
  return (
    <div className="flex animate-fade-in items-center gap-3 text-sm text-fg-muted">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="size-1.5 animate-pulse rounded-full bg-primary" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
      <span role="status">{phase}</span>
      {seconds >= 5 && <span aria-hidden="true" className="tabular-nums">{t('{seconds} s', { seconds })}</span>}
    </div>
  )
}

// Errors that retrying as-is cannot fix.
const NOT_RETRYABLE = new Set(['unauthorized', 'forbidden', 'payload_too_large'])

function ErrorNotice({ conversationId, error, kind, canRetry }) {
  const t = useT()
  const setError = useConversations((state) => state.setError)
  const setPreference = usePreferences((state) => state.setPreference)
  const retryable = canRetry && !NOT_RETRYABLE.has(kind)
  return (
    <div role="alert" className="flex animate-fade-in flex-col gap-3 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm sm:flex-row sm:items-center">
      <AlertTriangle size={18} aria-hidden="true" className="shrink-0 text-danger" />
      <p className="flex-1 leading-relaxed text-fg">
        <strong className="font-medium">{t('Aucune réponse générée.')}</strong> {translateError(t, error)}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => setError(conversationId, '')}>{t('Ignorer')}</Button>
        {kind === 'unauthorized' && (
          <Link
            to="/connexion"
            className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            <LogIn size={14} aria-hidden="true" /> {t('Se connecter')}
          </Link>
        )}
        {kind === 'corpus_unavailable' && canRetry && (
          <Button
            size="sm"
            onClick={() => {
              setPreference('corpusSelection', DEFAULT_CORPUS_SELECTION)
              regenerate(conversationId)
            }}
          >
            <Library size={14} aria-hidden="true" /> {t('Chercher dans tous les textes')}
          </Button>
        )}
        {retryable && (
          <Button size="sm" variant="primary" onClick={() => regenerate(conversationId)}>
            <RefreshCw size={14} aria-hidden="true" /> {t('Réessayer')}
          </Button>
        )}
      </div>
    </div>
  )
}

function ChatView({ conversationId }) {
  const t = useT()
  const navigate = useNavigate()
  const conversation = useConversations((state) =>
    conversationId ? state.conversations.find(({ id }) => id === conversationId) : null,
  )
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const ephemeral = conversation ? Boolean(conversation.ephemeral) : searchParams.get('ephemere') === '1'
  const { pending, error, errorKind } = useChatState(conversationId)
  const stream = useConversations((state) => (conversationId ? state.streams?.[conversationId] : undefined))
  // A skill opens the assistant with a question template to complete (draft);
  // the home page hands over a question to send right away (`send: true`); a
  // question kept while the visitor signed in comes back as the draft.
  const handedOverPrompt = location.state?.send ? location.state.prompt?.trim() ?? '' : ''
  const [draft, setDraft] = useState(() =>
    handedOverPrompt ? '' : location.state?.prompt || readPendingQuestion() || (ephemeral ? '' : readDraft(conversationId)),
  )
  const { ready: accessReady, signInRequired } = useAssistantAccess()
  const handedOverSentRef = useRef(false)
  const [attachments, setAttachments] = useState([])
  const openVoiceSession = useUi((state) => state.openVoiceSession)
  const [dragging, setDragging] = useState(false)
  const [nearBottom, setNearBottom] = useState(true)
  const scrollRef = useRef(null)
  const nearBottomRef = useRef(true)
  const attachmentsRef = useRef(attachments)

  const messages = conversation?.messages ?? []
  const lastMessage = messages.at(-1)

  useEffect(() => {
    attachmentsRef.current = attachments
  }, [attachments])

  // Kept across a reload; never for an ephemeral conversation.
  useEffect(() => {
    if (!handedOverPrompt) saveDraft(conversationId, ephemeral ? '' : draft)
  }, [conversationId, draft, ephemeral, handedOverPrompt])

  useEffect(() => () => releaseAttachments(attachmentsRef.current), [])

  // Sent once (the ref survives StrictMode's double effect); `replace` keeps the
  // Back button from returning to /assistant and sending the question again.
  // A guest's question is kept for after sign-in instead of being sent (the API
  // would refuse it); waiting for `accessReady` avoids sending before the session is known.
  useEffect(() => {
    if (!handedOverPrompt || conversationId || handedOverSentRef.current || !accessReady) return
    handedOverSentRef.current = true
    if (signInRequired) {
      keepPendingQuestion(handedOverPrompt)
      navigate('/assistant', { replace: true, state: null })
      return
    }
    const id = sendMessage({ content: handedOverPrompt, ephemeral })
    if (id) navigate(`/assistant/c/${id}`, { replace: true })
  }, [handedOverPrompt, conversationId, ephemeral, navigate, accessReady, signInRequired])

  // One announcement for screen readers, with the reliability state, when an answer arrives.
  const [wasPending, setWasPending] = useState(pending)
  const [announcement, setAnnouncement] = useState('')
  if (pending !== wasPending) {
    setWasPending(pending)
    const answered = !pending && !error && lastMessage?.role === 'assistant'
    const state = answered && SHOW_ANSWER_NOTICES ? ` ${t(answerReliability(lastMessage).label)}.` : ''
    setAnnouncement(answered ? `${t('Réponse reçue.')}${state}` : '')
  }

  const title = conversation?.title
  useEffect(() => {
    document.title = `${title ?? t('Assistant juridique')} · JuriPredict`
    return () => {
      document.title = DEFAULT_TITLE
    }
  }, [title, t])

  // Follow new content while the reader is near the end, and always after sending.
  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container || !messages.length) return
    if (nearBottomRef.current || lastMessage?.role === 'user') {
      showLatestExchange(container, messages.length > 1 ? 'smooth' : 'auto')
    }
  }, [messages.length, lastMessage?.role, pending, error])

  // The provisional streamed answer grows without adding a message: keep it in view
  // only if the reader has not scrolled up to read something else.
  const streamedLength = stream?.text?.length ?? 0
  useLayoutEffect(() => {
    const container = scrollRef.current
    if (!container || !streamedLength || !nearBottomRef.current) return
    showLatestExchange(container, 'auto')
  }, [streamedLength])

  function handleScroll() {
    const container = scrollRef.current
    const isNear = container.scrollHeight - container.scrollTop - container.clientHeight < NEAR_BOTTOM
    nearBottomRef.current = isNear
    setNearBottom(isNear)
  }

  function submit() {
    clearPendingQuestion()
    saveDraft(conversationId, '')
    const id = sendMessage({ conversationId, content: draft, attachments, ephemeral })
    setDraft('')
    releaseAttachments(attachments)
    setAttachments([])
    if (id && id !== conversationId) navigate(`/assistant/c/${id}`)
  }

  if (conversationId && !conversation) {
    return (
      <>
        <AppHeader title={t('Conversation introuvable')} />
        <EmptyState
          icon={MessageSquareOff}
          title={t('Conversation introuvable')}
          description={t('Elle a peut-être été supprimée ou n’existe pas dans ce navigateur.')}
          action={<Button variant="primary" onClick={() => navigate('/assistant')}>{t('Nouvelle conversation')}</Button>}
        />
      </>
    )
  }

  const composer = signInRequired ? (
    <SignInPrompt next={location.pathname} questionKept={Boolean(readPendingQuestion())} />
  ) : (
    <Composer
      draft={draft}
      onDraftChange={setDraft}
      attachments={attachments}
      onAttachmentsChange={setAttachments}
      pending={pending}
      onSubmit={submit}
      onStop={() => stopGeneration(conversationId)}
      compact={messages.length > 0}
      // Voice transcripts are saved to the conversation: not available when ephemeral.
      onStartVoice={ephemeral ? undefined : () => openVoiceSession(conversationId)}
      tools={<CorpusSelector />}
      autoFocus
    />
  )

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onDragEnter={(event) => {
        if (DOCUMENT_ANALYSIS && event.dataTransfer.types.includes('Files')) setDragging(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!DOCUMENT_ANALYSIS) return
        const next = toAttachments(event.dataTransfer.files)
        if (next.length) setAttachments((current) => [...current, ...next])
      }}
    >
      <AppHeader leading={<EngineSelector />} actions={<ChatHeaderActions conversation={conversation} ephemeral={ephemeral} />} />

      <p role="status" className="sr-only">{announcement}</p>
      <div ref={scrollRef} onScroll={handleScroll} className="relative min-h-0 flex-1 overflow-y-auto print:overflow-visible">
        {messages.length === 0 ? (
          <Welcome composer={composer} ephemeral={ephemeral} />
        ) : (
          <div className="mx-auto flex w-full max-w-(--jp-content-width) flex-col gap-8 px-4 pb-8 pt-4">
            <h1 className="sr-only">{conversation.title}</h1>
            <p className="hidden text-xl font-semibold print:block">{conversation.title}</p>
            {messages.map((message, index) => (
              <Message
                key={message.id}
                conversationId={conversationId}
                message={message}
                isLast={index === messages.length - 1}
                pending={pending}
              />
            ))}
            {pending && (stream ? <StreamingAnswer stream={stream} /> : <PendingIndicator />)}
            {error && !pending && (
              <ErrorNotice conversationId={conversationId} error={error} kind={errorKind} canRetry={lastMessage?.role === 'user'} />
            )}
          </div>
        )}
      </div>

      {messages.length > 0 && (
        <div className="relative shrink-0 px-3 pb-[max(0.375rem,env(safe-area-inset-bottom))] print:hidden sm:px-4 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {!nearBottom && (
            <IconButton
              label={t('Aller en bas de la conversation')}
              tooltip={false}
              onClick={() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })}
              round
              className="absolute -top-12 left-1/2 -translate-x-1/2 border border-line bg-surface shadow-pop"
            >
              <ArrowDown size={17} aria-hidden="true" />
            </IconButton>
          )}
          <div className="mx-auto max-w-(--jp-content-width)">
            {composer}
            <p className="mt-1 text-center text-xs text-fg-subtle sm:mt-2">
              <span className="sm:hidden">{t('Peut se tromper. Pas un avis juridique.')}</span>
              <span className="hidden sm:inline">{t('JuriPredict peut se tromper. Vérifiez toute référence dans les textes officiels ; ceci n’est pas un avis juridique.')}</span>
            </p>
          </div>
        </div>
      )}

      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 grid animate-fade-in place-items-center bg-canvas/85">
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-primary px-10 py-8 text-center">
            <Upload size={26} aria-hidden="true" className="text-link" />
            <p className="font-medium text-fg">{t('Déposez vos fichiers')}</p>
            <p className="text-sm text-fg-muted">{t('PDF, Word (.docx), TXT ou MD · 10 Mo max · un document par question.')}</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default function ChatPage() {
  const { conversationId } = useParams()
  // A fresh view per conversation resets the draft, scroll and drag state.
  return <ChatView key={conversationId ?? 'new'} conversationId={conversationId} />
}
