import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';

export interface AdminLeaveRow {
  id: string
  faculty_id: string
  faculty_name: string | null
  leave_type: string
  from_date: string
  to_date: string
  days: number
  reason: string
  substitute_faculty_id: string | null
  substitute_name: string | null
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  reviewer_name: string | null
  review_comment: string | null
  created_at: string | null
}

export const useAdminLeaves = () =>
  useQuery<AdminLeaveRow[]>({
    queryKey: ['admin', 'leaves'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/leaves')
      return assertArray<AdminLeaveRow>(data, '/api/v2/admin/leaves')
    },
  })

export const useReviewLeave = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      requestId,
      action,
      comment,
    }: {
      requestId: string
      action: 'approve' | 'reject'
      comment?: string
    }) => {
      const { data } = await apiClient.patch(`/api/v2/admin/leaves/${requestId}/review`, {
        action,
        // UI-017: persist the reviewer's note instead of dropping it.
        comment,
      })
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'leaves'] }),
  })
}
