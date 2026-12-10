import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { corporaFromConfig } from '../../lib/corpora.js'
import { useConversations } from '../../stores/conversations.store.js'
import { useCorpora } from '../../stores/corpora.store.js'
import { PREFERENCE_DEFAULTS, usePreferences } from '../../stores/preferences.store.js'
import CorpusSelector from './CorpusSelector.jsx'
import Message from './Message.jsx'

// Answer notices can be hidden (VITE_SHOW_ANSWER_NOTICES='false'); these tests
// cover both states.
const flags = vi.hoisted(() => ({ notices: true }))
vi.mock('../../services/config.js', async (importOriginal) => ({
  ...(await importOriginal()),
  get SHOW_ANSWER_NOTICES() { return flags.notices },
}))

const now = new Date().toISOString()

function setCorpora(ids) {
  useCorpora.setState({ ...corporaFromConfig(ids), source: 'config', status: 'ready', error: '' })
}

function renderMessage(message) {
  useConversations.setState({
    conversations: [{ id: 'c', title: 'Test', updatedAt: now, messages: [message] }],
    pending: {},
    errors: {},
    errorKinds: {},
  })
  return render(
    <MemoryRouter>
      <Message conversationId="c" message={message} isLast pending={false} />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  usePreferences.setState({ ...PREFERENCE_DEFAULTS })
  setCorpora(['GLOBAL_MULTI_CORPUS_RAG', 'PENAL_RAG', 'CONSTITUTIONAL_RAG'])
})

describe('CorpusSelector', () => {
  it('switches between the global search, one corpus and several corpora', async () => {
    const user = userEvent.setup()
    render(<CorpusSelector />)
    const trigger = screen.getByRole('button', { name: 'Textes à consulter : Tous les textes' })

    await user.click(trigger)
    expect(screen.getByRole('menuitemradio', { name: 'Tous les textes' })).toHaveAttribute('aria-checked', 'true')
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Code pénal' }))
    expect(usePreferences.getState().corpusSelection).toEqual({ mode: 'targeted', corpora: ['PENAL_RAG'] })
    // Checkboxes keep the menu open for a multiple selection.
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Constitution' }))
    expect(usePreferences.getState().corpusSelection.corpora).toEqual(['PENAL_RAG', 'CONSTITUTIONAL_RAG'])
    expect(screen.getByRole('button', { name: 'Textes à consulter : 2 textes' })).toBeInTheDocument()

    await user.click(screen.getByRole('menuitemradio', { name: 'Tous les textes' }))
    expect(usePreferences.getState().corpusSelection).toEqual({ mode: 'global', corpora: [] })
    expect(screen.queryByText(/RAG/)).not.toBeInTheDocument()
  })

  it('shows unconfirmed corpora as unavailable and cannot select them', async () => {
    const user = userEvent.setup()
    setCorpora(['GLOBAL_MULTI_CORPUS_RAG'])
    render(<CorpusSelector />)
    await user.click(screen.getByRole('button', { name: /Textes à consulter/ }))
    const penal = screen.getByRole('menuitemcheckbox', { name: /Code pénal/ })
    expect(penal).toHaveAttribute('aria-disabled', 'true')
    expect(penal).toHaveTextContent('Bientôt disponible')
    await user.click(penal)
    expect(usePreferences.getState().corpusSelection.mode).toBe('global')
  })

  it('is hidden in Standard mode, which searches no document', () => {
    usePreferences.setState({ engine: 'pretrained' })
    render(<CorpusSelector />)
    expect(screen.queryByRole('button', { name: /Textes à consulter/ })).not.toBeInTheDocument()
  })
})

describe('multi-corpus answer', () => {
  const message = {
    id: 'a1',
    role: 'assistant',
    content: 'Réponse transversale.',
    createdAt: now,
    engine: 'rag',
    corporaUsed: ['CONSTITUTIONAL_RAG', 'PENAL_RAG'],
    warnings: [{ type: 'contradiction', message: 'Deux articles divergent.' }],
    citations: [
      {
        source_id: 's1',
        corpus_id: 'CONSTITUTIONAL_RAG',
        document_title: 'Constitution haïtienne',
        article_number: '24',
        section: 'Titre III',
        page: 12,
        content_excerpt: 'Passage exact.',
        quote_type: 'direct',
        document_version: '1987 amendée',
        legal_status: 'to_be_verified',
        publication_date: '1987-03-29',
        relevance_score: 0.92,
        source_url: 'https://example.org/constitution.pdf',
      },
      { source_id: 's2', corpus_id: 'PENAL_RAG', document_title: 'Code pénal haïtien', article_number: '1', source_url: 'javascript:alert(1)' },
    ],
  }

  it('shows the corpora used, every source with its corpus, version and status, and warnings', () => {
    renderMessage(message)
    expect(screen.getByText('Textes consultés', { exact: false }).parentElement).toHaveTextContent('Constitution')
    const sources = screen.getByRole('region', { name: 'Sources juridiques' })
    const cards = within(sources).getAllByRole('article')
    expect(cards).toHaveLength(2)
    expect(cards[0]).toHaveTextContent('Constitution haïtienne · Art. 24')
    expect(cards[0]).toHaveTextContent('Titre III · p. 12')
    expect(cards[0]).toHaveTextContent('Version : 1987 amendée')
    expect(cards[0]).toHaveTextContent('Statut à vérifier')
    expect(cards[1]).toHaveTextContent('Code pénal')
    // An unsafe link from the backend is not rendered.
    expect(within(cards[1]).queryByRole('link')).not.toBeInTheDocument()
    expect(within(cards[0]).getByRole('link', { name: /Consulter la source/ })).toHaveAttribute('href', 'https://example.org/constitution.pdf#page=12')
    expect(screen.getByRole('complementary', { name: 'Avertissements' })).toHaveTextContent('Contradiction possible entre les sources : Deux articles divergent.')
    expect(screen.queryByText(/RAG/)).not.toBeInTheDocument()
  })

  it('opens the source details with labeled dates and a technical score', async () => {
    const user = userEvent.setup()
    renderMessage(message)
    await user.click(screen.getAllByRole('button', { name: 'Détails de la source' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Constitution haïtienne · Art. 24' })
    expect(dialog).toHaveTextContent('Citation exacte du document')
    expect(dialog).toHaveTextContent('« Passage exact. »')
    expect(dialog).toHaveTextContent('Date de publication29 mars 1987')
    expect(dialog).not.toHaveTextContent('Date d’entrée en vigueur')
    expect(dialog).toHaveTextContent('pas un degré de certitude juridique')
    expect(within(dialog).getByRole('link', { name: /Ouvrir le document à cette page/ })).toHaveAttribute('href', 'https://example.org/constitution.pdf#page=12')
  })

  it('opens the cited source from its marker in the text, and leaves unknown numbers as text', async () => {
    const user = userEvent.setup()
    renderMessage({ ...message, content: 'Un fait **établi [1]**, puis [1, 2] et [7].' })
    expect(screen.getAllByRole('button', { name: 'Voir la source [1] : Constitution haïtienne · Art. 24' })).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /source \[7\]/ })).not.toBeInTheDocument()
    expect(screen.getByText(/\[7\]/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Voir la source [2] : Code pénal haïtien · Art. 1' }))
    expect(await screen.findByRole('dialog', { name: 'Code pénal haïtien · Art. 1' })).toBeInTheDocument()
  })

  it('keeps markers as plain text when the answer has no source', () => {
    renderMessage({ ...message, content: 'Sans source [1].', citations: [] })
    expect(screen.getByText('Sans source [1].')).toBeVisible()
  })

  it('shortens a long excerpt until it is asked for', async () => {
    const user = userEvent.setup()
    renderMessage({ ...message, citations: [{ ...message.citations[0], content_excerpt: 'Texte de test. '.repeat(60) }] })
    const button = screen.getByRole('button', { name: 'Lire tout l’extrait' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(button)
    expect(screen.getByRole('button', { name: 'Réduire l’extrait' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('says when a Pro answer has no source, and keeps a partial answer visible', () => {
    renderMessage({ id: 'a2', role: 'assistant', content: '', createdAt: now, engine: 'rag', partial: true, citations: [] })
    expect(screen.getByText(/Réponse partielle/)).toBeInTheDocument()
    expect(screen.getByText(/Aucune source n’a été retrouvée/)).toBeInTheDocument()
  })
})

describe('reliability state', () => {
  it('labels an answer whose text is not in force', () => {
    renderMessage({ id: 'r', role: 'assistant', content: 'Réponse', createdAt: now, engine: 'rag', citations: [{ id: 's', document: 'Code pénal', article: '1' }], warnings: [{ type: 'not_in_force', message: 'Texte publié mais non en vigueur.' }] })
    expect(screen.getByText('Texte peut-être non applicable aujourd’hui')).toBeVisible()
  })

  it('presents a refusal as such, not as a partial or unsourced answer', () => {
    renderMessage({ id: 'r', role: 'assistant', content: 'Les sources ne permettent pas de répondre.', createdAt: now, engine: 'rag', citations: [], partial: true, abstained: true })
    expect(screen.getByText('Pas de réponse fiable dans les textes disponibles')).toBeVisible()
    expect(screen.queryByText(/Réponse partielle|Aucune source n’a été retrouvée/)).not.toBeInTheDocument()
  })
})

describe('reliability notices come before the answer', () => {
  const precedes = (first, second) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
  const base = { id: 'p', role: 'assistant', content: 'Texte de la réponse', createdAt: now, engine: 'rag', citations: [{ id: 's', document: 'Code pénal', article: '1' }] }

  it.each([
    ['partial', { partial: true }, /Réponse partielle/],
    ['without source', { citations: [] }, /Aucune source n’a été retrouvée/],
    ['Standard', { engine: 'pretrained', citations: [] }, /Réponse Standard, rédigée sans recherche/],
    ['possibly repealed', { warnings: [{ type: 'outdated', message: 'Voir la loi récente.' }] }, /Voir la loi récente/],
  ])('%s', (_name, changes, notice) => {
    renderMessage({ ...base, ...changes })
    expect(screen.getByText(notice)).toBeVisible()
    expect(precedes(screen.getByText(notice), screen.getByText('Texte de la réponse'))).toBe(true)
  })
})

describe('regenerated answer notices', () => {
  const base = {
    id: 'a', role: 'assistant', content: 'Réponse', createdAt: now, engine: 'rag', citations: [],
    warnings: [{ type: 'demo_unverified', message: 'Corpus non vérifié.' }],
    limitations: ['Vérifiez le texte officiel.'],
  }

  it('shows warnings and limitations on a first answer', () => {
    renderMessage(base)
    expect(screen.getByText('Corpus non vérifié.')).toBeVisible()
    expect(screen.queryByText('Limites de cette réponse (2)')).not.toBeInTheDocument()
  })

  it('folds them on a regenerated answer, but never a specific warning', async () => {
    renderMessage({ ...base, regenerated: true, warnings: [...base.warnings, { type: 'not_in_force', message: 'Texte non en vigueur.' }] })
    expect(screen.getByText('Texte non en vigueur.')).toBeVisible()
    const summary = screen.getByText('Limites de cette réponse (2)')
    expect(screen.getByText('Corpus non vérifié.')).not.toBeVisible()
    expect(screen.getByText('Vérifiez le texte officiel.')).not.toBeVisible()
    await userEvent.click(summary)
    expect(screen.getByText('Vérifiez le texte officiel.')).toBeVisible()
  })
})

describe('Claude post-processing', () => {
  const analysis = {
    legalAnalysis: 'La condition d’âge est appuyée par le passage [1].',
    supporting: [{ sourceNumber: 1, document: 'Constitution 1987', article: 'Article 135', claim: 'Avoir 35 ans', status: 'VERIFIED' }],
    unsupported: [{ claim: 'Aucun article du Code pénal ne traite de la trahison', reason: 'absente des passages', status: 'UNSUPPORTED' }],
    situation: 'PARTIAL',
    finalStatus: 'REQUIRES_REVISION',
    limitationsToDisclose: ['Les passages cités ne sont pas vérifiés juridiquement.'],
    contradictions: [],
    missing: ['Loi constitutionnelle de 2011'],
    confidence: 'low',
    requiresHumanReview: true,
    disclaimer: 'Analyse automatique.',
  }
  const base = { id: 'a', role: 'assistant', content: '**En bref** : il faut 35 ans [1].', createdAt: now, engine: 'rag', citations: [] }

  it('shows the in-depth analysis folded, with supported and unsupported claims one click away', async () => {
    renderMessage({ ...base, analysis })
    const summary = screen.getByText('Analyse approfondie')
    expect(screen.getByText(/1 appuyée\(s\), 1 non soutenue\(s\)/)).toBeVisible()
    expect(screen.getByText('· À réviser')).toBeVisible()
    expect(screen.getByText('Avoir 35 ans')).not.toBeVisible()
    await userEvent.click(summary)
    expect(screen.getByText('Avoir 35 ans')).toBeVisible()
    expect(screen.getByText('Aucun article du Code pénal ne traite de la trahison')).toBeVisible()
    expect(screen.getByText(/Confiance : faible · Relecture par un juriste nécessaire\./)).toBeVisible()
    expect(screen.getByText('Les passages cités ne sont pas vérifiés juridiquement.')).toBeVisible()
    expect(screen.getByText('(non soutenue)')).toBeVisible()
  })

  it('shows the quality review score and its critical errors', async () => {
    renderMessage({ ...base, review: { scores: { relevance: 4 }, average: 3.4, criticalErrors: ['Article inventé'], weaknesses: ['Limites peu claires'] } })
    await userEvent.click(screen.getByText('Analyse approfondie'))
    expect(screen.getByText('· Qualité : 3.4/5')).toBeVisible()
    expect(screen.getByText(/Erreur critique : Article inventé/)).toBeVisible()
    expect(screen.getByText('Limites peu claires')).toBeVisible()
  })

  it('keeps the engine answer one click away when Claude rewrote it', async () => {
    renderMessage({ ...base, originalContent: 'Il faut 35 ans [1].', postprocessing: { provider: 'claude', tasks: ['structure'], models: [] } })
    await userEvent.click(screen.getByText('Réponse d’origine du moteur, avant mise en forme'))
    expect(screen.getByText('Il faut 35 ans [1].')).toBeVisible()
  })

  it('labels the French original of a translated answer', () => {
    renderMessage({ ...base, originalContent: 'Il faut 35 ans [1].', postprocessing: { provider: 'claude', tasks: ['translate'], models: [] } })
    expect(screen.getByText('Texte d’origine en français')).toBeInTheDocument()
  })

  it('shows nothing extra on an answer Claude did not touch', () => {
    renderMessage(base)
    expect(screen.queryByText('Analyse approfondie')).not.toBeInTheDocument()
    expect(screen.queryByText('Réponse d’origine du moteur, avant mise en forme')).not.toBeInTheDocument()
  })
})

describe('answer notices hidden (VITE_SHOW_ANSWER_NOTICES set to false)', () => {
  beforeEach(() => { flags.notices = false })
  afterEach(() => { flags.notices = true })

  it('shows the answer and its sources without badges, warnings, limitations or the original text', () => {
    renderMessage({
      id: 'h', role: 'assistant', content: 'Il faut 35 ans [1].', createdAt: now, engine: 'rag', demo: true, partial: true,
      citations: [{ id: 's1', document: 'Constitution haïtienne', article: '135', verified: false }],
      warnings: [{ type: 'demo_unverified', message: 'Corpus non vérifié.' }],
      limitations: ['Vérifiez le texte officiel.'],
      originalContent: 'Il faut 35 ans.', postprocessing: { provider: 'claude', tasks: ['translate'], models: [] },
    })
    expect(screen.getByText(/Il faut 35 ans/)).toHaveTextContent('Il faut 35 ans [1].')
    expect(screen.getByRole('region', { name: 'Sources juridiques' })).toHaveTextContent('Constitution haïtienne')
    for (const text of ['Corpus non vérifié.', 'Vérifiez le texte officiel.', 'Non vérifiée', 'Réponse de démonstration', 'Texte d’origine en français']) {
      expect(screen.queryByText(text)).not.toBeInTheDocument()
    }
    expect(screen.queryByText(/Réponse partielle/)).not.toBeInTheDocument()
  })

  it('shows no reliability state either', () => {
    renderMessage({ id: 'r', role: 'assistant', content: 'Réponse', createdAt: now, engine: 'rag', citations: [] })
    expect(screen.queryByText('Sans source documentaire')).not.toBeInTheDocument()
  })

  it('does not add the no-source notice either', () => {
    renderMessage({ id: 'n', role: 'assistant', content: 'Réponse', createdAt: now, engine: 'rag', citations: [] })
    expect(screen.queryByText(/Aucune source n’a été retrouvée/)).not.toBeInTheDocument()
  })
})

describe('clarification request from the engine', () => {
  it('shows the question back without the no-source or partial notices', () => {
    renderMessage({ id: 'q', role: 'assistant', content: 'De quel texte parlez-vous ?', createdAt: now, engine: 'rag', citations: [], partial: true, clarification: true, limitations: ['Article sans loi'] })
    expect(screen.getByText('De quel texte parlez-vous ?')).toBeVisible()
    expect(screen.queryByText(/Aucune source n’a été retrouvée/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Réponse partielle/)).not.toBeInTheDocument()
  })
})
