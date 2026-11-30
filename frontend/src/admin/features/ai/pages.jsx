import { ArrowLeft, FlaskConical, Play, Plus, Rocket, RotateCcw, Square } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useT } from '../../../lib/i18n.js'
import { useResourceItem, useResourceList } from '../../core/hooks.js'
import ActionButton from '../../ui/ActionButton.jsx'
import DataTable from '../../ui/DataTable.jsx'
import ListPage from '../../ui/ListPage.jsx'
import { formatDate } from '../../ui/format.js'
import { DetailList, PageHeader, Panel, QueryBoundary, StatusBadge } from '../../ui/primitives.jsx'
import { FormDialogButton } from '../../ui/SchemaForm.jsx'
import { statusOptions } from '../../ui/status.js'
import { useDatasetOptions } from '../knowledge/hooks.js'
import { deploymentsApi, evaluationsApi, experimentsApi, modelsApi, modelVersionsApi, trainingJobsApi } from './api.js'
import { useModelOptions } from './hooks.js'
import { deploymentSchema, evaluationSchema, registerModelSchema, trainingJobSchema } from './schemas.js'

const VERSION_COLUMNS = [
  { key: 'version', label: 'Version' },
  { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
  { key: 'score', label: 'Score' },
  { key: 'createdAt', label: 'Créée le', render: (row) => formatDate(row.createdAt) },
]

export function Models() {
  return (
    <ListPage
      title="Modèles IA"
      description="Registre des modèles et de leur version active."
      resource={modelsApi}
      rowTo={(row) => `/admin/ai/models/${row.id}`}
      actions={
        <FormDialogButton
          label="Enregistrer un modèle"
          icon={Plus}
          permission="models:write"
          schema={registerModelSchema}
          defaultValues={{ name: '', task: '', baseModel: '' }}
          fields={[
            { name: 'name', label: 'Nom' },
            { name: 'task', label: 'Tâche', type: 'select', options: [['generation', 'Génération'], ['rag', 'Génération avec recherche'], ['embeddings', 'Embeddings']] },
            { name: 'baseModel', label: 'Modèle de base', hint: 'Identifiant Hugging Face ou MLflow.' },
          ]}
          run={(values) => modelsApi.create(values)}
          invalidate={modelsApi}
          success="Modèle enregistré."
        />
      }
      columns={[
        { key: 'name', label: 'Nom' },
        { key: 'task', label: 'Tâche' },
        { key: 'activeVersion', label: 'Version active' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
      ]}
    />
  )
}

export function ModelDetails() {
  const t = useT()
  const { id } = useParams()
  const query = useResourceItem(modelsApi, id)
  const versions = useResourceList(modelVersionsApi, { modelId: id, pageSize: 50 })

  return (
    <QueryBoundary query={query}>
      {(model) => (
        <>
          <Link to="/admin/ai/models" className="mb-3 inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
            <ArrowLeft size={15} aria-hidden="true" /> {t('Modèles IA')}
          </Link>
          <PageHeader title={model.name} description={model.task} />
          <div className="space-y-4">
            <Panel title="Informations">
              <DetailList
                items={[
                  { label: 'Modèle de base', value: model.baseModel },
                  { label: 'Version active', value: model.activeVersion },
                  { label: 'Statut', value: <StatusBadge status={model.status} /> },
                ]}
              />
            </Panel>
            <section aria-label={t('Versions')}>
              <h2 className="mb-2 text-sm font-semibold text-fg">{t('Versions')}</h2>
              <QueryBoundary query={versions}>
                {(data) => <DataTable caption="Versions" columns={VERSION_COLUMNS} rows={data.items} />}
              </QueryBoundary>
            </section>
          </div>
        </>
      )}
    </QueryBoundary>
  )
}

export function ModelVersions() {
  const models = useModelOptions()
  return (
    <ListPage
      title="Versions de modèles"
      description="Toutes les versions enregistrées."
      resource={modelVersionsApi}
      filters={[{ key: 'modelId', label: 'Modèle', options: models }]}
      columns={[{ key: 'modelId', label: 'Modèle' }, ...VERSION_COLUMNS]}
    />
  )
}

export function Training() {
  const models = useModelOptions()
  const datasets = useDatasetOptions()
  return (
    <ListPage
      title="Entraînement"
      description="Tâches d’entraînement et état renvoyé par les workers."
      resource={trainingJobsApi}
      filters={[{ key: 'status', label: 'Statut', options: statusOptions('queued', 'running', 'completed', 'failed') }]}
      actions={
        <FormDialogButton
          label="Configurer un entraînement"
          icon={Play}
          permission="training:run"
          schema={trainingJobSchema}
          defaultValues={{ name: '', modelId: '', datasetId: '', epochs: 3, learningRate: 0.00002 }}
          fields={[
            { name: 'name', label: 'Nom' },
            { name: 'modelId', label: 'Modèle', type: 'select', options: models },
            { name: 'datasetId', label: 'Jeu de données', type: 'select', options: datasets },
            { name: 'epochs', label: 'Époques', type: 'number' },
            { name: 'learningRate', label: 'Taux d’apprentissage', type: 'number', step: 'any' },
          ]}
          run={(values) => trainingJobsApi.create(values)}
          invalidate={trainingJobsApi}
          success="Tâche envoyée au serveur."
        />
      }
      columns={[
        { key: 'name', label: 'Tâche' },
        { key: 'model', label: 'Modèle' },
        { key: 'dataset', label: 'Jeu de données' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'progress', label: 'Progression', render: (row) => <Progress value={row.progress} /> },
      ]}
      rowActions={(row) =>
        row.status === 'running' && (
          <ActionButton
            permission="training:run"
            label="Arrêter"
            icon={Square}
            danger
            confirm={{ title: 'Arrêter cet entraînement ?', description: 'La tâche sera interrompue.' }}
            run={() => trainingJobsApi.action(row.id, 'cancel')}
            invalidate={trainingJobsApi}
          />
        )
      }
    />
  )
}

function Progress({ value }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs tabular-nums text-fg-muted">{value} %</span>
    </div>
  )
}

export function Experiments() {
  const t = useT()
  const [selected, setSelected] = useState([])
  const query = useResourceList(experimentsApi, { pageSize: 50 })

  function toggle(id) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-3)))
  }

  return (
    <>
      <PageHeader title="Expériences" description="Sélectionnez jusqu’à trois expériences pour les comparer." />
      <QueryBoundary query={query}>
        {(data) => {
          const compared = data.items.filter(({ id }) => selected.includes(id))
          return (
            <div className="space-y-4">
              <DataTable
                caption="Expériences"
                rows={data.items}
                columns={[
                  {
                    key: 'name',
                    label: 'Expérience',
                    render: (row) => (
                      <label className="flex items-center gap-2">
                        <input type="checkbox" checked={selected.includes(row.id)} onChange={() => toggle(row.id)} className="size-4 accent-(--jp-primary)" />
                        {row.name}
                      </label>
                    ),
                  },
                  { key: 'model', label: 'Modèle' },
                  { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
                ]}
              />
              {compared.length > 1 && (
                <Panel title="Comparaison">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">{t('Comparaison')}</caption>
                      <thead>
                        <tr className="text-xs text-fg-muted">
                          <th scope="col" className="py-2 pr-4 font-medium">{t('Mesure')}</th>
                          {compared.map((item) => <th key={item.id} scope="col" className="py-2 pr-4 font-medium">{item.name}</th>)}
                        </tr>
                      </thead>
                      <tbody className="text-fg">
                        {[['citationPrecision', 'Précision des citations'], ['faithfulness', 'Fidélité aux sources'], ['latencyMs', 'Latence (ms)']].map(([key, label]) => (
                          <tr key={key} className="border-t border-line">
                            <th scope="row" className="py-2 pr-4 font-normal text-fg-muted">{t(label)}</th>
                            {compared.map((item) => <td key={item.id} className="py-2 pr-4 tabular-nums">{item[key]}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              )}
            </div>
          )
        }}
      </QueryBoundary>
    </>
  )
}

export function Deployment() {
  const models = useModelOptions()
  return (
    <ListPage
      title="Déploiement"
      description="Versions en service et restauration d’une version précédente."
      resource={deploymentsApi}
      filters={[{ key: 'environment', label: 'Environnement', options: [['production', 'Production'], ['staging', 'Préproduction']] }]}
      actions={
        <FormDialogButton
          label="Déployer une version"
          icon={Rocket}
          permission="deployment:run"
          schema={deploymentSchema}
          defaultValues={{ modelId: '', version: '', environment: '' }}
          fields={[
            { name: 'modelId', label: 'Modèle', type: 'select', options: models },
            { name: 'version', label: 'Version' },
            { name: 'environment', label: 'Environnement', type: 'select', options: [['staging', 'Préproduction'], ['production', 'Production']] },
          ]}
          run={(values) => deploymentsApi.create(values)}
          invalidate={deploymentsApi}
          success="Déploiement envoyé au serveur."
        />
      }
      columns={[
        { key: 'model', label: 'Modèle' },
        { key: 'version', label: 'Version' },
        { key: 'environment', label: 'Environnement' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
        { key: 'deployedAt', label: 'Déployé le', render: (row) => formatDate(row.deployedAt) },
      ]}
      rowActions={(row) =>
        row.status === 'deployed' && (
          <ActionButton
            permission="deployment:run"
            label="Restaurer"
            icon={RotateCcw}
            danger
            confirm={{ title: 'Restaurer la version précédente ?', description: 'Le service de réponses reviendra à la version antérieure de ce modèle.' }}
            run={() => deploymentsApi.action(row.id, 'rollback')}
            invalidate={deploymentsApi}
          />
        )
      }
    />
  )
}

export function Evaluation() {
  const models = useModelOptions()
  const datasets = useDatasetOptions()
  return (
    <ListPage
      title="Évaluation IA"
      description="Benchmarks : rappel des sources, précision des citations et abstention."
      resource={evaluationsApi}
      actions={
        <FormDialogButton
          label="Lancer un benchmark"
          icon={FlaskConical}
          permission="evaluation:run"
          schema={evaluationSchema}
          defaultValues={{ name: '', modelId: '', datasetId: '' }}
          fields={[
            { name: 'name', label: 'Nom' },
            { name: 'modelId', label: 'Modèle', type: 'select', options: models },
            { name: 'datasetId', label: 'Jeu d’évaluation', type: 'select', options: datasets },
          ]}
          run={(values) => evaluationsApi.create(values)}
          invalidate={evaluationsApi}
          success="Benchmark envoyé au serveur."
        />
      }
      columns={[
        { key: 'name', label: 'Benchmark' },
        { key: 'model', label: 'Modèle' },
        { key: 'sourceRecall', label: 'Rappel des sources' },
        { key: 'citationPrecision', label: 'Précision des citations' },
        { key: 'abstention', label: 'Abstention correcte' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
      ]}
    />
  )
}
