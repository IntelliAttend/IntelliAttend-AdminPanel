/**
 * React Query hooks for faculty paper assignments.
 *
 * All paths are existing Phase 3 endpoints. The raw assignment token is only
 * ever present in the create/reissue response, so it is modelled separately
 * and never cached beyond the mutation result.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  CreateAssignmentInput,
  PaperAssignment,
  PaperAssignmentWithToken,
  ReissueAssignmentInput,
} from '../types'

const PAPERS = '/api/v1/exam-papers'

export const examAssignmentKeys = {
  all: ['exam-management', 'assignments'] as const,
  forPaper: (paperId: string | undefined) =>
    [...examAssignmentKeys.all, 'paper', paperId ?? ''] as const,
  mine: () => [...examAssignmentKeys.all, 'mine'] as const,
  detail: (assignmentId: string | undefined) =>
    [...examAssignmentKeys.all, 'detail', assignmentId ?? ''] as const,
}

function invalidateAssignments(qc: ReturnType<typeof useQueryClient>, paperId?: string) {
  void qc.invalidateQueries({ queryKey: examAssignmentKeys.all })
  // A candidate row mirrors its assignment (faculty, status, deadline), so a
  // group view must refresh when an assignment changes.
  void qc.invalidateQueries({ queryKey: ['exam-management', 'candidates'] })
  if (paperId) void qc.invalidateQueries({ queryKey: examAssignmentKeys.forPaper(paperId) })
}

export function usePaperAssignments(paperId: string | undefined) {
  return useQuery<PaperAssignment[]>({
    queryKey: examAssignmentKeys.forPaper(paperId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/${paperId}/assignments`)
      return Array.isArray(data) ? data : (data?.items ?? [])
    },
    enabled: Boolean(paperId),
  })
}

export function useAssignPaper(paperId: string) {
  const qc = useQueryClient()
  return useMutation<PaperAssignmentWithToken, unknown, CreateAssignmentInput>({
    mutationFn: async (input) => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/assignments`, input)
      return data
    },
    onSuccess: () => invalidateAssignments(qc, paperId),
  })
}

export function useRevokeAssignment() {
  const qc = useQueryClient()
  return useMutation<PaperAssignment, unknown, { assignmentId: string; paperId?: string }>({
    mutationFn: async ({ assignmentId }) => {
      const { data } = await apiClient.post(`${PAPERS}/assignments/${assignmentId}/revoke`)
      return data
    },
    onSuccess: (_data, variables) => invalidateAssignments(qc, variables.paperId),
  })
}

export function useReissueAssignmentLink() {
  const qc = useQueryClient()
  return useMutation<
    PaperAssignmentWithToken,
    unknown,
    { assignmentId: string; paperId?: string; input?: ReissueAssignmentInput }
  >({
    mutationFn: async ({ assignmentId, input }) => {
      const { data } = await apiClient.post(
        `${PAPERS}/assignments/${assignmentId}/reissue`,
        input ?? {},
      )
      return data
    },
    onSuccess: (_data, variables) => invalidateAssignments(qc, variables.paperId),
  })
}

export function useMyAssignments() {
  return useQuery<PaperAssignment[]>({
    queryKey: examAssignmentKeys.mine(),
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/assignments/mine`)
      return Array.isArray(data) ? data : (data?.items ?? [])
    },
  })
}

export function useAssignment(assignmentId: string | undefined) {
  return useQuery<PaperAssignment>({
    queryKey: examAssignmentKeys.detail(assignmentId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/assignments/${assignmentId}`)
      return data
    },
    enabled: Boolean(assignmentId),
    retry: false,
  })
}

export function useAcceptAssignment() {
  const qc = useQueryClient()
  return useMutation<
    PaperAssignment,
    unknown,
    { assignmentId: string; token?: string | null }
  >({
    mutationFn: async ({ assignmentId, token }) => {
      const { data } = await apiClient.post(`${PAPERS}/assignments/${assignmentId}/accept`, {
        token: token ?? null,
      })
      return data
    },
    onSuccess: () => invalidateAssignments(qc),
  })
}
