/** Contract types for the withdrawal API. */

export interface WithdrawalRequest {
  id: string
  student_id: string
  category: 'removed' | 'expelled' | 'completed' | 'transferred_out' | 'other' | string
  status: string
  reason: string | null
  last_day: string | null
  workflow_instance_id: string | null
  requested_by: string | null
  requested_at: string | null
  applied_at: string | null
}

export type WithdrawalAction = 'approve' | 'reject' | 'apply' | 'cancel'

export const NEXT_ACTIONS: Record<string, WithdrawalAction[]> = {
  requested: ['approve', 'reject', 'cancel'],
  approved: ['apply', 'cancel'],
}
