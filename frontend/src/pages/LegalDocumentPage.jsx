import { useEffect, useState } from 'react'
import { ArrowLeft, Download, ExternalLink, Maximize, RefreshCw } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import { useT } from '../lib/i18n.js'
import { legalDocuments, LEGAL_STATUS_LABELS, VERIFICATION_STATUS_LABELS } from '../data/legalDocuments.js'
import { documentPath } from '../seo/meta.js'

const fileSize = (bytes) => bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} Mo` : `${Math.ceil(bytes / 1_000)} Ko`

export default function LegalDocumentPage() {
  const t = useT()
  // The address carries the document's slug; links made with its id still open it.
  const { documentId } = useParams()
  const documentInfo = legalDocuments.find(({ slug, fileUrl }) => fileUrl && slug === documentId)
  const formerAddress = documentInfo ? null : legalDocuments.find(({ id, fileUrl }) => fileUrl && id === documentId)
  useDocumentTitle(documentInfo?.title ?? t('Document introuvable'))
  const [resourceState, setResourceState] = useState({ documentId: null, status: 'checking' })
  const [retry, setRetry] = useState(0)
  const loadState = resourceState.documentId === documentId ? resourceState.status : 'checking'
  const fullscreenSupported = typeof document !== 'undefined'
    && typeof document.documentElement.requestFullscreen === 'function'
  useEffect(() => {
    if (!documentInfo) return undefined
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12_000)
    fetch(documentInfo.fileUrl, { method: 'HEAD', signal: controller.signal })
      .then((response) => {
        const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        if (!response.ok || mime !== documentInfo.mimeType) throw new Error('PDF unavailable')
        setResourceState({ documentId, status: 'ready' })
      })
      .catch(() => setResourceState({ documentId, status: 'error' }))
      .finally(() => clearTimeout(timeout))
    return () => { clearTimeout(timeout); controller.abort() }
  }, [documentId, documentInfo, retry])

  if (formerAddress) return <Navigate to={documentPath(formerAddress)} replace />
  if (!documentInfo) return <div className="mx-auto max-w-4xl px-4 py-12 text-fg"><h1 className="text-2xl font-bold">{t('Document introuvable')}</h1><p className="mt-3 text-fg-muted">{t('Ce document n’est pas présent dans le catalogue.')}</p><Link className="mt-6 inline-flex text-link hover:underline" to="/ressources">{t('Retour aux textes')}</Link></div>

  const enterFullscreen = () => document.getElementById('legal-pdf-frame')?.requestFullscreen?.()
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 text-fg sm:px-6 lg:px-8">
      <Link to="/ressources" className="tap gap-2 rounded-lg text-sm font-semibold text-link hover:underline"><ArrowLeft size={17} aria-hidden="true" /> {t('Retour aux textes')}</Link>
      <header className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0"><p className="text-sm font-semibold uppercase tracking-wide text-link">{t('Document PDF · Haïti · {count} pages', { count: documentInfo.pageCount })} · {fileSize(documentInfo.fileSize)}</p><h1 lang="fr" className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{documentInfo.title}</h1><p lang="fr" className="mt-3 max-w-4xl text-sm leading-6 text-fg-muted">{documentInfo.note}</p><p className="mt-2 text-sm text-fg-muted">{t('Version')} : <span lang="fr">{documentInfo.version}</span> · {t('Vérification de la copie')} : {t(VERIFICATION_STATUS_LABELS[documentInfo.verificationStatus])} · {t('Statut juridique du texte')} : {t(LEGAL_STATUS_LABELS[documentInfo.legalStatus])}</p></div>
        <div className="flex flex-wrap gap-2 lg:shrink-0"><button type="button" onClick={enterFullscreen} disabled={loadState !== 'ready' || !fullscreenSupported} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold hover:border-primary disabled:opacity-50"><Maximize size={16} aria-hidden="true" /> {t('Plein écran')}</button><a href={documentInfo.fileUrl} download={documentInfo.fileName} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-primary-hover"><Download size={16} aria-hidden="true" /> {t('Télécharger')}</a><a href={documentInfo.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold hover:border-primary"><ExternalLink size={16} aria-hidden="true" /> {t('Nouvel onglet')}</a></div>
      </header>
      <section aria-label={t('Visionneuse PDF')} className="overflow-hidden rounded-2xl border border-line bg-surface-2">
        {loadState === 'checking' && <p role="status" className="p-8 text-center text-sm text-fg-muted">{t('Vérification et chargement du fichier PDF…')}</p>}
        {loadState === 'error' && <div role="alert" className="space-y-3 p-8 text-center"><p className="font-semibold">{t('Le PDF est momentanément inaccessible.')}</p><button type="button" onClick={() => { setResourceState({ documentId, status: 'checking' }); setRetry((value) => value + 1) }} className="inline-flex items-center gap-2 rounded-lg bg-surface-2 px-4 py-2 text-sm font-semibold hover:bg-hover"><RefreshCw size={15} aria-hidden="true" /> {t('Réessayer')}</button></div>}
        {loadState === 'ready' && <iframe id="legal-pdf-frame" src={`${documentInfo.fileUrl}#toolbar=1&navpanes=0&view=FitH`} title={`${t('Visionneuse PDF')} : ${documentInfo.title}`} className="h-[72vh] min-h-[560px] w-full bg-surface sm:h-[78vh]" />}
      </section>
      <p className="text-sm leading-5 text-fg-muted">{t('La pagination et le zoom utilisent le lecteur PDF du navigateur. Si votre navigateur mobile n’affiche pas le document intégré, ouvrez-le dans un nouvel onglet ou téléchargez-le.')}</p>
    </div>
  )
}
