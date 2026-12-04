/**
 * Workflow engine hooks.
 *
 * Every approval-bearing feature (admission, fee refund, TC, promotion)
 * goes through one generic action surface. The client renders the actions
 * the server says are legal — it never decides state transitions itself.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type {
  InboxItem,
  WorkflowActRequest,
  WorkflowDefinition,
  WorkflowInstance,
  WorkflowStartRequest,
} from '../types'

const WORKFLOW = '/api/v1/workflow'

export const useWorkflowDefinitions = () =>
  useQuery<WorkflowDefinition[]>({
    queryKey: ['admin', 'workflow', 'definitions'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${WORKFLOW}/definitions`)
      return assertArray<WorkflowDefinition>(data, `${WORKFLOW}/definitions`)
    },
  })

export const useWorkflowInbox = (state?: string) =>
  useQuery<InboxItem[]>({
    queryKey: ['admin', 'workflow', 'inbox', state ?? 'all'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${WORKFLOW}/inbox`, {
        params: state ? { state } : undefined,
      })
      return assertArray<InboxItem>(data, `${WORKFLOW}/inbox`)
    },
  })

export const useWorkflowInstance = (id: string | null) =>
  useQuery<WorkflowInstance>({
    queryKey: ['admin', 'workflow', 'instance', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`${WORKFLOW}/instances/${id}`)
      return assertShape<WorkflowInstance>(data, ['id', 'state', 'history'], `${WORKFLOW}/instances/${id}`)
    },
    enabled: Boolean(id),
  })

export const useStartWorkflow = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: WorkflowStartRequest) => {
      const { data } = await apiClient.post(`${WORKFLOW}/instances`, body)
      return data as { id: string; state: string }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'workflow'] })
    },
  })
}

export const useWorkflowAct = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: WorkflowActRequest }) => {
      const { data } = await apiClient.post(`${WORKFLOW}/instances/${id}/act`, body)
      return data as { id: string; state: string; from_state: string; to_state: string }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'workflow'] })
    },
  })
}
