import { Suspense, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import LogoMark from '../layout/LogoMark.jsx'
import PageLoader from '../ui/PageLoader.jsx'
import AppHeader from './AppHeader.jsx'

/**
 * Public pages (texts, about, support…) inside the installed app: the app's own
 * header and navigation instead of the website's header and footer.
 */
export default function AppPage() {
  const { pathname, hash } = useLocation()
  const scrollRef = useRef(null)

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else scrollRef.current?.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <AppHeader
        // Each page has its own h1.
        leading={
          <span className="flex min-w-0 items-center gap-2 px-1 font-heading font-bold tracking-tight text-fg">
            <LogoMark className="size-7" /> JuriPredict
          </span>
        }
      />
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          <Suspense fallback={<PageLoader className="text-fg-muted" />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </>
  )
}
