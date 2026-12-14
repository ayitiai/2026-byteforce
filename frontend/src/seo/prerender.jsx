import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Layout from '../components/layout/Layout.jsx'
import AboutPage from '../pages/AboutPage.jsx'
import HomePage from '../pages/HomePage.jsx'
import LegalArticlePage from '../pages/LegalArticlePage.jsx'
import LegalDocumentPage from '../pages/LegalDocumentPage.jsx'
import LegalNoticePage from '../pages/LegalNoticePage.jsx'
import MethodologyPage from '../pages/MethodologyPage.jsx'
import NotFoundPage from '../pages/NotFoundPage.jsx'
import RessourcesPage from '../pages/RessourcesPage.jsx'
import SupportPage from '../pages/SupportPage.jsx'

export function render(path) {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/ressources" element={<RessourcesPage />} />
          <Route path="/ressources/document/:documentId" element={<LegalDocumentPage />} />
          <Route path="/ressources/textes/:textSlug/articles/:articleNumber" element={<LegalArticlePage />} />
          <Route path="/a-propos" element={<AboutPage />} />
          <Route path="/methodologie" element={<MethodologyPage />} />
          <Route path="/avertissement-juridique" element={<LegalNoticePage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}
