import { useEffect, useState } from 'react'
import { ArrowLeft, Download, ExternalLink, Maximize, RefreshCw } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { legalDocuments, LEGAL_STATUS_LABELS, VERIFICATION_STATUS_LABELS } from '../data/legalDocuments.js'

const fileSize = (bytes) => bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} Mo` : `${Math.ceil(bytes / 1_000)} Ko`

export default function LegalDocumentPage() {
  const { documentId } = useParams()
  const documentInfo = legalDocuments.find(({ id }) => id === documentId)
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

  if (!documentInfo) return <div className="mx-auto max-w-4xl px-4 py-12 text-white"><h1 className="text-2xl font-bold">Document introuvable</h1><p className="mt-3 text-slate-300">Ce document n’est pas présent dans le catalogue autorisé.</p><Link className="mt-6 inline-flex text-[#12C7B0] hover:underline" to="/ressources">Retour à Ressources</Link></div>

  const enterFullscreen = () => document.getElementById('legal-pdf-frame')?.requestFullscreen?.()
  return (
    <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 text-white sm:px-6 lg:px-8">
      <Link to="/ressources" className="inline-flex items-center gap-2 rounded-lg py-2 text-sm font-semibold text-[#12C7B0] hover:underline"><ArrowLeft size={17} aria-hidden="true" /> Retour à la bibliothèque</Link>
      <header className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#122541] p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-[#12C7B0]">Document PDF · Haïti · {documentInfo.pageCount} pages · {fileSize(documentInfo.fileSize)}</p><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{documentInfo.title}</h1><p className="mt-3 max-w-4xl text-sm leading-6 text-slate-300">{documentInfo.note}</p><p className="mt-2 text-xs text-slate-400">Version : {documentInfo.version} · Vérification de la copie : {VERIFICATION_STATUS_LABELS[documentInfo.verificationStatus]} · Statut juridique du texte : {LEGAL_STATUS_LABELS[documentInfo.legalStatus]}</p></div>
        <div className="flex shrink-0 flex-wrap gap-2"><button type="button" onClick={enterFullscreen} disabled={loadState !== 'ready' || !fullscreenSupported} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm font-semibold hover:border-[#12C7B0] disabled:opacity-50"><Maximize size={16} aria-hidden="true" /> Plein écran</button><a href={documentInfo.fileUrl} download={documentInfo.fileName} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#12C7B0] px-3 text-sm font-semibold text-[#0B1930] hover:bg-[#22d7c2]"><Download size={16} aria-hidden="true" /> Télécharger</a><a href={documentInfo.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/15 px-3 text-sm font-semibold hover:border-[#12C7B0]"><ExternalLink size={16} aria-hidden="true" /> Nouvel onglet</a></div>
      </header>
      <section aria-label="Visionneuse PDF" className="overflow-hidden rounded-2xl border border-white/15 bg-[#202a39]">
        {loadState === 'checking' && <p role="status" className="p-8 text-center text-sm text-slate-300">Vérification et chargement du fichier PDF…</p>}
        {loadState === 'error' && <div role="alert" className="space-y-3 p-8 text-center"><p className="font-semibold">Le PDF est momentanément inaccessible.</p><button type="button" onClick={() => { setResourceState({ documentId, status: 'checking' }); setRetry((value) => value + 1) }} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15"><RefreshCw size={15} aria-hidden="true" /> Réessayer</button></div>}
        {loadState === 'ready' && <iframe id="legal-pdf-frame" src={`${documentInfo.fileUrl}#toolbar=1&navpanes=0&view=FitH`} title={`Visionneuse PDF : ${documentInfo.title}`} className="h-[72vh] min-h-[560px] w-full bg-white sm:h-[78vh]" />}
      </section>
      <p className="text-xs leading-5 text-slate-400">La pagination et le zoom utilisent le lecteur PDF du navigateur. Si votre navigateur mobile n’affiche pas le document intégré, ouvrez-le dans un nouvel onglet ou téléchargez-le.</p>
    </div>
  )
}
