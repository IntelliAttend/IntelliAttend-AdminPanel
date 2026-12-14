/**
 * Faculty assignment landing from a secure link.
 *
 * Authentication, ownership and the token are all verified on the backend by
 * `POST /exam-papers/assignments/{id}/accept`. This page only presents the
 * result: success routes to the shared editor, any failure explains why.
 */
import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { ArrowLeft, KeyRound, ShieldAlert } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAcceptAssignment, useAssignment } from '@features/exam-management/hooks/useExamAssignments'
import { apiErrorCode, apiErrorMessage } from '@features/exam-management/types'

const ERROR_COPY: Record<string, string> = {
  ASSIGNMENT_REVOKED: 'This assignment link has been revoked. Ask the examination branch for a new link.',
  ASSIGNMENT_EXPIRED: 'This assignment link has expired. Ask the examination branch to reissue it.',
  INVALID_ASSIGNMENT_TOKEN: 'This link is not valid. It may have been replaced by a newer link.',
  ASSIGNMENT_NOT_FOUND: 'This assignment was not found, or it is not assigned to your account.',
  PAPER_NOT_FOUND: 'This assignment was not found, or it is not assigned to your account.',
  NOT_FOUND: 'This assignment was not found, or it is not assigned to your account.',
}

export default function FacultyAssignmentLanding() {
  const { assignmentId } = useParams<{ assignmentId: string }>()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()
  const assignmentQuery = useAssignment(assignmentId)
  const acceptAssignment = useAcceptAssignment()
  const [error, setError] = useState<string | null>(null)
  const startedRef = useRef(false)

  useEffect(() => {
    if (!assignmentId || !assignmentQuery.data || startedRef.current) return
    startedRef.current = true
    void (async () => {
      try {
        await acceptAssignment.mutateAsync({ assignmentId, token })
        navigate(`/dashboard/faculty/exam-papers/paper/${assignmentQuery.data.paper_id}`, {
          replace: true,
        })
      } catch (err) {
        const code = apiErrorCode(err)
        setError(ERROR_COPY[code ?? ''] ?? apiErrorMessage(err, 'This link could not be used.'))
      }
    })()
  }, [assignmentId, assignmentQuery.data, token, acceptAssignment, navigate])

  const notFound = assignmentQuery.isError
  const rawCode = apiErrorCode(assignmentQuery.error)
  const message =
    error ??
    (notFound
      ? ERROR_COPY[rawCode ?? ''] ?? 'This assignment is not available to your account.'
      : null)

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 720, mx: 'auto' }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2 }}>
        <KeyRound size={22} />
        <Typography variant="h6" fontWeight={700}>
          Opening assigned paper
        </Typography>
      </Stack>

      {message ? (
        <Alert severity="error" icon={<ShieldAlert size={18} />} sx={{ mb: 2 }}>
          {message}
        </Alert>
      ) : (
        <Stack spacing={2} alignItems="flex-start">
          <CircularProgress size={26} />
          <Typography variant="body2" color="text.secondary">
            Verifying your assignment with the examination branch…
          </Typography>
        </Stack>
      )}

      {(message || notFound) && (
        <Button
          startIcon={<ArrowLeft size={16} />}
          onClick={() => navigate('/dashboard/faculty/exam-papers')}
          sx={{ textTransform: 'none' }}
        >
          Back to my papers
        </Button>
      )}
    </Box>
  )
}
