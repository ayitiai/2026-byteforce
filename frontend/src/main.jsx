import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AnalysisProvider } from './context/AnalysisContext.jsx'
import { loadWebFonts } from './lib/fonts.js'
import { preloadPublicPage } from './lib/publicPages.js'
import { setupPwa } from './lib/pwa.js'

loadWebFonts()
setupPwa()

const rootElement = document.getElementById('root')

function start() {
  createRoot(rootElement).render(
    <StrictMode>
      <BrowserRouter>
        <AnalysisProvider>
          <App />
        </AnalysisProvider>
      </BrowserRouter>
    </StrictMode>,
  )
}

// A page written into the HTML at build time (scripts/prerender.mjs) stays on
// screen until its code has loaded, then React replaces it with the same page.
// If the chunk fails, React starts anyway and the route shows its own error.
if (rootElement.hasAttribute('data-prerendered')) preloadPublicPage(window.location.pathname).catch(() => {}).finally(start)
else start()
