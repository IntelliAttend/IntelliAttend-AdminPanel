/**
 * React Query hooks for examinations, papers and paper drafts.
 *
 * Every path is an existing Phase 3 endpoint. Draft content is saved through
 * `PUT /api/v1/exam-papers/{id}/draft` with the version `content_hash` as the
 * optimistic-concurrency token; paper metadata goes through the paper update
 * endpoint.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  CreateExaminationInput,
  CreatePaperInput,
  ExamPaper,
  Examination,
  LifecycleFilter,
  PaperDetail,
  PaperQuestionTypeApi,
  PaperVersion,
  SaveDraftInput,
  SaveDraftResult,
  SubmitPaperResult,
  ReopenPaperResult,
  TrashInput,
  UpdateExaminationInput,
  UpdatePaperInput,
} from '../types'

const EXAMS = '/api/v1/examinations'
const PAPERS = '/api/v1/exam-papers'

export const examPaperKeys = {
  exams: ['exam-management', 'examinations'] as const,
  examList: (status?: string | null) =>
    [...examPaperKeys.exams, 'list', status ?? 'all'] as const,
  exam: (id: string | undefined) =>
    [...examPaperKeys.exams, 'detail', id ?? ''] as const,
  examPapers: (id: string | undefined, lifecycle: string = 'active') =>
    [...examPaperKeys.exams, 'papers', id ?? '', lifecycle] as const,
  papers: ['exam-management', 'papers'] as const,
  paperList: (examinationId?: string | null) =>
    [...examPaperKeys.papers, 'list', examinationId ?? 'all'] as const,
  paper: (id: string | undefined) =>
    [...examPaperKeys.papers, 'detail', id ?? ''] as const,
}

function invalidatePaperTree(qc: ReturnType<typeof useQueryClient>, paperId?: string) {
  void qc.invalidateQueries({ queryKey: examPaperKeys.papers })
  void qc.invalidateQueries({ queryKey: examPaperKeys.exams })
  // Restoring a paper must return it to the review workspace too.
  void qc.invalidateQueries({ queryKey: ['exam-management', 'reviews'] })
  // Candidate rows are paper summaries plus assignment/submission state.
  void qc.invalidateQueries({ queryKey: ['exam-management', 'candidates'] })
  if (paperId) void qc.invalidateQueries({ queryKey: examPaperKeys.paper(paperId) })
}

// ── Examinations ───────────────────────────────────────────────────────

export function useExaminations(status?: string | null) {
  return useQuery<Examination[]>({
    queryKey: examPaperKeys.examList(status),
    queryFn: async () => {
      const { data } = await apiClient.get(EXAMS, {
        params: { limit: 200, ...(status ? { status } : {}) },
      })
      // The list endpoint returns a bare array in Phase 3; tolerate an
      // envelope too so a future pagination change is not a breaking one.
      return Array.isArray(data) ? data : (data?.items ?? [])
    },
  })
}

export function useExamination(examinationId: string | undefined) {
  return useQuery<Examination>({
    queryKey: examPaperKeys.exam(examinationId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXAMS}/${examinationId}`)
      return data
    },
    enabled: Boolean(examinationId),
    refetchOnMount: 'always',
  })
}

export function useCreateExamination() {
  const qc = useQueryClient()
  return useMutation<Examination, unknown, CreateExaminationInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.post(EXAMS, input)
      return data
    },
    onSuccess: () => invalidatePaperTree(qc),
  })
}

export function useUpdateExamination(examinationId: string) {
  const qc = useQueryClient()
  return useMutation<Examination, unknown, UpdateExaminationInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.put(`${EXAMS}/${examinationId}`, input)
      return data
    },
    onSuccess: () => invalidatePaperTree(qc),
  })
}

export function useArchiveExamination() {
  const qc = useQueryClient()
  return useMutation<Examination, unknown, string>({
    mutationFn: async (examinationId) => {
      const { data } = await apiClient.post(`${EXAMS}/${examinationId}/archive`)
      return data
    },
    onSuccess: () => invalidatePaperTree(qc),
  })
}

// ── Papers ─────────────────────────────────────────────────────────────

export function useExaminationPapers(
  examinationId: string | undefined,
  lifecycle?: LifecycleFilter,
) {
  return useQuery<ExamPaper[]>({
    queryKey: examPaperKeys.examPapers(examinationId, lifecycle ?? 'visible'),
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXAMS}/${examinationId}/papers`, {
        params: lifecycle ? { lifecycle } : {},
      })
      return Array.isArray(data) ? data : (data?.items ?? [])
    },
    enabled: Boolean(examinationId),
    refetchOnMount: 'always',
  })
}

export function usePapers(examinationId?: string | null) {
  return useQuery<ExamPaper[]>({
    queryKey: examPaperKeys.paperList(examinationId),
    queryFn: async () => {
      const { data } = await apiClient.get(PAPERS, {
        params: { limit: 200, ...(examinationId ? { examination_id: examinationId } : {}) },
      })
      return Array.isArray(data) ? data : (data?.items ?? [])
    },
  })
}

/** Every paper across the institution currently in Trash, for the Deleted Papers view. */
export function useTrashedPapers() {
  return useQuery<ExamPaper[]>({
    queryKey: [...examPaperKeys.papers, 'trash'],
    queryFn: async () => {
      const { data } = await apiClient.get(PAPERS, {
        params: { lifecycle: 'trash', limit: 200 },
      })
      return Array.isArray(data) ? data : (data?.items ?? [])
    },
    refetchOnMount: 'always',
  })
}

export function useExamPaper(paperId: string | undefined) {
  return useQuery<PaperDetail>({
    queryKey: examPaperKeys.paper(paperId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/${paperId}`)
      return data
    },
    enabled: Boolean(paperId),
    // Draft content must be fresh: a stale hash would trigger false conflicts.
    staleTime: 0,
    // The paper embeds its template design; opening the editor must not reuse
    // a cached copy from before the template was edited.
    refetchOnMount: 'always',
  })
}

export function useCreateExamPaper() {
  const qc = useQueryClient()
  return useMutation<ExamPaper, unknown, CreatePaperInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.post(PAPERS, input)
      return data
    },
    onSuccess: () => invalidatePaperTree(qc),
  })
}

export function useUpdateExamPaper() {
  const qc = useQueryClient()
  return useMutation<ExamPaper, unknown, { paperId: string; input: UpdatePaperInput }>({
    mutationFn: async ({ paperId, input }) => {
      const { data } = await apiClient.put(`${PAPERS}/${paperId}`, input)
      return data
    },
    onSuccess: (_paper, variables) => invalidatePaperTree(qc, variables.paperId),
  })
}

export function useSavePaperDraft(paperId: string) {
  const qc = useQueryClient()
  return useMutation<SaveDraftResult, unknown, SaveDraftInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.put(`${PAPERS}/${paperId}/draft`, input)
      return data
    },
    onSuccess: () => invalidatePaperTree(qc, paperId),
  })
}

export function useSubmitPaper(paperId: string) {
  const qc = useQueryClient()
  return useMutation<SubmitPaperResult, unknown, void>({
    mutationFn: async () => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/submit`)
      return data
    },
    onSuccess: () => {
      invalidatePaperTree(qc, paperId)
      void qc.invalidateQueries({ queryKey: ['exam-management', 'assignments'] })
    },
  })
}

export function useReopenPaper(paperId: string) {
  const qc = useQueryClient()
  return useMutation<ReopenPaperResult, unknown, void>({
    mutationFn: async () => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/reopen`)
      return data
    },
    onSuccess: () => {
      invalidatePaperTree(qc, paperId)
      void qc.invalidateQueries({ queryKey: ['exam-management', 'assignments'] })
    },
  })
}

export function useArchiveExamPaper() {
  const qc = useQueryClient()
  return useMutation<ExamPaper, unknown, string>({
    mutationFn: async (paperId) => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/archive`)
      return data
    },
    onSuccess: (_paper, paperId) => invalidatePaperTree(qc, paperId),
  })
}

export function useRestoreExamPaper() {
  const qc = useQueryClient()
  return useMutation<ExamPaper, unknown, string>({
    mutationFn: async (paperId) => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/restore`)
      return data
    },
    onSuccess: (_paper, paperId) => invalidatePaperTree(qc, paperId),
  })
}

export function useTrashExamPaper() {
  const qc = useQueryClient()
  return useMutation<ExamPaper, unknown, { paperId: string; input: TrashInput }>({
    mutationFn: async ({ paperId, input }) => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/trash`, input)
      return data
    },
    onSuccess: (_paper, variables) => invalidatePaperTree(qc, variables.paperId),
  })
}

export function useRestorePaperFromTrash() {
  const qc = useQueryClient()
  return useMutation<ExamPaper, unknown, string>({
    mutationFn: async (paperId) => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/restore-from-trash`)
      return data
    },
    onSuccess: (_paper, paperId) => invalidatePaperTree(qc, paperId),
  })
}

export function usePaperVersions(paperId: string | undefined) {
  return useQuery<{ paper_id: string; items: PaperVersion[] }>({
    queryKey: [...examPaperKeys.paper(paperId), 'versions'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/${paperId}/versions`)
      return data
    },
    enabled: Boolean(paperId),
  })
}

export function usePaperVersion(paperId: string | undefined, versionId: string | undefined) {
  return useQuery<PaperDetail>({
    queryKey: [...examPaperKeys.paper(paperId), 'version', versionId ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/${paperId}/versions/${versionId}`)
      return data
    },
    enabled: Boolean(paperId && versionId),
  })
}

/** Question types the editor can persist; `practical` maps to descriptive. */
export function toApiQuestionType(type: string): PaperQuestionTypeApi {
  return type === 'practical' ? 'descriptive' : (type as PaperQuestionTypeApi)
}
