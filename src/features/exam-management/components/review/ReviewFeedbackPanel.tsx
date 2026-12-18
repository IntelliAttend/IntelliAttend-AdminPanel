/**
 * Review feedback for one submitted paper version.
 *
 * Comments are stored apart from the immutable submission: adding one or
 * returning the paper for correction never edits the version content. The
 * faculty see this thread on their own paper.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material'
import { CheckCircle2, CornerDownLeft, MessageSquarePlus } from 'lucide-react'
import { useAddReviewComment, useSetReviewStatus } from '../../hooks/useExamReviews'
import { apiErrorMessage } from '../../types'
import type { PaperDetail, PaperReview } from '../../types'
import ReviewStatusChip from './ReviewStatusChip'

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

function questionSnippet(text: string | null | undefined): string {
  if (!text) return ''
  return text.length > 50 ? `${text.slice(0, 47)}…` : text
}

export default function ReviewFeedbackPanel({
  paperId,
  versionId,
  versionNo,
  review,
  detail,
  onNotify,
}: {
  paperId: string
  versionId: string
  versionNo: number
  review: PaperReview | null
  detail: Pick<PaperDetail, 'sections' | 'questions'>
  onNotify: (message: string, severity: 'success' | 'error') => void
}) {
  const addComment = useAddReviewComment(paperId)
  const setStatus = useSetReviewStatus(paperId)
  const [body, setBody] = useState('')
  const [anchor, setAnchor] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [returnOpen, setReturnOpen] = useState(false)
  const [returnComment, setReturnComment] = useState('')
  const [returnError, setReturnError] = useState<string | null>(null)

  const anchorLabels = useMemo(() => {
    const map = new Map<string, string>()
    for (const section of detail.sections) {
      map.set(`section:${section.id}`, `Section: ${section.title}`)
    }
    for (const question of detail.questions) {
      map.set(
        `question:${question.id}`,
        `Q ${question.question_number ?? '—'}: ${questionSnippet(question.prompt_text)}`,
      )
    }
    return map
  }, [detail.sections, detail.questions])

  const resolveAnchor = (sectionId: string | null, questionId: string | null): string => {
    if (questionId) return anchorLabels.get(`question:${questionId}`) ?? 'A question'
    if (sectionId) return anchorLabels.get(`section:${sectionId}`) ?? 'A section'
    return 'Overall'
  }

  const submitComment = async () => {
    setError(null)
    if (!body.trim()) {
      setError('Write a comment before adding it.')
      return
    }
    const [kind, id] = anchor ? anchor.split(':') : ['', '']
    try {
      await addComment.mutateAsync({
        versionId,
        body: body.trim(),
        sectionId: kind === 'section' ? id : null,
        questionId: kind === 'question' ? id : null,
      })
      setBody('')
      setAnchor('')
      onNotify('Review comment added.', 'success')
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not add the comment.'))
    }
  }

  const markReviewed = async () => {
    setError(null)
    try {
      await setStatus.mutateAsync({ versionId, status: 'reviewed' })
      onNotify(`Version ${versionNo} marked as reviewed.`, 'success')
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not mark the version reviewed.'))
    }
  }

  const returnForCorrection = async () => {
    setReturnError(null)
    if (!returnComment.trim()) {
      setReturnError('Explain what the faculty must correct.')
      return
    }
    try {
      await setStatus.mutateAsync({
        versionId,
        status: 'changes_requested',
        overallComment: returnComment.trim(),
      })
      setReturnOpen(false)
      setReturnComment('')
      onNotify('Paper returned for correction.', 'success')
    } catch (err) {
      setReturnError(apiErrorMessage(err, 'Could not return the paper for correction.'))
    }
  }

  const busy = addComment.isPending || setStatus.isPending

  return (
    <Stack spacing={2}>
      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          bgcolor: 'background.paper',
          p: 2,
        }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} flexWrap="wrap" useFlexGap>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Review status
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Version {versionNo}
            </Typography>
          </Box>
          <ReviewStatusChip status={review?.status ?? 'pending'} size="medium" />
        </Stack>
        {review?.overall_comment && (
          <Box
            sx={{
              mt: 1.5,
              p: 1.25,
              borderRadius: 1.5,
              bgcolor: (t) => alpha(t.palette.text.primary, 0.03),
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
              Overall feedback
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
              {review.overall_comment}
            </Typography>
          </Box>
        )}
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
          <Button
            variant="contained"
            color="success"
            size="small"
            startIcon={<CheckCircle2 size={15} />}
            disabled={busy || review?.status === 'reviewed'}
            onClick={() => void markReviewed()}
            sx={{ textTransform: 'none' }}
          >
            Mark reviewed
          </Button>
          <Button
            variant="outlined"
            color="warning"
            size="small"
            startIcon={<CornerDownLeft size={15} />}
            disabled={busy}
            onClick={() => {
              setReturnComment(review?.overall_comment ?? '')
              setReturnError(null)
              setReturnOpen(true)
            }}
            sx={{ textTransform: 'none' }}
          >
            Return for correction
          </Button>
        </Stack>
      </Box>

      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          bgcolor: 'background.paper',
          p: 2,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
          <MessageSquarePlus size={16} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Add a comment
          </Typography>
        </Stack>
        {error && (
          <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        <TextField
          select
          fullWidth
          size="small"
          label="Attach to"
          value={anchor}
          onChange={(event) => setAnchor(event.target.value)}
          sx={{ mb: 1.25 }}
        >
          <MenuItem value="">Overall paper</MenuItem>
          {[...anchorLabels.entries()].map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          fullWidth
          multiline
          minRows={2}
          size="small"
          label="Comment"
          placeholder="Explain what should change, or note what looks good."
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <Box sx={{ mt: 1.25 }}>
          <Button
            variant="contained"
            size="small"
            startIcon={<MessageSquarePlus size={15} />}
            disabled={busy}
            onClick={() => void submitComment()}
            sx={{ textTransform: 'none' }}
          >
            {addComment.isPending ? 'Adding…' : 'Add comment'}
          </Button>
        </Box>
      </Box>

      <Box>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
          Comments ({review?.comments.length ?? 0})
        </Typography>
        {review && review.comments.length > 0 ? (
          <Stack spacing={1}>
            {review.comments.map((comment) => (
              <Box
                key={comment.id}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  bgcolor: 'background.paper',
                  p: 1.5,
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  flexWrap="wrap"
                  useFlexGap
                >
                  <Chip
                    size="small"
                    variant="outlined"
                    label={resolveAnchor(comment.section_id, comment.question_id)}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {comment.author_id ?? 'Exam branch'} · {formatStamp(comment.created_at) ?? ''}
                  </Typography>
                </Stack>
                <Typography variant="body2" sx={{ mt: 1, whiteSpace: 'pre-wrap' }}>
                  {comment.body}
                </Typography>
              </Box>
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No comments yet for this version.
          </Typography>
        )}
      </Box>

      <Dialog open={returnOpen} onClose={() => setReturnOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Return version {versionNo} for correction</DialogTitle>
        <DialogContent>
          <Alert severity="warning" icon={<CornerDownLeft size={18} />} sx={{ mb: 2 }}>
            The submitted version stays locked and unchanged. The faculty will see your feedback and
            can reopen the paper through the approved re-authentication flow to create a new draft.
          </Alert>
          {returnError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {returnError}
            </Alert>
          )}
          <TextField
            fullWidth
            multiline
            minRows={3}
            label="What must be corrected?"
            value={returnComment}
            onChange={(event) => setReturnComment(event.target.value)}
            error={Boolean(returnError)}
          />
        </DialogContent>
        <Divider />
        <DialogActions>
          <Button onClick={() => setReturnOpen(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            disabled={setStatus.isPending}
            onClick={() => void returnForCorrection()}
            sx={{ textTransform: 'none' }}
          >
            {setStatus.isPending ? 'Returning…' : 'Return for correction'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}