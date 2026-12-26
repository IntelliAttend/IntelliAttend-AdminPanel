/**
 * Faculty — assigned examination papers.
 *
 * Only the authenticated faculty member's own assignments are listed (the
 * backend scopes `/exam-papers/assignments/mine` to the caller). Opening a
 * paper marks the assignment accepted and routes to the shared Phase 6 editor.
 */
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material'
import { BookOpenCheck, CalendarClock, ExternalLink, FileText } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useExamPermissions } from '@features/exam-management/hooks/useExamPermissions'
import { useAcceptAssignment, useMyAssignments } from '@features/exam-management/hooks/useExamAssignments'
import { assignmentStatusLabel, ASSIGNMENT_STATUS_COLOR, isAssignmentUsable } from '@features/exam-management/assignments'
import ReviewStatusChip from '@features/exam-management/components/review/ReviewStatusChip'
import { apiErrorMessage } from '@features/exam-management/types'
import type { PaperAssignment } from '@features/exam-management/types'

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatDateTime(value: string | null | undefined): string | null {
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

export default function FacultyExamPapers() {
  const navigate = useNavigate()
  const permissions = useExamPermissions()
  const assignmentsQuery = useMyAssignments()
  const acceptAssignment = useAcceptAssignment()

  const openPaper = async (assignment: PaperAssignment) => {
    try {
      if (assignment.status === 'pending') {
        await acceptAssignment.mutateAsync({ assignmentId: assignment.id })
      }
    } catch {
      // Access is still validated by the paper endpoint; opening is safe.
    }
    navigate(`/dashboard/faculty/exam-papers/paper/${assignment.paper_id}`)
  }

  const assignments = assignmentsQuery.data ?? []

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2 }}>
        <BookOpenCheck size={24} />
        <Box>
          <Typography variant="h5" fontWeight={700}>
            Examination papers
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Papers assigned to you by the examination branch.
          </Typography>
        </Box>
      </Stack>

      {!permissions.loading && !permissions.canContribute && (
        <Alert severity="info">
          You do not have access to examination papers. Ask the examination branch if a paper
          should be assigned to you.
        </Alert>
      )}

      {permissions.canContribute && assignmentsQuery.isError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void assignmentsQuery.refetch()}>
              Retry
            </Button>
          }
        >
          {apiErrorMessage(assignmentsQuery.error, 'Could not load your assigned papers.')}
        </Alert>
      )}

      {permissions.canContribute && assignmentsQuery.isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {permissions.canContribute &&
        !assignmentsQuery.isLoading &&
        !assignmentsQuery.isError &&
        assignments.length === 0 && (
          <Box
            sx={{
              textAlign: 'center',
              py: 8,
              border: '1px dashed',
              borderColor: 'divider',
              borderRadius: 2.5,
            }}
          >
            <FileText size={28} style={{ opacity: 0.5 }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 1 }}>
              No papers assigned yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Your assigned examination papers will appear here.
            </Typography>
          </Box>
        )}

      {permissions.canContribute && assignments.length > 0 && (
        <Stack spacing={1.5}>
          {assignments.map((assignment) => {
            const usable = isAssignmentUsable(assignment)
            const deadline = formatDateTime(assignment.deadline_at)
            const expiry =
              assignment.token_expires_at && assignment.token_expires_at !== assignment.deadline_at
                ? formatDateTime(assignment.token_expires_at)
                : null
            return (
              <Box
                key={assignment.id}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  bgcolor: 'background.paper',
                  p: { xs: 1.75, sm: 2 },
                  opacity: usable ? 1 : 0.75,
                }}
              >
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        {assignment.paper_title ?? 'Question paper'}
                      </Typography>
                      <Chip
                        size="small"
                        variant="outlined"
                        color={ASSIGNMENT_STATUS_COLOR[assignmentStatusLabel(assignment)]}
                        label={assignmentStatusLabel(assignment)}
                      />
                      {assignment.paper_code && (
                        <Chip size="small" variant="outlined" label={assignment.paper_code} sx={{ fontFamily: 'monospace' }} />
                      )}
                      {assignment.review_status && assignment.review_status !== 'pending' && (
                        <ReviewStatusChip status={assignment.review_status} />
                      )}
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      {assignment.examination_name ?? 'Examination'}
                      {assignment.subject_name ? ` · ${assignment.subject_name}` : ''}
                    </Typography>
                    <Stack direction="row" spacing={2} sx={{ mt: 0.75 }} flexWrap="wrap" useFlexGap>
                      {deadline && (
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <CalendarClock size={14} style={{ opacity: 0.6 }} />
                          <Typography variant="caption" color="text.secondary">
                            Due {deadline}
                          </Typography>
                        </Stack>
                      )}
                      {expiry && (
                        <Typography variant="caption" color="text.secondary">
                          Link expires {expiry}
                        </Typography>
                      )}
                      {assignment.is_reopened ? (
                        <Typography variant="caption" color="info.main" sx={{ fontWeight: 600 }}>
                          Reopened — draft v{assignment.current_version_no ?? ''} · submitted{' '}
                          {formatDate(assignment.submitted_at) ?? ''}
                        </Typography>
                      ) : assignment.review_status === 'changes_requested' ? (
                        <Typography variant="caption" color="warning.main" sx={{ fontWeight: 600 }}>
                          Corrections requested · submitted {formatDate(assignment.submitted_at) ?? ''}
                        </Typography>
                      ) : (
                        assignment.submitted && (
                          <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
                            Submitted {formatDate(assignment.submitted_at) ?? ''}
                          </Typography>
                        )
                      )}
                      {assignment.instructions && (
                        <Typography variant="caption" color="text.secondary">
                          {assignment.instructions}
                        </Typography>
                      )}
                    </Stack>
                  </Box>
                  <Button
                    variant="contained"
                    color={assignment.is_reopened ? 'info' : assignment.submitted ? 'success' : 'primary'}
                    endIcon={<ExternalLink size={15} />}
                    disabled={!usable || acceptAssignment.isPending}
                    onClick={() => void openPaper(assignment)}
                    sx={{ textTransform: 'none', alignSelf: { xs: 'stretch', md: 'center' } }}
                  >
                    {assignment.is_reopened
                      ? 'Continue editing'
                      : assignment.review_status === 'changes_requested'
                        ? 'Make corrections'
                        : assignment.submitted
                          ? 'View submission'
                          : assignment.status === 'pending'
                            ? 'Accept and open'
                            : 'Open paper'}
                  </Button>
                </Stack>
              </Box>
            )
          })}
        </Stack>
      )}
    </Box>
  )
}
