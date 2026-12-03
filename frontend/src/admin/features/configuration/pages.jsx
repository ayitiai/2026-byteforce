import { useT } from '../../../lib/i18n.js'
import { useResourceItem, useResourceList } from '../../core/hooks.js'
import { modelsApi } from '../ai/api.js'
import ListPage from '../../ui/ListPage.jsx'
import { PageHeader, Panel, QueryBoundary, StatusBadge } from '../../ui/primitives.jsx'
import SchemaForm from '../../ui/SchemaForm.jsx'
import { integrationsApi, settingsApi } from './api.js'
import { aiSchema, generalSchema, notificationsSchema, privacySchema, retentionSchema } from './schemas.js'

function SettingsPage({ section, title, description, schema, fields, notice }) {
  const query = useResourceItem(settingsApi, section)
  return (
    <div className="max-w-xl">
      <PageHeader title={title} description={description} />
      {notice}
      <QueryBoundary query={query}>
        {(values) => (
          <Panel>
            <SchemaForm
              permission="settings:write"
              schema={schema}
              fields={fields}
              defaultValues={values}
              submitLabel="Enregistrer"
              run={(next) => settingsApi.update(section, next)}
              invalidate={settingsApi}
              success="Paramètres enregistrés."
            />
          </Panel>
        )}
      </QueryBoundary>
    </div>
  )
}

export const GeneralSettings = () => (
  <SettingsPage
    section="general"
    title="Paramètres généraux"
    schema={generalSchema}
    fields={[
      { name: 'platformName', label: 'Nom de la plateforme' },
      { name: 'supportEmail', label: 'Courriel d’assistance', type: 'email' },
      { name: 'maintenanceMode', label: 'Mode maintenance', type: 'switch' },
    ]}
  />
)

// Live settings of the answer engine (kept in memory by the AI Engine: they
// return to the server defaults when it restarts). Only installed LLMs can be chosen.
export function AiConfiguration() {
  const t = useT()
  const models = useResourceList(modelsApi, { pageSize: 50 })
  const llms = (models.data?.items ?? []).filter((model) => model.task === 'rag').map((model) => [model.name, model.name])
  return (
    <SettingsPage
      section="ai"
      title="Configuration IA"
      description="Réglages appliqués immédiatement par le moteur de réponses. Mesurez l’effet d’un changement avec un benchmark (Évaluation IA)."
      notice={
        <p className="mb-4 rounded-xl bg-surface-2 p-3 text-sm text-fg-muted">
          {t('L’abstention sans source est toujours active et ne peut pas être désactivée. Ces réglages reviennent aux valeurs du serveur à son redémarrage.')}
        </p>
      }
      schema={aiSchema}
      fields={[
        { name: 'llmModel', label: 'Modèle de langage (LLM)', type: 'select', options: llms },
        { name: 'temperature', label: 'Température', type: 'number', step: '0.1' },
        { name: 'topK', label: 'Passages fournis au modèle', type: 'number' },
        { name: 'firstPassageChars', label: 'Longueur max. du meilleur passage (caractères)', type: 'number' },
        { name: 'passageChars', label: 'Longueur max. des autres passages (caractères)', type: 'number' },
        { name: 'citationGrounding', label: 'Vérifier les citations (retirer les sources que la réponse n’utilise pas)', type: 'switch' },
      ]}
    />
  )
}

export const Notifications = () => (
  <SettingsPage
    section="notifications"
    title="Notifications"
    schema={notificationsSchema}
    fields={[
      { name: 'failedJobs', label: 'Tâches en échec', type: 'switch' },
      { name: 'pendingReviews', label: 'Validations en attente', type: 'switch' },
      { name: 'securityEvents', label: 'Événements de sécurité', type: 'switch' },
    ]}
  />
)

export const Privacy = () => (
  <SettingsPage
    section="privacy"
    title="Confidentialité"
    schema={privacySchema}
    fields={[
      { name: 'anonymizeLogs', label: 'Anonymiser les journaux', type: 'switch' },
      { name: 'storeConversations', label: 'Conserver les conversations côté serveur', type: 'switch' },
      { name: 'allowTrainingOnConversations', label: 'Autoriser l’entraînement sur les conversations', type: 'switch' },
    ]}
  />
)

export const DataRetention = () => (
  <SettingsPage
    section="retention"
    title="Conservation des données"
    description="Durées en jours, appliquées par le serveur."
    schema={retentionSchema}
    fields={[
      { name: 'conversationsDays', label: 'Conversations', type: 'number' },
      { name: 'auditLogsDays', label: 'Journaux d’audit', type: 'number' },
      { name: 'uploadsDays', label: 'Fichiers importés', type: 'number' },
    ]}
  />
)

export function ApiIntegrations() {
  const t = useT()
  return (
    <ListPage
      title="Intégrations API"
      description="État des connexions."
      notice={<p className="mb-4 text-sm text-fg-muted">{t('Les clés restent côté serveur : elles ne sont jamais saisies ni affichées ici.')}</p>}
      resource={integrationsApi}
      columns={[
        { key: 'name', label: 'Service' },
        { key: 'status', label: 'Statut', render: (row) => <StatusBadge status={row.status} /> },
      ]}
    />
  )
}
