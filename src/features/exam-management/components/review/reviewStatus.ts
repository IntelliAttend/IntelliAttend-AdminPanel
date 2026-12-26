/** Shared labels and colours for an exam-branch review status. */
import type { ReviewStatus } from '../../types'

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  pending: 'Awaiting review',
  in_review: 'In review',
  reviewed: 'Reviewed',
  changes_requested: 'Changes requested',
}

export const REVIEW_STATUS_COLOR: Record<
  ReviewStatus,
  'default' | 'info' | 'success' | 'warning' | 'error'
> = {
  pending: 'warning',
  in_review: 'info',
  reviewed: 'success',
  changes_requested: 'error',
}