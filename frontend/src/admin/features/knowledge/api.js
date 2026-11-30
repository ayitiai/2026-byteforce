import { createResource } from '../../core/resources.js'

// Corpora searched by the answer engines (GET /api/v1/admin/corpora); read-only for now.
export const corporaApi = createResource('corpora')
export const datasetsApi = createResource('datasets')
export const documentsApi = createResource('documents')
export const ragRunsApi = createResource('rag-runs')
export const retrievalApi = createResource('retrieval')
export const vectorIndexesApi = createResource('vector-indexes')
export const legalSourcesApi = createResource('legal-sources')
export const legalReviewsApi = createResource('legal-reviews')

/** Uploads go through the API, which scans and stores them: never straight to storage. */
export function uploadDocument({ file, ...fields }) {
  const body = new FormData()
  Object.entries(fields).forEach(([key, value]) => body.append(key, value))
  body.append('file', file)
  return documentsApi.create(body)
}
