import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from '../../stores/toast.store.js'
import { useResourceAction } from './hooks.js'

vi.mock('../../stores/toast.store.js', () => ({ toast: vi.fn() }))

const wrapper = ({ children }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>

async function runAction(run) {
  const onSuccess = vi.fn()
  const { result } = renderHook(() => useResourceAction(run, { success: 'Déploiement envoyé.', onSuccess }), { wrapper })
  act(() => result.current.mutate())
  await waitFor(() => expect(result.current.isSuccess || result.current.isError).toBe(true))
  return onSuccess
}

describe('useResourceAction', () => {
  beforeEach(() => vi.mocked(toast).mockClear())

  it('does not announce success for a failed backend action', async () => {
    const onSuccess = await runAction(() => Promise.reject(new Error('Endpoint unavailable.')))

    expect(onSuccess).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'danger', description: 'Endpoint unavailable.' }))
  })

  it('reports an API failure as an error', async () => {
    const onSuccess = await runAction(() => Promise.reject(new Error('Serveur indisponible.')))

    expect(onSuccess).not.toHaveBeenCalled()
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'danger', description: 'Serveur indisponible.' }))
  })

  it('confirms only once the API has accepted the request', async () => {
    const onSuccess = await runAction(() => Promise.resolve({ status: 'queued' }))

    expect(onSuccess).toHaveBeenCalledWith({ status: 'queued' })
    expect(toast).toHaveBeenCalledWith({ tone: 'success', title: 'Déploiement envoyé.' })
  })

  it('invalidates the affected collection after a successful backend mutation', async () => {
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const localWrapper = ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
    const { result } = renderHook(
      () => useResourceAction(() => Promise.resolve({ id: 'u-1' }), { invalidate: { path: 'users' } }),
      { wrapper: localWrapper },
    )

    act(() => result.current.mutate())
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['users'] })
  })
})
