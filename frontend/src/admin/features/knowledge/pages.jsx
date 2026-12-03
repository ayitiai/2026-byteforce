import { ArrowLeft, Database, FileUp, Info, Play, RefreshCw, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useT } from '../../../lib/i18n.js'
import { useResourceItem } from '../../core/hooks.js'
import ActionButton from '../../ui/ActionButton.jsx'
import ListPage from '../../ui/ListPage.jsx'
import { formatDate, formatNumber } from '../../ui/format.js'
import { DetailList, PageHeader, Panel, QueryBoundary, StatusBadge } from '../../ui/primitives.jsx'
import SchemaForm, { FormDialogButton } from '../../ui/SchemaForm.jsx'
import { statusOptions } from '../../ui/status.js'
import { corporaApi, datasetsApi, documentsApi, legalReviewsApi, legalSourcesApi, ragRunsApi, retrievalApi, uploadDocument, vectorIndexesApi } from './api.js'
import { useDatasetOptions } from './hooks.js'
import { ACCEPTED_DOCUMENTS, datasetSchema, documentSchema, ingestionSchema, retrievalSchema, reviewSchema } from './schemas.js'

const LANGUAGES = [['fr', 'Français'], ['ht', 'Kreyòl ayisyen']]
const RETRIEVAL_CORPORA = [
  ['GLOBAL_MULTI_CORPUS_RAG', 'Tous les textes'],
  ['CONSTITUTIONAL_RAG', 'Constitution'],
  ['PENAL_RAG', 'Code pénal'],
]
const LEGAL_TYPES = [
  ['constitution', 'Constitution'],
  ['code', 'Code'],
  ['law', 'Loi'],
  ['decree', 'D\u00e9cret'],
  ['regulation', 'R\u00e8glement'],
  ['treaty', 'Trait\u00e9'],
]
const typeLabel = (type) => LEGAL_TYPES.find(([id]) => id === type)?.[1] ?? type
const languageLabel = (code) => LANGUAGES.find(([id]) => id === code)?.[1] ?? code

function documentColumns(t) {
  return [
    { key: 'title', label: 'Document' },
    { key: 'type', label: 'Type', render: (row) => t(typeLabel(row.type)) },
    { key: 'language', label: 'Langue', render: (row) => t(languageLabel(row.language)) },
    { key: 'version', label: 'Version' },
    { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'updatedAt', label: 'Mis à jour', render: (row) => formatDate(row.updatedAt) },
  ]
}

/**
 * Corpora as reported by the API. No action is offered: synchronizing,
 * reindexing or deleting a corpus waits for confirmed endpoints and permissions.
 */
export function Corpora() {
  const t = useT()
  return (
    <ListPage
      title="Corpus"
      description="Corpus interrogés par l’assistant, leur disponibilité et leur dernière synchronisation."
      resource={corporaApi}
      filters={[{ key: 'status', label: 'Disponibilité', options: statusOptions('available', 'indexing', 'maintenance', 'unavailable', 'planned') }]}
      notice={
        <p className="mb-3 flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed text-fg-muted">
          <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t('Consultation seule : la synchronisation, la réindexation et la suppression d’un corpus seront activées lorsque les endpoints et leurs autorisations seront confirmés côté serveur.')}
        </p>
      }
      columns={[
        { key: 'label', label: 'Corpus' },
        { key: 'id', label: 'Identifiant', render: (row) => <code className="text-xs">{row.id}</code> },
        { key: 'description', label: 'Description' },
        { key: 'documentType', label: 'Type documentaire', render: (row) => (row.documentType ? t(typeLabel(row.documentType)) : '—') },
        { key: 'documents', label: 'Documents', render: (row) => (row.documents == null ? '—' : formatNumber(row.documents)) },
        { key: 'indexStatus', label: 'Indexation', render: (row) => (row.indexStatus ? <StatusBadge status={row.indexStatus} /> : '—') },
        { key: 'status', label: 'Disponibilité', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'lastSyncedAt', label: 'Dernière synchronisation', render: (row) => (row.lastSyncedAt ? formatDate(row.lastSyncedAt) : '—') },
      ]}
    />
  )
}

export function Datasets() {
  const t = useT()
  return (
    <ListPage
      title="Jeux de données"
      description="Corpus utilisés par les deux index et jeux d’évaluation."
      resource={datasetsApi}
      rowTo={(row) => `/admin/knowledge/datasets/${row.id}`}
      actions={
        <FormDialogButton
          label="Créer un jeu de données"
          icon={Database}
          permission="datasets:write"
          schema={datasetSchema}
          defaultValues={{ name: '', language: '' }}
          fields={[
            { name: 'name', label: 'Nom' },
            { name: 'language', label: 'Langue', type: 'select', options: LANGUAGES },
          ]}
          run={(values) => datasetsApi.create(values)}
          invalidate={datasetsApi}
          success="Jeu de données créé."
        />
      }
      columns={[
        { key: 'name', label: 'Nom' },
        { key: 'language', label: 'Langue', render: (row) => t(languageLabel(row.language)) },
        { key: 'documents', label: 'Documents' },
        { key: 'version', label: 'Version' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
      ]}
    />
  )
}

export function DatasetDetails() {
  const t = useT()
  const { id } = useParams()
  const query = useResourceItem(datasetsApi, id)

  return (
    <QueryBoundary query={query}>
      {(dataset) => (
        <>
          <Link to="/admin/knowledge/datasets" className="mb-3 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
            <ArrowLeft size={15} aria-hidden="true" /> {t('Jeux de données')}
          </Link>
          <PageHeader title={dataset.name} />
          <Panel title="Informations" className="mb-4">
            <DetailList
              items={[
                { label: 'Langue', value: t(languageLabel(dataset.language)) },
                { label: 'Version', value: dataset.version },
                { label: 'Statut', value: <StatusBadge status={dataset.status} /> },
                { label: 'Mis à jour', value: formatDate(dataset.updatedAt) },
              ]}
            />
          </Panel>
          <ListPage embedded title="Documents" resource={documentsApi} baseParams={{ datasetId: id }} columns={documentColumns(t)} />
        </>
      )}
    </QueryBoundary>
  )
}

export function Documents() {
  const t = useT()
  const datasets = useDatasetOptions()
  return (
    <ListPage
      title="Documents"
      description="Textes ingérés, avec leur version et leur état d’indexation."
      resource={documentsApi}
      filters={[
        { key: 'language', label: 'Langue', options: LANGUAGES },
        { key: 'status', label: 'Statut', options: statusOptions('pending', 'indexed', 'failed') },
      ]}
      actions={
        <FormDialogButton
          label="Ajouter un document"
          icon={FileUp}
          permission="datasets:write"
          schema={documentSchema}
          defaultValues={{ title: '', type: '', datasetId: '', version: '' }}
          fields={[
            { name: 'title', label: 'Titre' },
            { name: 'type', label: 'Type', type: 'select', options: LEGAL_TYPES },
            { name: 'datasetId', label: 'Jeu de données', type: 'select', options: datasets },
            { name: 'version', label: 'Version' },
            { name: 'file', label: 'Fichier', type: 'file', accept: ACCEPTED_DOCUMENTS, hint: 'PDF, DOCX ou TXT, 50 Mo maximum. Le serveur vérifie le fichier avant ingestion.' },
          ]}
          run={uploadDocument}
          invalidate={documentsApi}
          success="Document envoyé au serveur."
        />
      }
      columns={documentColumns(t)}
    />
  )
}

function RetrievalTest() {
  const t = useT()
  const [passages, setPassages] = useState(null)
  return (
    <Panel title="Test de recherche" description="Passages que le moteur de réponses retrouverait pour une question (routage et équilibrage entre corpus compris), sans génération.">
      <SchemaForm
        permission="rag:run"
        schema={retrievalSchema}
        defaultValues={{ query: '', corpus: 'GLOBAL_MULTI_CORPUS_RAG', topK: 4 }}
        fields={[
          { name: 'query', label: 'Question' },
          { name: 'corpus', label: 'Corpus', type: 'select', options: RETRIEVAL_CORPORA },
          { name: 'topK', label: 'Nombre de passages', type: 'number' },
        ]}
        submitLabel="Tester"
        run={(values) => retrievalApi.action(null, 'test', values)}
        onDone={(result) => setPassages(result?.passages ?? [])}
      />
      {passages && (
        <ol className="mt-4 space-y-2 text-sm">
          {passages.map((passage) => (
            <li key={passage.id} className="rounded-xl bg-surface-2 p-3">
              <p className="font-medium text-fg">{passage.document} · {passage.article}{passage.pages ? ` · ${t('pages PDF')} ${passage.pages.join('–')}` : ''}</p>
              <p className="mt-1 text-fg-muted">{passage.excerpt}</p>
              <p className="mt-1 text-xs tabular-nums text-fg-subtle">{t('Score')} {passage.score}</p>
            </li>
          ))}
          {!passages.length && <li className="text-fg-muted">{t('Aucun passage retrouvé.')}</li>}
        </ol>
      )}
    </Panel>
  )
}

export function RagPipeline() {
  const datasets = useDatasetOptions()
  return (
    <div className="space-y-6">
      <div>
        <ListPage
          title="Pipeline RAG"
          description="Extraction, découpage, embeddings et indexation, avec l’état renvoyé par les workers."
          resource={ragRunsApi}
          filters={[{ key: 'status', label: 'Statut', options: statusOptions('running', 'completed', 'failed') }]}
          actions={
            <FormDialogButton
              label="Lancer une ingestion"
              icon={Play}
              permission="rag:run"
              schema={ingestionSchema}
              defaultValues={{ datasetId: '' }}
              fields={[{ name: 'datasetId', label: 'Jeu de données', type: 'select', options: datasets }]}
              run={(values) => ragRunsApi.create(values)}
              invalidate={ragRunsApi}
              success="Ingestion envoyée au serveur."
            />
          }
          columns={[
            { key: 'stage', label: 'Étape' },
            { key: 'dataset', label: 'Jeu de données' },
            { key: 'processed', label: 'Traités', render: (row) => `${row.processed} / ${row.total}` },
            { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
            { key: 'startedAt', label: 'Démarré le', render: (row) => formatDate(row.startedAt) },
          ]}
        />
      </div>
      <RetrievalTest />
    </div>
  )
}

export function VectorIndexes() {
  const t = useT()
  return (
    <ListPage
      title="Index vectoriels"
      description="Un index par langue, stocké dans pgvector."
      resource={vectorIndexesApi}
      columns={[
        { key: 'name', label: 'Index' },
        { key: 'language', label: 'Langue', render: (row) => t(languageLabel(row.language)) },
        { key: 'vectors', label: 'Vecteurs', render: (row) => formatNumber(row.vectors) },
        { key: 'dimensions', label: 'Dimensions' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
      ]}
      rowActions={(row) => (
        <ActionButton
          permission="rag:run"
          label="Réindexer"
          icon={RefreshCw}
          confirm={{ title: 'Réindexer cet index ?', description: 'Les embeddings seront recalculés. L’opération peut être longue.' }}
          run={() => vectorIndexesApi.action(row.id, 'reindex')}
          invalidate={vectorIndexesApi}
        />
      )}
    />
  )
}

/** Keeps source verification apart from anything the AI writes about a text. */
function VerificationNotice() {
  const t = useT()
  return (
    <p className="mb-4 flex gap-2 rounded-2xl border border-line bg-surface p-3 text-sm leading-relaxed text-fg-muted">
      <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
      <span>{t('La vérification porte sur l’authenticité et la version du texte source. Elle ne valide jamais une interprétation générée par l’IA.')}</span>
    </p>
  )
}

export function LegalSources() {
  const t = useT()
  return (
    <ListPage
      title="Sources juridiques"
      description="Textes de référence et leurs versions."
      notice={<VerificationNotice />}
      resource={legalSourcesApi}
      filters={[
        { key: 'type', label: 'Type', options: LEGAL_TYPES },
        { key: 'verification', label: 'Vérification', options: statusOptions('verified', 'unverified') },
      ]}
      columns={[
        { key: 'title', label: 'Source' },
        { key: 'type', label: 'Type', render: (row) => t(typeLabel(row.type)) },
        { key: 'version', label: 'Version' },
        { key: 'verification', label: 'Vérification', render: (row) => <StatusBadge status={row.verification} /> },
        { key: 'verifiedBy', label: 'Vérifiée par' },
      ]}
    />
  )
}

function ReviewButton({ review }) {
  return (
    <FormDialogButton
      label="Examiner"
      icon={ShieldCheck}
      variant="secondary"
      title={`${review.document} · ${review.reference}`}
      description={review.change}
      permission="legal:validate"
      schema={reviewSchema}
      defaultValues={{ decision: '', note: '' }}
      fields={[
        {
          name: 'decision',
          label: 'Décision',
          type: 'select',
          options: [['approved', 'Approuver'], ['changes_requested', 'Demander une mise à jour'], ['rejected', 'Rejeter']],
        },
        { name: 'note', label: 'Motif', type: 'textarea', hint: 'Obligatoire en cas de rejet ou de demande de mise à jour.' },
      ]}
      run={(values) => legalReviewsApi.action(review.id, 'decision', values)}
      invalidate={legalReviewsApi}
      success="Décision enregistrée."
    />
  )
}

export function LegalValidation() {
  return (
    <ListPage
      title="Validation juridique"
      description="Revue humaine des documents avant leur intégration au corpus."
      notice={<VerificationNotice />}
      resource={legalReviewsApi}
      filters={[{ key: 'status', label: 'Statut', options: statusOptions('pending', 'changes_requested', 'approved', 'rejected') }]}
      columns={[
        { key: 'document', label: 'Document' },
        { key: 'reference', label: 'Référence' },
        { key: 'change', label: 'Changement' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'submittedAt', label: 'Soumis le', render: (row) => formatDate(row.submittedAt) },
      ]}
      rowActions={(row) => ['pending', 'changes_requested'].includes(row.status) && <ReviewButton review={row} />}
    />
  )
}
