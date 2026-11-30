import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'
import { useToasts } from '../../stores/toast.store.js'
import Composer from './Composer.jsx'

class FakeRecognition {
  static instances = []
  constructor() {
    FakeRecognition.instances.push(this)
    this.start = vi.fn()
    this.stop = vi.fn(() => this.onend?.())
    this.abort = vi.fn(() => this.onend?.())
  }
  emit(...transcripts) {
    this.onresult({ results: transcripts.map((transcript) => [{ transcript }]) })
  }
}

function Harness({ initialDraft = '', onSubmit = () => {} }) {
  const [draft, setDraft] = useState(initialDraft)
  return (
    <Composer draft={draft} onDraftChange={setDraft} attachments={[]} onAttachmentsChange={() => {}} pending={false} onSubmit={onSubmit} onStop={() => {}} />
  )
}

const prompt = () => screen.getByRole('textbox', { name: 'Votre question juridique' })

const DOCUMENT = {
  id: 'a1',
  name: 'contrat.pdf',
  size: 2048,
  type: 'application/pdf',
  file: null,
  previewUrl: null,
}

const IMAGE = {
  id: 'a2',
  name: 'photo.png',
  size: 4096,
  type: 'image/png',
  file: null,
  previewUrl: 'blob:preview',
}

function renderComposer(props = {}) {
  const onAttachmentsChange = vi.fn()
  const onSubmit = vi.fn()
  const view = render(
    <Composer
      draft=""
      onDraftChange={() => {}}
      attachments={[]}
      onAttachmentsChange={onAttachmentsChange}
      pending={false}
      onSubmit={onSubmit}
      {...props}
    />,
  )
  return { ...view, onAttachmentsChange, onSubmit }
}

beforeEach(() => {
  localStorage.clear()
  usePreferences.setState({ ...PREFERENCE_DEFAULTS })
  if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {}
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  FakeRecognition.instances = []
  window.webkitSpeechRecognition = FakeRecognition
  useToasts.setState({ toasts: [] })
})

afterEach(() => {
  delete window.webkitSpeechRecognition
  vi.restoreAllMocks()
})

describe('Composer dictation', () => {
  beforeEach(() => {
    usePreferences.setState({ responseLanguage: 'ht-HT' })
  })

  it('hides the microphone when the browser has no speech recognition', () => {
    delete window.webkitSpeechRecognition
    render(<Harness />)
    expect(screen.queryByRole('button', { name: 'Dicter un message' })).not.toBeInTheDocument()
  })

  it('appends recognized speech to the draft in the response language', async () => {
    const user = userEvent.setup()
    render(<Harness initialDraft="Article 24 :" />)
    await user.click(screen.getByRole('button', { name: 'Dicter un message' }))

    const recognition = FakeRecognition.instances[0]
    expect(recognition.start).toHaveBeenCalled()
    expect(recognition.lang).toBe('ht-HT')
    expect(screen.getByRole('button', { name: 'Arrêter la dictée' })).toHaveAttribute('aria-pressed', 'true')

    act(() => recognition.emit(' que dit', ' la loi ?'))
    expect(prompt()).toHaveValue('Article 24 : que dit la loi ?')

    await user.click(screen.getByRole('button', { name: 'Arrêter la dictée' }))
    expect(recognition.stop).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Dicter un message' })).toBeInTheDocument()
  })

  it('stops dictation when the user types or sends', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSubmit={onSubmit} />)

    await user.click(screen.getByRole('button', { name: 'Dicter un message' }))
    await user.type(prompt(), 'x')
    expect(FakeRecognition.instances[0].abort).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Dicter un message' }))
    act(() => FakeRecognition.instances[1].emit('question dictée'))
    await user.keyboard('{Enter}')
    expect(FakeRecognition.instances[1].abort).toHaveBeenCalled()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('explains a refused microphone permission', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Dicter un message' }))
    act(() => FakeRecognition.instances[0].onerror({ error: 'not-allowed' }))
    expect(useToasts.getState().toasts.map((toast) => toast.title)).toContain('Accès au micro refusé')
  })
})

describe('Composer attachments', () => {
  it('renders without attachments and keeps the send button disabled on an empty draft', () => {
    renderComposer()

    expect(screen.queryByRole('list', { name: 'Pièces jointes' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Envoyer le message' })).toBeDisabled()
  })

  it('renders every attachment with its translated accessible remove label', () => {
    renderComposer({ attachments: [DOCUMENT, IMAGE] })

    const list = screen.getByRole('list', { name: 'Pièces jointes' })
    expect(list).toHaveTextContent('contrat.pdf')
    expect(list).toHaveTextContent('PDF · 2 Ko')
    expect(list).toHaveTextContent('photo.png')
    expect(screen.getByRole('button', { name: 'Retirer contrat.pdf' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retirer photo.png' })).toBeInTheDocument()
  })

  it('removes an attachment, revokes its preview URL and keeps the textarea focused', async () => {
    const user = userEvent.setup()
    const { onAttachmentsChange } = renderComposer({ attachments: [DOCUMENT, IMAGE] })

    await user.click(screen.getByRole('button', { name: 'Retirer photo.png' }))

    expect(onAttachmentsChange).toHaveBeenCalledWith([DOCUMENT])
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
    expect(prompt()).toHaveFocus()
  })

  it('allows sending an attachment without any text', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderComposer({ attachments: [DOCUMENT] })

    const send = screen.getByRole('button', { name: 'Envoyer le message' })
    expect(send).toBeEnabled()
    await user.click(send)

    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('renders the stop button while a response is pending', () => {
    renderComposer({ pending: true, draft: 'Question' })

    expect(screen.getByRole('button', { name: 'Arrêter la génération' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Envoyer le message' })).not.toBeInTheDocument()
  })
})
