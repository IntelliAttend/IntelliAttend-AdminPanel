/** Shared chip for an exam-branch review status. */
import { Chip } from '@mui/material'
import type { ReviewStatus } from '../../types'
import { REVIEW_STATUS_COLOR, REVIEW_STATUS_LABEL } from './reviewStatus'

export default function ReviewStatusChip({
  status,
  size = 'small',
  emptyLabel = 'No submission',
}: {
  status: ReviewStatus | null | undefined
  size?: 'small' | 'medium'
  /** Shown when no review exists yet. */
  emptyLabel?: string
}) {
  if (!status) {
    return <Chip size={size} variant="outlined" label={emptyLabel} />
  }
  return (
    <Chip
      size={size}
      variant="outlined"
      color={REVIEW_STATUS_COLOR[status]}
      label={REVIEW_STATUS_LABEL[status]}
    />
  )
}