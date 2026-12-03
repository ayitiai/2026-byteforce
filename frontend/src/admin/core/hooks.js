import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '../../stores/toast.store.js'

export function useResourceList(resource, params, options = {}) {
  return useQuery({
    queryKey: [resource.path, 'list', params],
    queryFn: ({ signal }) => resource.list(params, signal),
    placeholderData: (previous) => previous,
    ...options,
  })
}

export function useResourceItem(resource, id) {
  return useQuery({
    queryKey: [resource.path, 'item', id],
    queryFn: ({ signal }) => resource.get(id, signal),
    enabled: Boolean(id),
  })
}

/**
 * Wraps a write with feedback. `success` is only shown once the API has accepted
 * the request; a long-running task then reports its own state.
 */
export function useResourceAction(run, { invalidate, success, onSuccess } = {}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: run,
    onSuccess: (result) => {
      if (invalidate) queryClient.invalidateQueries({ queryKey: [invalidate.path] })
      if (success) toast({ tone: 'success', title: success })
      onSuccess?.(result)
    },
    onError: (error) => {
      toast({
        tone: 'danger',
        title: 'Action echouee',
        description: error.message,
      })
    },
  })
}
