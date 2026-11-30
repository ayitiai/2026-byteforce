import { useResourceList } from '../../core/hooks.js'
import { modelsApi } from './api.js'

/** Select options from the real model registry. */
export function useModelOptions() {
  const query = useResourceList(modelsApi, { pageSize: 100 })
  return (query.data?.items ?? []).map(({ id, name }) => [id, name])
}
