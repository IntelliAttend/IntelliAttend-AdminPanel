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

export interface GateIssueDto {
  gate: string
  code: string
  field: string
  message: string
}

export interface GateValidationDto {
  valid: boolean
  issues: GateIssueDto[]
  has_pending_exceptions: boolean
}

export const useValidateGates = () =>
  useMutation<GateValidationDto, unknown, {
    gates: Record<string, unknown>
    archetype: string
    state: string
    mode?: string
    prior_locked_sha256?: string | null
  }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/gates/validate`, body)).data,
  })

export const usePublishOnboarding = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, {
    institution_id: string
    gates: Record<string, unknown>
    archetype: string
    state: string
    mode?: string
    prior_locked_sha256?: string | null
    reason: string
  }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/onboarding/publish`, body)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['setup'] })
      qc.invalidateQueries({ queryKey: ['platform'] })
      qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
  })
}

export const useHandover = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, {
    institution_id: string
    operator_name: string
    operator_email?: string | null
    reason?: string
  }>({
    mutationFn: async (body) => (await apiClient.post(`${BASE}/handover`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform'] }),
  })
}

export const useHandoverState = (institutionId: string | null) =>
  useQuery<any>({
    queryKey: ['setup', 'handover', institutionId],
    queryFn: async () => (await apiClient.get(`${BASE}/handover/${institutionId}`)).data,
    enabled: !!institutionId,
    retry: false,
  })

export const useUploadOnboardingAsset = () =>
  useMutation<{
    storage_key: string
    sha256: string
    mime: string
    size_bytes: number
    doc_subtype: string | null
  }, unknown, { institution_id: string; kind: string; doc_subtype?: string; file: File }>({
    mutationFn: async ({ institution_id, kind, doc_subtype, file }) => {
      const form = new FormData()
      form.append('institution_id', institution_id)
      form.append('kind', kind)
      if (doc_subtype) form.append('doc_subtype', doc_subtype)
      form.append('file', file)
      return (await apiClient.post(`${BASE}/assets`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data
    },
  })
