import { useResourceList } from '../../core/hooks.js'
import { datasetsApi } from './api.js'

/** Select options from the real dataset list. */
export function useDatasetOptions() {
  const query = useResourceList(datasetsApi, { pageSize: 100 })
  return (query.data?.items ?? []).map(({ id, name }) => [id, name])
}
