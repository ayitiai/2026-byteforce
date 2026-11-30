// Demo data for the Control Center, loaded only when VITE_USE_MOCKS is not 'false'.
// Everything here is fictional: people, metrics, jobs and documents. Writes never
// reach this file (see core/resources.js): an operation is never simulated.

const day = (offset) => new Date(Date.UTC(2026, 10, 1) - offset * 864e5).toISOString()
const times = (count, build) => Array.from({ length: count }, (_, index) => build(index))
const pick = (list, index) => list[index % list.length]

const ROLE_CYCLE = ['admin', 'ai_engineer', 'data_manager', 'legal_expert']
const DATA = {
  users: times(24, (i) => ({
    id: `u-${i + 1}`,
    name: `Utilisateur démo ${i + 1}`,
    email: `demo${i + 1}@exemple.org`,
    role: i < 8 ? pick(ROLE_CYCLE, i) : 'user',
    status: pick(['active', 'active', 'active', 'invited', 'suspended'], i),
    lastActive: day(i),
    createdAt: day(60 + i),
  })),
  subscriptions: times(12, (i) => ({
    id: `s-${i + 1}`,
    account: `Compte démo ${i + 1}`,
    plan: pick(['Standard', 'Pro'], i),
    status: pick(['active', 'active', 'suspended'], i),
    renewsAt: day(-30 - i),
  })),
  models: [
    { id: 'm-rag-fr', name: 'Modèle de réponse (français) — démo', task: 'Génération avec recherche', baseModel: 'À renseigner', activeVersion: '0.3.0', status: 'deployed' },
    { id: 'm-rag-ht', name: 'Modèle de réponse (kreyòl) — démo', task: 'Génération avec recherche', baseModel: 'À renseigner', activeVersion: '0.2.1', status: 'deployed' },
    { id: 'm-pre', name: 'Modèle pré-entraîné — démo', task: 'Génération', baseModel: 'À renseigner', activeVersion: '0.1.0', status: 'draft' },
    { id: 'm-emb', name: 'Modèle d’embeddings — démo', task: 'Embeddings', baseModel: 'À renseigner', activeVersion: '1.0.0', status: 'deployed' },
  ],
  'model-versions': ['m-rag-fr', 'm-rag-ht', 'm-pre', 'm-emb'].flatMap((modelId, m) =>
    times(3, (i) => ({
      id: `${modelId}-v${i}`,
      modelId,
      version: `0.${i + 1}.${m}`,
      status: i === 2 ? 'deployed' : 'archived',
      score: (0.6 + i * 0.05).toFixed(2),
      createdAt: day(40 - i * 12),
    })),
  ),
  'training-jobs': times(7, (i) => ({
    id: `t-${i + 1}`,
    name: `Entraînement démo ${i + 1}`,
    model: pick(['Modèle de réponse (français)', 'Modèle de réponse (kreyòl)', 'Modèle pré-entraîné'], i),
    dataset: pick(['Corpus FR démo', 'Corpus HT démo'], i),
    status: pick(['running', 'queued', 'completed', 'failed', 'completed'], i),
    progress: pick([42, 0, 100, 63, 100], i),
    startedAt: day(i),
  })),
  experiments: times(6, (i) => ({
    id: `e-${i + 1}`,
    name: `Expérience démo ${i + 1}`,
    model: pick(['Réponse FR', 'Réponse HT'], i),
    citationPrecision: (0.7 + (i % 3) * 0.05).toFixed(2),
    faithfulness: (0.72 + (i % 4) * 0.04).toFixed(2),
    latencyMs: 900 + i * 110,
    status: pick(['completed', 'completed', 'running'], i),
  })),
  deployments: times(5, (i) => ({
    id: `d-${i + 1}`,
    model: pick(['Réponse FR', 'Réponse HT', 'Embeddings'], i),
    version: `0.${3 - (i % 3)}.0`,
    environment: pick(['production', 'staging'], i),
    status: pick(['deployed', 'deployed', 'rolled_back', 'failed'], i),
    deployedAt: day(i * 4),
    deployedBy: `Utilisateur démo ${i + 1}`,
  })),
  evaluations: times(6, (i) => ({
    id: `ev-${i + 1}`,
    name: `Benchmark démo ${i + 1}`,
    model: pick(['Réponse FR', 'Réponse HT'], i),
    sourceRecall: (0.65 + (i % 3) * 0.06).toFixed(2),
    citationPrecision: (0.7 + (i % 4) * 0.05).toFixed(2),
    abstention: (0.8 + (i % 2) * 0.05).toFixed(2),
    status: pick(['completed', 'completed', 'running'], i),
    runAt: day(i * 3),
  })),
  corpora: [
    { id: 'GLOBAL_MULTI_CORPUS_RAG', label: 'Recherche globale (démo)', description: 'Recherche transversale sur tous les corpus autorisés', documentType: '', documents: null, indexStatus: null, status: 'available', lastSyncedAt: day(1) },
    { id: 'CONSTITUTIONAL_RAG', label: 'Constitution (démo)', description: 'Corpus constitutionnel haïtien', documentType: 'constitution', documents: 2, indexStatus: 'indexed', status: 'available', lastSyncedAt: day(2) },
    { id: 'PENAL_RAG', label: 'Code pénal (démo)', description: 'Corpus pénal haïtien', documentType: 'code', documents: 2, indexStatus: 'pending', status: 'indexing', lastSyncedAt: day(5) },
  ],
  datasets: [
    { id: 'ds-fr', name: 'Corpus FR démo', language: 'fr', documents: 4, version: '1.2', status: 'active', updatedAt: day(3) },
    { id: 'ds-ht', name: 'Corpus HT démo', language: 'ht', documents: 4, version: '0.9', status: 'pending', updatedAt: day(6) },
    { id: 'ds-eval', name: 'Questions d’évaluation démo', language: 'fr', documents: 1, version: '0.4', status: 'draft', updatedAt: day(11) },
  ],
  documents: ['Constitution', 'Code pénal', 'Code civil', 'Code fiscal'].flatMap((title, i) =>
    ['fr', 'ht'].map((language) => ({
      id: `doc-${i}-${language}`,
      title: `${title} (démo)`,
      type: i === 0 ? 'constitution' : 'code',
      datasetId: language === 'fr' ? 'ds-fr' : 'ds-ht',
      language,
      version: '1.0',
      status: pick(['indexed', 'pending', 'indexed', 'failed'], i),
      updatedAt: day(i + 2),
    })),
  ),
  'rag-runs': times(6, (i) => ({
    id: `r-${i + 1}`,
    stage: pick(['Extraction', 'Découpage', 'Embeddings', 'Indexation'], i),
    dataset: pick(['Corpus FR démo', 'Corpus HT démo'], i),
    status: pick(['completed', 'running', 'completed', 'failed'], i),
    processed: 120 + i * 40,
    total: 400,
    startedAt: day(i),
  })),
  'vector-indexes': [
    { id: 'ix-fr', name: 'Index FR démo', language: 'fr', vectors: 12840, dimensions: 768, status: 'active', updatedAt: day(3) },
    { id: 'ix-ht', name: 'Index HT démo', language: 'ht', vectors: 9310, dimensions: 768, status: 'degraded', updatedAt: day(6) },
  ],
  'legal-sources': [
    ['Constitution (démo)', 'constitution', 'verified'],
    ['Code pénal (démo)', 'code', 'verified'],
    ['Code civil (démo)', 'code', 'unverified'],
    ['Code fiscal (démo)', 'code', 'unverified'],
    ['Code d’instruction criminelle (démo)', 'procedure', 'unverified'],
    ['Décision de justice exemple (démo)', 'decision', 'unverified'],
    ['Jurisprudence exemple (démo)', 'jurisprudence', 'unverified'],
  ].map(([title, type, verification], i) => ({
    id: `ls-${i + 1}`,
    title,
    type,
    version: `Version ${i + 1} (démo)`,
    verification,
    verifiedBy: verification === 'verified' ? 'Expert démo' : null,
    updatedAt: day(i * 5),
  })),
  'legal-reviews': times(9, (i) => ({
    id: `lr-${i + 1}`,
    document: pick(['Constitution (démo)', 'Code pénal (démo)', 'Code civil (démo)', 'Code fiscal (démo)'], i),
    reference: 'Art. XXX',
    change: pick(['Nouveau document', 'Mise à jour de version', 'Correction d’extraction'], i),
    status: pick(['pending', 'pending', 'changes_requested', 'approved', 'rejected'], i),
    submittedBy: `Utilisateur démo ${i + 1}`,
    submittedAt: day(i),
  })),
  conversations: times(16, (i) => ({
    id: `c-${i + 1}`,
    topic: pick(['Droit pénal', 'Droit civil', 'Droit constitutionnel', 'Fiscalité'], i),
    language: pick(['fr', 'ht'], i),
    plan: pick(['Pro', 'Pro', 'Standard'], i),
    messages: 2 + (i % 7),
    citations: i % 3 === 2 ? 0 : 1 + (i % 4),
    createdAt: day(i),
  })),
  feedback: times(14, (i) => ({
    id: `f-${i + 1}`,
    rating: pick(['positive', 'positive', 'negative'], i),
    comment: pick(['Réponse claire (démo)', 'Source utile (démo)', 'Référence à vérifier (démo)'], i),
    plan: pick(['Pro', 'Standard'], i),
    createdAt: day(i),
  })),
  services: [
    ['API FastAPI', 'healthy', 120], ['PostgreSQL / pgvector', 'healthy', 18], ['Redis', 'healthy', 3],
    ['Workers Celery', 'degraded', 410], ['Supabase Auth', 'healthy', 95], ['MLflow', 'down', null],
  ].map(([name, status, latencyMs], i) => ({ id: `svc-${i + 1}`, name, status, latencyMs })),
  'api-endpoints': [
    ['POST', '/api/v1/answers', 18420, 1.2, 2100],
    ['POST', '/api/v1/search', 6120, 0.4, 310],
    ['GET', '/api/v1/articles/{id}', 9840, 0.1, 80],
    ['POST', '/api/v1/explain', 2310, 0.9, 1300],
    ['POST', '/api/v1/voice/session', 410, 2.4, 520],
  ].map(([method, path, requests, errorRate, p95Ms], i) => ({ id: `api-${i + 1}`, method, path, requests, errorRate, p95Ms })),
  'security-events': times(10, (i) => ({
    id: `se-${i + 1}`,
    event: pick(['Échec de connexion répété', 'Nouveau rôle attribué', 'Accès refusé à une ressource', 'Facteur MFA ajouté'], i),
    severity: pick(['warning', 'info', 'warning', 'info'], i),
    actor: `Utilisateur démo ${i + 1}`,
    createdAt: day(i),
  })),
  sessions: times(9, (i) => ({
    id: `ss-${i + 1}`,
    user: `Utilisateur démo ${i + 1}`,
    device: pick(['Chrome · Windows', 'Safari · iOS', 'Firefox · Linux'], i),
    // 192.0.2.0/24 is reserved for documentation.
    ip: `192.0.2.${10 + i}`,
    status: pick(['active', 'active', 'revoked'], i),
    lastSeen: day(i),
  })),
  'audit-logs': times(30, (i) => ({
    id: `a-${i + 1}`,
    actor: `Utilisateur démo ${(i % 6) + 1}`,
    action: pick(['Connexion', 'Rôle modifié', 'Document approuvé', 'Modèle déployé', 'Paramètre modifié'], i),
    target: pick(['Compte', 'Utilisateur démo 3', 'Code pénal (démo)', 'Réponse FR 0.3.0', 'Rétention'], i),
    createdAt: day(i / 2),
  })),
  'access-policies': [
    ['Lecture du corpus', 'documents', 'Tous les rôles'],
    ['Validation juridique', 'legal-reviews', 'Administrateur, Expert juridique'],
    ['Déploiement de modèles', 'deployments', 'Administrateur, Ingénieur IA'],
    ['Export des journaux', 'audit-logs', 'Administrateur'],
  ].map(([name, resource, roles], i) => ({ id: `p-${i + 1}`, name, resource, roles, status: 'active' })),
  integrations: [
    ['supabase', 'Supabase', 'not_configured'],
    ['mlflow', 'MLflow', 'not_configured'],
    ['huggingface', 'Hugging Face', 'not_configured'],
    ['voice', 'Agent vocal', 'not_configured'],
  ].map(([id, name, status]) => ({ id, name, status })),
  activity: times(12, (i) => ({
    id: `ac-${i + 1}`,
    actor: `Utilisateur démo ${(i % 5) + 1}`,
    action: pick(['a approuvé un document', 'a lancé une indexation', 'a invité un utilisateur', 'a enregistré une version'], i),
    createdAt: day(i / 3),
  })),
}

const SINGLES = {
  metrics: {
    overview: {
      activeUsers: 1284,
      questions: 18420,
      citationRate: 87,
      pendingReviews: 4,
      questionsPerDay: times(14, (i) => ({ day: `${18 + i} oct.`, value: 420 + ((i * 53) % 190) })),
    },
    analytics: {
      latencyPerDay: times(14, (i) => ({ day: `${18 + i} oct.`, value: 1500 + ((i * 97) % 600) })),
      questionsByLanguage: [{ label: 'Français', value: 13120 }, { label: 'Kreyòl ayisyen', value: 5300 }],
      questionsByDocument: [
        { label: 'Constitution', value: 6240 }, { label: 'Code pénal', value: 5610 },
        { label: 'Code civil', value: 4120 }, { label: 'Code fiscal', value: 2450 },
      ],
    },
  },
  settings: {
    general: { platformName: 'JuriPredict AI', supportEmail: 'support@exemple.org', maintenanceMode: false },
    ai: { defaultLanguage: 'fr', temperature: 0.2, topK: 5, abstainWithoutSources: true },
    notifications: { failedJobs: true, pendingReviews: true, securityEvents: true },
    privacy: { anonymizeLogs: true, storeConversations: false, allowTrainingOnConversations: false },
    retention: { conversationsDays: 90, auditLogsDays: 365, uploadsDays: 30 },
  },
}

/** Same contract as the API: search, exact-match filters and pagination. */
export function mockList(path, { search = '', page = 1, pageSize = 10, ...filters } = {}) {
  const needle = search.trim().toLocaleLowerCase()
  const items = (DATA[path] ?? []).filter(
    (item) =>
      Object.entries(filters).every(([key, value]) => !value || String(item[key]) === String(value)) &&
      (!needle || Object.values(item).some((value) => String(value).toLocaleLowerCase().includes(needle))),
  )
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  }
}

export function mockGet(path, id) {
  const item = SINGLES[path]?.[id] ?? DATA[path]?.find((entry) => entry.id === id)
  if (!item) throw new Error('Élément introuvable dans les données de démonstration.')
  return item
}
