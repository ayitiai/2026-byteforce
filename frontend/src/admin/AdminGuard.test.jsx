import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { enrollTotp, getMfaStatus, isAuthConfigured, verifyTotp } from '../services/auth.js'
import AdminGuard from './AdminGuard.jsx'
import { requiresMfa, useAdminAccess } from './core/access.js'

vi.mock('../services/auth.js', () => ({
  enrollTotp: vi.fn(),
  getMfaStatus: vi.fn(),
  isAuthConfigured: vi.fn(),
  verifyTotp: vi.fn(),
}))
vi.mock('./core/access.js', () => ({ requiresMfa: vi.fn(), useAdminAccess: vi.fn() }))

const SECRET = 'Contenu protégé'

function renderGuard(access) {
  vi.mocked(useAdminAccess).mockReturnValue({ demo: false, ready: true, user: { id: '1' }, role: 'admin', ...access })
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <Routes>
        <Route path="/admin" element={<AdminGuard>{SECRET}</AdminGuard>} />
        <Route path="/connexion" element="Page de connexion" />
      </Routes>
    </MemoryRouter>,
  )
}

describe('AdminGuard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isAuthConfigured).mockReturnValue(true)
    vi.mocked(requiresMfa).mockReturnValue(false)
  })

  it('stays closed when authentication is not configured', () => {
    vi.mocked(isAuthConfigured).mockReturnValue(false)
    renderGuard({ user: null, role: null })
    expect(screen.getByRole('heading', { name: 'Control Center indisponible' })).toBeInTheDocument()
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument()
  })

  it('shows nothing while the session is loading', () => {
    renderGuard({ ready: false })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument()
  })

  it('sends visitors to the sign-in page', () => {
    renderGuard({ user: null, role: null })
    expect(screen.getByText('Page de connexion')).toBeInTheDocument()
  })

  it('refuses accounts without an administration role', () => {
    renderGuard({ role: null })
    expect(screen.getByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument()
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument()
  })

  it('opens for a role when the second factor is not required', () => {
    renderGuard({})
    expect(screen.getByText(SECRET)).toBeInTheDocument()
  })

  it('opens when the session already has its second factor', async () => {
    vi.mocked(requiresMfa).mockReturnValue(true)
    vi.mocked(getMfaStatus).mockResolvedValue({ verified: true, enrolled: true })
    renderGuard({})
    expect(await screen.findByText(SECRET)).toBeInTheDocument()
  })

  it('enrolls a first factor and stays closed until a code is verified', async () => {
    vi.mocked(requiresMfa).mockReturnValue(true)
    vi.mocked(getMfaStatus).mockResolvedValue({ verified: false, enrolled: false })
    vi.mocked(enrollTotp).mockResolvedValue({ factorId: 'f1', qrCode: 'data:image/svg+xml,x' })
    vi.mocked(verifyTotp).mockRejectedValueOnce(new Error('Code invalide.')).mockResolvedValueOnce()
    renderGuard({})

    const input = await screen.findByLabelText('Code à six chiffres')
    expect(screen.getByRole('img')).toBeInTheDocument()
    await userEvent.type(input, '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Vérifier' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Code invalide.')
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Vérifier' }))
    expect(await screen.findByText(SECRET)).toBeInTheDocument()
    expect(verifyTotp).toHaveBeenLastCalledWith({ factorId: 'f1', code: '123456' })
  })

  it('stays closed when the second factor cannot be checked', async () => {
    vi.mocked(requiresMfa).mockReturnValue(true)
    vi.mocked(getMfaStatus).mockRejectedValue(new Error('Service indisponible.'))
    renderGuard({})
    expect(await screen.findByRole('heading', { name: 'Double authentification indisponible' })).toBeInTheDocument()
    expect(screen.queryByText(SECRET)).not.toBeInTheDocument()
  })
})
