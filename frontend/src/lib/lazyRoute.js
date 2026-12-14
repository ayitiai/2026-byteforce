import { lazy } from 'react'

/**
 * React.lazy with a `preload()` that can run before React starts. Once the
 * chunk has loaded, the component resolves synchronously, so its first render
 * does not suspend: a page written into the HTML at build time
 * (scripts/prerender.mjs) is replaced by the same page, not by a loader.
 */
export function lazyRoute(factory) {
  let module = null
  let pending = null
  const load = () => {
    // A thenable that calls back at once: React.lazy reads it as already resolved.
    if (module) return { then: (resolve) => resolve(module) }
    pending ??= factory().then(
      (value) => {
        module = value
        return value
      },
      (error) => {
        pending = null
        throw error
      },
    )
    return pending
  }
  const Component = lazy(load)
  Component.preload = () => Promise.resolve(load())
  return Component
}
