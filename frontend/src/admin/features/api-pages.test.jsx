import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Users, UserDetails } from './administration/pages.jsx'
import { Activity, Analytics, Overview } from './dashboard/pages.jsx'
import { AuditLogs } from './security/pages.jsx'
import { Corpora, LegalSources } from './knowledge/pages.jsx'

vi.mock('../../services/auth.js', () => ({ getAccessToken: vi.fn().mockResolvedValue('test-user-token') }))
vi.mock('../../services/config.js', async (original) => ({
  ...(await original()),
  API_BASE_URL: 'http://admin-api.test',
}))

const json = (body, status = 200) => new Response(JSON.stringify(body), { status })
const page = (items, total = items.length, currentPage = 1) => ({
  items,
  total,
  page: currentPage,
  pageSize: 10,
})

function renderRoute(element, path = '/admin', routePath = '*') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePath} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('admin pages use the live Nest API', () => {
  it('loads the users collection, searches on the server, and paginates on the server', async () => {
    const fetchMock = vi.fn(async () => json(page([
      { id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.test', role: 'admin', status: 'active', createdAt: '2026-01-01T00:00:00Z', lastActive: null },
    ], 21)))
    vi.stubGlobal('fetch', fetchMock)
    renderRoute(<Users />)

    expect(await screen.findAllByText('Ada Lovelace')).not.toHaveLength(0)
    expect(screen.getAllByRole('combobox')[0]).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Statut' })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Statut' }), { target: { value: 'suspended' } })
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('status=suspended'))).toBe(true))
    const search = screen.getByRole('searchbox', { name: 'Rechercher' })
    fireEvent.change(search, { target: { value: 'ada' } })
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('search=ada'))).toBe(true))
    fireEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('page=2'))).toBe(true))
    expect(fetchMock.mock.calls.every(([, options]) => options.headers.Authorization === 'Bearer test-user-token')).toBe(true)
  })

  it('loads the real user detail route', async () => {
    const fetchMock = vi.fn(async () => json({
      id: 'u-1', name: 'Ada Lovelace', email: 'ada@example.test', role: 'admin', status: 'suspended',
      createdAt: '2026-01-01T00:00:00Z', lastActive: null,
    }))
    vi.stubGlobal('fetch', fetchMock)
    renderRoute(<UserDetails />, '/admin/users/u-1', '/admin/users/:id')

    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Suspendu')).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][0]).toBe('http://admin-api.test/api/v1/admin/users/u-1')
  })

  it('loads corpus and legal-source collections from their implemented endpoints', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.includes('/corpora?')) return json(page([
        { id: 'global', label: 'Corpus vérifié', description: 'Textes indexés', status: 'available', documents: 2, indexStatus: 'indexed' },
      ]))
      return json(page([
        { id: 'source-1', title: 'Constitution', type: 'constitution', version: '1987', verification: 'verified', verifiedBy: 'admin' },
      ]))
    })
    vi.stubGlobal('fetch', fetchMock)

    const corpora = renderRoute(<Corpora />)
    expect(await screen.findAllByText('Corpus vérifié')).not.toHaveLength(0)
    corpora.unmount()

    renderRoute(<LegalSources />)
    expect(await screen.findAllByText('Constitution')).not.toHaveLength(0)
    expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/v1/admin/corpora?'))).toBe(true)
    expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/v1/admin/legal-sources?'))).toBe(true)
  })

  it('loads dashboard metrics while loading real corpus data', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.includes('/metrics/overview')) return json({ activeUsers: 4, questions: 18, citationRate: 75, pendingReviews: 2, questionsPerDay: [] })
      return json(page([
        { id: 'global', label: 'Corpus réel', description: '', status: 'available', documents: 1, indexStatus: 'indexed' },
      ]))
    })
    vi.stubGlobal('fetch', fetchMock)
    renderRoute(<Overview />)

    expect(await screen.findByText('Analyses avec source')).toBeInTheDocument()
    expect(screen.getByText('75 %')).toBeInTheDocument()
    expect(await screen.findAllByText('Corpus réel')).not.toHaveLength(0)
    expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/v1/admin/metrics/overview'))).toBe(true)
  })

  it('loads analytics, activity, and audit rows with backend response fields', async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.includes('/metrics/analytics')) return json({ latencyPerDay: [], questionsByLanguage: [], questionsByDocument: [] })
      if (url.includes('/activity')) return json(page([{ id: 'a1', actor: 'Admin', action: 'user.updated', createdAt: '2026-01-01T00:00:00Z' }]))
      return json(page([{ id: 'l1', actor: 'Admin', action: 'user.updated', resourceType: 'user', resourceId: 'u-1', createdAt: '2026-01-01T00:00:00Z' }]))
    })
    vi.stubGlobal('fetch', fetchMock)

    const analytics = renderRoute(<Analytics />)
    expect(await screen.findByText('Questions par langue')).toBeInTheDocument()
    analytics.unmount()
    const activity = renderRoute(<Activity />)
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/v1/admin/activity?'))).toBe(true))
    activity.unmount()
    renderRoute(<AuditLogs />)
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/v1/admin/audit-logs?'))).toBe(true))
    expect(fetchMock.mock.calls.some(([url]) => url.includes('/api/v1/admin/audit-logs?'))).toBe(true)
  })

  it.each([401, 403])('shows the API error for HTTP %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ statusCode: status, message: status === 401 ? 'Unauthorized' : 'Forbidden' }, status)))
    renderRoute(<Users />)
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
