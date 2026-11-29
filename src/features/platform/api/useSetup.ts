/** Setup workspace API — drafts, persona preview, publish, operators. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

const BASE = '/api/v1/platform/setup'

export interface SetupDraft {
  draft_id: string
  institution_id: string | null
  mode: 'new' | 'update' | 'subscription'
  status: string
  version: number
  config: Record<string, any>
}

export interface PersonaPreview {
  tenant_id: string
  persona: string
  plan: string
  modules: string[]
  surfaces: Array<{
    code: string
    name: string
    enabled: boolean
    functions: Array<{ code: string; label: string; module: string; enabled: boolean }>
  }>
  capabilities: string[]
  capability_denied: string[]
  dashboards: Array<{ id: string; label: string; module: string; route: string }>
  feature_flags: Record<string, boolean>
  permissions: string[]
}

export const useDrafts = (institutionId?: string) =>
  useQuery<{ items: Array<Omit<SetupDraft, 'config'>> }>({
    queryKey: ['setup', 'drafts', institutionId ?? 'all'],
    queryFn: async () =>
      (await apiClient.get(`${BASE}/drafts`, { params: institutionId ? { institution_id: institutionId } : {} })).data,
  })

export const useDraft = (draftId: string | null) =>
  useQuery<SetupDraft>({
    queryKey: ['setup', 'draft', draftId],
    queryFn: async () => (await apiClient.get(`${BASE}/drafts/${draftId}`)).data,
    enabled: !!draftId,
  })

export const useSaveDraft = () => {
  const qc = useQueryClient()
  return useMutation<{ draft_id: string }, unknown, Record<string, unknown>>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/drafts`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['setup'] }),
  })
}

export const usePreviewSetup = () =>
  useMutation<PersonaPreview, unknown, { institution_id: string; config: Record<string, unknown>; persona: string }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/preview`, body)).data,
  })

export const usePublishSetup = () => {
  const qc = useQueryClient()
  return useMutation<{ published: boolean; readiness: any }, unknown, { draft_id: string; reason?: string }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/publish`, body)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['setup'] })
      qc.invalidateQueries({ queryKey: ['me', 'context'] })
      qc.invalidateQueries({ queryKey: ['platform'] })
    },
  })
}

export const useProvisionOperator = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, Record<string, unknown>>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/operators`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform'] }),
  })
}

export const useResetOperator = () =>
  useMutation<any, unknown, { institution_id: string; user_id: string }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/operators/reset-password`, body)).data,
  })

export const useRevokeOperator = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { institution_id: string; user_id: string }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/operators/revoke`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform'] }),
  })
}
