import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Composer from './Composer.jsx'

// Jury demo: document analysis is switched off (VITE_DOCUMENT_ANALYSIS=false).
vi.mock('../../services/runtimeOptions.js', async (importOriginal) => ({
  ...(await importOriginal()),
  DOCUMENT_ANALYSIS: false,
}))

describe('Composer without document analysis', () => {
  it('hides the attach button and ignores pasted files', () => {
    const onAttachmentsChange = vi.fn()
    render(
      <Composer draft="" onDraftChange={() => {}} attachments={[]} onAttachmentsChange={onAttachmentsChange} pending={false} onSubmit={() => {}} onStop={() => {}} />,
    )
    expect(screen.queryByRole('button', { name: 'Ajouter des fichiers' })).toBeNull()
    const file = new File(['texte'], 'contrat.pdf', { type: 'application/pdf' })
    fireEvent.paste(screen.getByRole('textbox', { name: 'Votre question juridique' }), { clipboardData: { files: [file] } })
    expect(onAttachmentsChange).not.toHaveBeenCalled()
  })
})
