import { Suspense } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { lazyRoute } from './lazyRoute.js'

const Page = () => <h1>Page</h1>

describe('lazyRoute', () => {
  it('renders a preloaded page at once, without the Suspense fallback', async () => {
    const factory = vi.fn(() => Promise.resolve({ default: Page }))
    const Component = lazyRoute(factory)
    await Component.preload()
    render(<Suspense fallback={<p>Chargement</p>}><Component /></Suspense>)
    expect(screen.getByRole('heading', { name: 'Page' })).toBeInTheDocument()
    expect(screen.queryByText('Chargement')).toBeNull()
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('still loads on first render when nothing preloaded it', async () => {
    const Component = lazyRoute(() => Promise.resolve({ default: Page }))
    render(<Suspense fallback={<p>Chargement</p>}><Component /></Suspense>)
    expect(await screen.findByRole('heading', { name: 'Page' })).toBeInTheDocument()
  })

  it('tries again after a failed load', async () => {
    const factory = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ default: Page })
    const Component = lazyRoute(factory)
    await expect(Component.preload()).rejects.toThrow('offline')
    await Component.preload()
    expect(factory).toHaveBeenCalledTimes(2)
  })
})
