/**
 * React Query hooks for candidate groups, independent faculty candidates and
 * final-paper selection.
 *
 * Paths and payloads mirror the Phase 4 backend exactly:
 *   GET    /api/v1/exam-papers/groups
 *   POST   /api/v1/exam-papers/groups
 *   GET    /api/v1/exam-papers/groups/{group_id}
 *   POST   /api/v1/exam-papers/groups/{group_id}/papers
 *   GET    /api/v1/exam-papers/groups/{group_id}/candidates
 *   POST   /api/v1/exam-papers/groups/{group_id}/candidates
 *   DELETE /api/v1/exam-papers/groups/{group_id}/candidates/{paper_id}
 *   GET    /api/v1/exam-papers/groups/{group_id}/final-selection
 *   POST   /api/v1/exam-papers/groups/{group_id}/final-selection
 *   DELETE /api/v1/exam-papers/groups/{group_id}/final-selection
 *
 * Mutations refresh the candidate tree *and* the existing paper, examination,
 * assignment and review trees: a new candidate paper changes all of them.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { candidatePaths } from '../candidatePaths'
import type {
  AttachPaperToGroupInput,
  CandidateGroupDetail,
  CandidateGroupFilters,
  CandidateGroupListResult,
  CandidateListResult,
  CreateCandidateGroupInput,
  CreateCandidateGroupResult,
  CreateCandidateInput,
  CreateCandidateResult,
  DetachCandidateResult,
  ExamPaperSummary,
  FinalSelectionState,
  SelectFinalPaperInput,
  SelectFinalPaperResult,
} from '../types'

export const examCandidateKeys = {
  all: ['exam-management', 'candidates'] as const,
  groups: (filters: CandidateGroupFilters = {}) =>
    [...examCandidateKeys.all, 'groups', filters] as const,
  group: (groupId: string | undefined) =>
    [...examCandidateKeys.all, 'group', groupId ?? ''] as const,
  candidates: (groupId: string | undefined) =>
    [...examCandidateKeys.all, 'candidates', groupId ?? ''] as const,
  selection: (groupId: string | undefined) =>
    [...examCandidateKeys.all, 'selection', groupId ?? ''] as const,
}

/**
 * A candidate/selection mutation can add a paper, change its status, revoke an
 * assignment or change which submission is final. Refresh every view that
 * derives from those rows, not just the candidate tree.
 */
function invalidateCandidateTree(
  qc: ReturnType<typeof useQueryClient>,
  groupId?: string,
) {
  void qc.invalidateQueries({ queryKey: examCandidateKeys.all })
  if (groupId) {
    void qc.invalidateQueries({ queryKey: examCandidateKeys.group(groupId) })
    void qc.invalidateQueries({ queryKey: examCandidateKeys.candidates(groupId) })
    void qc.invalidateQueries({ queryKey: examCandidateKeys.selection(groupId) })
  }
  void qc.invalidateQueries({ queryKey: ['exam-management', 'papers'] })
  void qc.invalidateQueries({ queryKey: ['exam-management', 'examinations'] })
  void qc.invalidateQueries({ queryKey: ['exam-management', 'assignments'] })
  void qc.invalidateQueries({ queryKey: ['exam-management', 'reviews'] })
}

// ── Reads ──────────────────────────────────────────────────────────────

export function useCandidateGroups(filters: CandidateGroupFilters = {}) {
  return useQuery<CandidateGroupListResult>({
    queryKey: examCandidateKeys.groups(filters),
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => Boolean(value)),
      )
      const { data } = await apiClient.get(candidatePaths.groups(), { params })
      return data
    },
  })
}

export function useCandidateGroup(groupId: string | undefined) {
  return useQuery<CandidateGroupDetail>({
    queryKey: examCandidateKeys.group(groupId),
    queryFn: async () => {
      const { data } = await apiClient.get(candidatePaths.group(groupId ?? ''))
      return data
    },
    enabled: Boolean(groupId),
    retry: false,
  })
}

export function useGroupCandidates(groupId: string | undefined) {
  return useQuery<CandidateListResult>({
    queryKey: examCandidateKeys.candidates(groupId),
    queryFn: async () => {
      const { data } = await apiClient.get(candidatePaths.candidates(groupId ?? ''))
      return data
    },
    enabled: Boolean(groupId),
    retry: false,
  })
}

export function useFinalSelection(groupId: string | undefined) {
  return useQuery<FinalSelectionState>({
    queryKey: examCandidateKeys.selection(groupId),
    queryFn: async () => {
      const { data } = await apiClient.get(candidatePaths.finalSelection(groupId ?? ''))
      return data
    },
    enabled: Boolean(groupId),
    retry: false,
  })
}

// ── Group mutations ────────────────────────────────────────────────────

export function useCreateCandidateGroup() {
  const qc = useQueryClient()
  return useMutation<CreateCandidateGroupResult, unknown, CreateCandidateGroupInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.post(candidatePaths.groups(), input)
      return data
    },
    onSuccess: (data) => invalidateCandidateTree(qc, data.id),
  })
}

export function useAttachPaperToGroup() {
  const qc = useQueryClient()
  return useMutation<
    ExamPaperSummary,
    unknown,
    { groupId: string; input: AttachPaperToGroupInput }
  >({
    mutationFn: async ({ groupId, input }) => {
      const { data } = await apiClient.post(
        candidatePaths.attachPaper(groupId),
        input,
      )
      return data
    },
    onSuccess: (_data, variables) =>
      invalidateCandidateTree(qc, variables.groupId),
  })
}

// ── Candidate mutations ────────────────────────────────────────────────

export function useCreateCandidate(groupId: string) {
  const qc = useQueryClient()
  return useMutation<CreateCandidateResult, unknown, CreateCandidateInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.post(
        candidatePaths.candidates(groupId),
        input,
      )
      return data
    },
    onSuccess: () => invalidateCandidateTree(qc, groupId),
  })
}

export function useDetachCandidate(groupId: string) {
  const qc = useQueryClient()
  return useMutation<DetachCandidateResult, unknown, { paperId: string }>({
    mutationFn: async ({ paperId }) => {
      const { data } = await apiClient.delete(
        candidatePaths.candidate(groupId, paperId),
      )
      return data
    },
    onSuccess: () => invalidateCandidateTree(qc, groupId),
  })
}

// ── Final selection mutations ──────────────────────────────────────────

export function useSelectFinalPaper(groupId: string) {
  const qc = useQueryClient()
  return useMutation<SelectFinalPaperResult, unknown, SelectFinalPaperInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.post(
        candidatePaths.finalSelection(groupId),
        input,
      )
      return data
    },
    onSuccess: () => invalidateCandidateTree(qc, groupId),
  })
}

export function useClearFinalSelection(groupId: string) {
  const qc = useQueryClient()
  return useMutation<FinalSelectionState, unknown, void>({
    mutationFn: async () => {
      const { data } = await apiClient.delete(
        candidatePaths.finalSelection(groupId),
      )
      return data
    },
    onSuccess: () => invalidateCandidateTree(qc, groupId),
  })
}