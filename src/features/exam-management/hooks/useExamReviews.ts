/**
 * React Query hooks for the Exam Branch review workspace.
 *
 * Review state is separate from the immutable submission: these calls only
 * write review threads/comments. The submitted paper content is read through
 * the existing version endpoints.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  PaperReview,
  PaperReviewList,
  ReviewStatus,
  ReviewWorkspaceFilters,
  ReviewWorkspaceResult,
} from '../types'

const PAPERS = '/api/v1/exam-papers'

export const reviewKeys = {
  all: ['exam-management', 'reviews'] as const,
  workspace: (filters: ReviewWorkspaceFilters) =>
    [...reviewKeys.all, 'workspace', filters] as const,
  paper: (paperId: string | undefined) =>
    [...reviewKeys.all, 'paper', paperId ?? ''] as const,
}

function invalidateReviewTree(
  qc: ReturnType<typeof useQueryClient>,
  paperId?: string,
) {
  void qc.invalidateQueries({ queryKey: reviewKeys.all })
  void qc.invalidateQueries({ queryKey: ['exam-management', 'papers'] })
  void qc.invalidateQueries({ queryKey: ['exam-management', 'examinations'] })
  void qc.invalidateQueries({ queryKey: ['exam-management', 'assignments'] })
  // Candidate rows carry the latest review status for their submission.
  void qc.invalidateQueries({ queryKey: ['exam-management', 'candidates'] })
  if (paperId) void qc.invalidateQueries({ queryKey: reviewKeys.paper(paperId) })
}

export function useReviewWorkspace(filters: ReviewWorkspaceFilters) {
  return useQuery<ReviewWorkspaceResult>({
    queryKey: reviewKeys.workspace(filters),
    queryFn: async () => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => Boolean(value)),
      )
      const { data } = await apiClient.get(`${PAPERS}/review/workspace`, { params })
      return data
    },
  })
}

export function usePaperReviews(paperId: string | undefined) {
  return useQuery<PaperReviewList>({
    queryKey: reviewKeys.paper(paperId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/${paperId}/reviews`)
      return data
    },
    enabled: Boolean(paperId),
  })
}

export function useAddReviewComment(paperId: string) {
  const qc = useQueryClient()
  return useMutation<
    PaperReview,
    unknown,
    { versionId: string; body: string; sectionId?: string | null; questionId?: string | null }
  >({
    mutationFn: async ({ versionId, body, sectionId, questionId }) => {
      const { data } = await apiClient.post(
        `${PAPERS}/${paperId}/reviews/${versionId}/comments`,
        {
          body,
          section_id: sectionId ?? null,
          question_id: questionId ?? null,
        },
      )
      return data
    },
    onSuccess: () => invalidateReviewTree(qc, paperId),
  })
}

export function useSetReviewStatus(paperId: string) {
  const qc = useQueryClient()
  return useMutation<
    PaperReview,
    unknown,
    { versionId: string; status: Exclude<ReviewStatus, 'pending'>; overallComment?: string | null }
  >({
    mutationFn: async ({ versionId, status, overallComment }) => {
      const { data } = await apiClient.post(
        `${PAPERS}/${paperId}/reviews/${versionId}/status`,
        { status, overall_comment: overallComment ?? null },
      )
      return data
    },
    onSuccess: () => invalidateReviewTree(qc, paperId),
  })
}