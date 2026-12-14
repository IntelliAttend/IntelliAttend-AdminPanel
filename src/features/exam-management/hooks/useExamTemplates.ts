/**
 * React Query hooks for the examination template library.
 *
 * Every path here is a real Phase 3 endpoint; the request/response shapes come
 * from backend/app/modules/exam_management. Mutations invalidate the template
 * tree so the library, a detail view and its assets all refresh together.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  CreateTemplateInput,
  DuplicateTemplateInput,
  ExamTemplate,
  ExamTemplateAsset,
  LifecycleFilter,
  PageDesign,
  TemplateAssetKind,
  TemplateListResponse,
  TemplatePreview,
  TrashInput,
} from '../types'

const BASE = '/api/v1/exam-templates'

export const examTemplateKeys = {
  all: ['exam-management', 'templates'] as const,
  list: (lifecycle: LifecycleFilter = 'active') =>
    [...examTemplateKeys.all, 'list', lifecycle] as const,
  standard: () => [...examTemplateKeys.all, 'standard'] as const,
  detail: (id: string) => [...examTemplateKeys.all, 'detail', id] as const,
  preview: (id: string) => [...examTemplateKeys.all, 'preview', id] as const,
  assets: (id: string) => [...examTemplateKeys.all, 'assets', id] as const,
}

const unwrapItems = (data: unknown): ExamTemplate[] => {
  const items = (data as TemplateListResponse | undefined)?.items
  return Array.isArray(items) ? items : []
}

export function useExamTemplates(lifecycle: LifecycleFilter = 'active') {
  return useQuery<ExamTemplate[]>({
    queryKey: examTemplateKeys.list(lifecycle),
    queryFn: async () =>
      unwrapItems((await apiClient.get(BASE, { params: { lifecycle } })).data),
    // Templates can be edited in the designer while other pages stay mounted
    // in the cache; always fetch the saved design when a page opens.
    refetchOnMount: 'always',
  })
}

export function useStandardTemplates() {
  return useQuery<ExamTemplate[]>({
    queryKey: examTemplateKeys.standard(),
    queryFn: async () => unwrapItems((await apiClient.get(`${BASE}/standard`)).data),
    refetchOnMount: 'always',
  })
}

export function useExamTemplate(templateId: string | undefined) {
  return useQuery<ExamTemplate>({
    queryKey: examTemplateKeys.detail(templateId ?? ''),
    queryFn: async () => (await apiClient.get(`${BASE}/${templateId}`)).data as ExamTemplate,
    enabled: Boolean(templateId),
    refetchOnMount: 'always',
  })
}

export function useExamTemplatePreview(templateId: string | undefined) {
  return useQuery<TemplatePreview>({
    queryKey: examTemplateKeys.preview(templateId ?? ''),
    queryFn: async () => (await apiClient.get(`${BASE}/${templateId}/preview`)).data as TemplatePreview,
    enabled: Boolean(templateId),
    refetchOnMount: 'always',
  })
}

export function useExamTemplateAssets(templateId: string | undefined) {
  return useQuery<ExamTemplateAsset[]>({
    queryKey: examTemplateKeys.assets(templateId ?? ''),
    queryFn: async () => {
      const { data } = await apiClient.get(`${BASE}/${templateId}/assets`)
      const items = (data as { items?: ExamTemplateAsset[] })?.items
      return Array.isArray(items) ? items : []
    },
    enabled: Boolean(templateId),
    refetchOnMount: 'always',
  })
}

/** Signed URL for one stored artifact (logos/images), fetched on demand. */
export async function fetchArtifactUrl(artifactId: string): Promise<string> {
  const { data } = await apiClient.get(`/api/v1/artifacts/${artifactId}/url`)
  return (data as { url?: string })?.url ?? ''
}

export function useCreateExamTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateTemplateInput) => {
      const { data } = await apiClient.post(BASE, input)
      return data as ExamTemplate
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: examTemplateKeys.all }),
  })
}

export function useUpdateExamTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      templateId,
      fields,
      expectedUpdatedAt,
    }: {
      templateId: string
      fields: {
        name?: string
        description?: string | null
        design_json?: PageDesign
        schema_version?: number
        branding_locked?: boolean
      }
      expectedUpdatedAt?: string | null
    }) => {
      const { data } = await apiClient.put(`${BASE}/${templateId}`, {
        ...fields,
        expected_updated_at: expectedUpdatedAt ?? undefined,
      })
      return data as ExamTemplate
    },
    onSuccess: (template) => {
      void qc.invalidateQueries({ queryKey: examTemplateKeys.all })
      void qc.invalidateQueries({ queryKey: examTemplateKeys.detail(template.id) })
      // Papers and examinations embed their template, so a saved design must
      // invalidate those caches too; otherwise an already-open editor keeps
      // rendering the design it first loaded.
      void qc.invalidateQueries({ queryKey: ['exam-management', 'papers'] })
      void qc.invalidateQueries({ queryKey: ['exam-management', 'examinations'] })
    },
  })
}

export function useDuplicateExamTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      templateId,
      input,
    }: {
      templateId: string
      input: DuplicateTemplateInput
    }) => {
      const { data } = await apiClient.post(`${BASE}/${templateId}/duplicate`, input)
      return data as ExamTemplate
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: examTemplateKeys.all }),
  })
}

export function useArchiveExamTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (templateId: string) => {
      const { data } = await apiClient.post(`${BASE}/${templateId}/archive`)
      return data as ExamTemplate
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: examTemplateKeys.all }),
  })
}

export function useRestoreExamTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (templateId: string) => {
      const { data } = await apiClient.post(`${BASE}/${templateId}/restore`)
      return data as ExamTemplate
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: examTemplateKeys.all }),
  })
}

export function useTrashExamTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ templateId, input }: { templateId: string; input: TrashInput }) => {
      const { data } = await apiClient.post(`${BASE}/${templateId}/trash`, input)
      return data as ExamTemplate
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: examTemplateKeys.all }),
  })
}

export function useRestoreTemplateFromTrash() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (templateId: string) => {
      const { data } = await apiClient.post(`${BASE}/${templateId}/restore-from-trash`)
      return data as ExamTemplate
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: examTemplateKeys.all }),
  })
}

export function useUploadTemplateAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      templateId,
      file,
      assetKind,
      label,
    }: {
      templateId: string
      file: File
      assetKind: TemplateAssetKind
      label?: string
    }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('asset_kind', assetKind)
      if (label) form.append('label', label)
      const { data } = await apiClient.post(`${BASE}/${templateId}/assets`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data as ExamTemplateAsset
    },
    onSuccess: (_asset, variables) => {
      void qc.invalidateQueries({ queryKey: examTemplateKeys.assets(variables.templateId) })
      void qc.invalidateQueries({ queryKey: examTemplateKeys.preview(variables.templateId) })
    },
  })
}

export function useDeleteTemplateAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ templateId, assetId }: { templateId: string; assetId: string }) => {
      await apiClient.delete(`${BASE}/${templateId}/assets/${assetId}`)
    },
    onSuccess: (_void, variables) => {
      void qc.invalidateQueries({ queryKey: examTemplateKeys.assets(variables.templateId) })
      void qc.invalidateQueries({ queryKey: examTemplateKeys.preview(variables.templateId) })
    },
  })
}
