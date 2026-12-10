import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AnalysisProvider } from './context/AnalysisContext.jsx'
import { loadWebFonts } from './lib/fonts.js'
import { setupPwa } from './lib/pwa.js'

loadWebFonts()
setupPwa()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AnalysisProvider>
        <App />
      </AnalysisProvider>
    </BrowserRouter>
  </StrictMode>,
)
