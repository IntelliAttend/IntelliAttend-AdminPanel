/**
 * Read-only review feedback shown to faculty on their own paper.
 *
 * Comments are stored separately from the immutable submission, so this view
 * never reveals or mutates more than the review thread.
 */
import { Alert, Box, Chip, Stack, Typography } from '@mui/material'
import { CheckCircle2, CornerDownLeft, Eye } from 'lucide-react'
import type { PaperReview } from '../../types'

function formatStamp(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function anchorLabel(questionId: string | null, sectionId: string | null): string {
  if (questionId) return 'Question comment'
  if (sectionId) return 'Section comment'
  return 'Overall'
}

export default function FacultyReviewFeedback({
  review,
  versionNo,
}: {
  review: PaperReview | null | undefined
  versionNo?: number
}) {
  if (!review || review.status === 'pending') return null

  const config =
    review.status === 'changes_requested'
      ? {
          severity: 'warning' as const,
          icon: <CornerDownLeft size={18} />,
          title: 'The examination branch returned this paper for correction',
        }
      : review.status === 'reviewed'
        ? {
            severity: 'success' as const,
            icon: <CheckCircle2 size={18} />,
            title: 'Reviewed by the examination branch',
          }
        : {
            severity: 'info' as const,
            icon: <Eye size={18} />,
            title: 'Your paper is under examination review',
          }

  return (
    <Alert severity={config.severity} icon={config.icon} sx={{ mb: 2 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
        {config.title}
        {versionNo ? ` · version ${versionNo}` : ''}
      </Typography>
      {review.status === 'changes_requested' && (
        <Typography variant="body2">
          Review the feedback below, then reopen the paper to make corrections. The submitted
          version stays locked and unchanged.
        </Typography>
      )}
      {review.overall_comment && (
        <Box sx={{ mt: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
            Branch feedback
          </Typography>
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
            {review.overall_comment}
          </Typography>
        </Box>
      )}
      {review.comments.length > 0 && (
        <Stack spacing={0.75} sx={{ mt: 1.25 }}>
          {review.comments.map((comment) => (
            <Box
              key={comment.id}
              sx={{
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: 'divider',
                p: 1,
                bgcolor: 'background.paper',
              }}
            >
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip
                  size="small"
                  variant="outlined"
                  label={anchorLabel(comment.question_id, comment.section_id)}
                />
                <Typography variant="caption" color="text.secondary">
                  {formatStamp(comment.created_at) ?? ''}
                </Typography>
              </Stack>
              <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>
                {comment.body}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
    </Alert>
  )
}