import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stripSourceMarkers } from '../../lib/streaming.js'
import StreamingAnswer from './StreamingAnswer.jsx'

// Answer notices are hidden by default (VITE_SHOW_ANSWER_NOTICES); these tests
// cover both states.
const flags = vi.hoisted(() => ({ notices: true }))
vi.mock('../../services/config.js', async (importOriginal) => ({
  ...(await importOriginal()),
  get SHOW_ANSWER_NOTICES() { return flags.notices },
}))

describe('StreamingAnswer (provisional, unverified text)', () => {
  afterEach(() => { flags.notices = true })

  it('drops the unverified mention when notices are hidden', () => {
    flags.notices = false
    render(<StreamingAnswer stream={{ stage: 'generating', text: 'Texte' }} />)
    expect(screen.getByText('Réponse en cours')).toBeInTheDocument()
    expect(screen.queryByText(/citations non vérifiées/)).not.toBeInTheDocument()
  })

  it('labels the text as provisional with unverified citations and hides source markers', () => {
    render(<StreamingAnswer stream={{ stage: 'generating', text: 'Le Président choisit [S1] le Premier ministre [S2, S3' }} />)
    expect(screen.getByText('Réponse en cours de génération — texte provisoire, citations non vérifiées')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Réponse en cours de génération…')
    const text = screen.getByTestId('streaming-answer').textContent
    expect(text).toContain('Le Président choisit le Premier ministre')
    expect(text).not.toMatch(/\[S\d/)
    // No source list, link or verified badge before the final answer.
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('shows the processing stage before any text arrives', () => {
    render(<StreamingAnswer stream={{ stage: 'validating_citations', text: '' }} />)
    expect(screen.getByRole('status')).toHaveTextContent('Vérification des citations…')
  })

  it('strips complete and partially written markers only', () => {
    expect(stripSourceMarkers('Texte [S1, S2] suite [S3')).toBe('Texte suite ')
    expect(stripSourceMarkers('Article [135] reste')).toBe('Article [135] reste')
  })
})
