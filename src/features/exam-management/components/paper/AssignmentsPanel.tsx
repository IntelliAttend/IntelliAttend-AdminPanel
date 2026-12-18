/**
 * Exam Branch assignment panel for one paper.
 *
 * Assign a paper to faculty, generate the one-time shareable link, reissue a
 * lost link, view status and revoke. The backend stores only the token hash,
 * so the raw link is displayed exactly once, by the create/reissue response.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import { CalendarClock, Check, Copy, KeyRound, Mail, RefreshCw, Trash2, Users, X } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { IconBadge } from '../review/reviewUi'
import { useExamFaculty } from '../../hooks/useExamFaculty'
import { useExamPermissions } from '../../hooks/useExamPermissions'
import {
  useAssignPaper,
  usePaperAssignments,
  useReissueAssignmentLink,
  useRevokeAssignment,
} from '../../hooks/useExamAssignments'
import { assignmentStatusLabel, ASSIGNMENT_STATUS_COLOR, buildAssignmentLink } from '../../assignments'
import ReviewStatusChip from '../review/ReviewStatusChip'
import { apiErrorCode, apiErrorMessage } from '../../types'
import type { CreateAssignmentInput, PaperAssignment } from '../../types'

function formatStamp(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AssignmentsPanel({
  paperId,
  open,
  onClose,
}: {
  paperId: string
  open: boolean
  onClose: () => void
}) {
  const permissions = useExamPermissions()
  const assignmentsQuery = usePaperAssignments(open ? paperId : undefined)
  const { faculty, error: facultyError } = useExamFaculty()
  const assignPaper = useAssignPaper(paperId)
  const revokeAssignment = useRevokeAssignment()
  const reissueLink = useReissueAssignmentLink()

  const [facultyId, setFacultyId] = useState('')
  const [deadline, setDeadline] = useState('')
  const [instructions, setInstructions] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [generatedLink, setGeneratedLink] = useState<string | null>(null)
  const [generatedFor, setGeneratedFor] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<PaperAssignment | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const facultyName = useMemo(() => {
    const map = new Map<string, string>()
    for (const member of faculty) map.set(member.id, member.full_name || member.name || member.email)
    return map
  }, [faculty])

  // One deadline drives both faculty access and the submission cut-off. Parse
  // the picker's local value once so the summary, the saved instants and the
  // future check all agree. "Now" is captured once for the freshness hint; the
  // submit-time validation re-checks against the live clock.
  const [openedAt] = useState(() => Date.now())
  const deadlineDate = useMemo(() => (deadline ? new Date(deadline) : null), [deadline])
  const deadlineValid = deadlineDate !== null && !Number.isNaN(deadlineDate.getTime())
  const deadlineInPast = deadlineValid && deadlineDate!.getTime() <= openedAt
  const deadlineLabel =
    deadlineDate && !Number.isNaN(deadlineDate.getTime())
      ? deadlineDate.toLocaleString(undefined, {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null
  const minDeadline = useMemo(() => {
    const now = new Date(openedAt)
    const pad = (value: number) => String(value).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`
  }, [openedAt])

  const assignments = assignmentsQuery.data ?? []
  const activeAssignments = assignments.filter((item) => item.status !== 'revoked')
  const assignedIds = new Set(activeAssignments.map((item) => item.faculty_user_id))
  const selectableFaculty = faculty.filter((member) => !assignedIds.has(member.id))

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setSnack({ message: 'Assignment link copied.', severity: 'success' })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setSnack({ message: 'Copy the link manually from the field.', severity: 'warning' })
    }
  }

  const handleAssign = async () => {
    if (!facultyId) {
      setFormError('Select a faculty member.')
      return
    }
    if (!deadlineDate || Number.isNaN(deadlineDate.getTime())) {
      setFormError('Choose a deadline date and time.')
      return
    }
    if (deadlineDate.getTime() <= Date.now()) {
      setFormError('Choose a deadline in the future.')
      return
    }
    setFormError(null)
    // The single deadline is the source of truth: it is both the submission
    // deadline and the faculty link expiry, so access and the due time agree.
    const deadlineIso = deadlineDate.toISOString()
    const input: CreateAssignmentInput = {
      faculty_user_id: facultyId,
      instructions: instructions.trim() || null,
      deadline_at: deadlineIso,
      token_expires_at: deadlineIso,
    }
    try {
      const result = await assignPaper.mutateAsync(input)
      if (result.assignment_token) {
        setGeneratedLink(buildAssignmentLink(window.location.origin, result.id, result.assignment_token))
        setGeneratedFor(facultyName.get(facultyId) ?? facultyId)
      }
      setFacultyId('')
      setDeadline('')
      setInstructions('')
      setSnack({ message: 'Paper assigned. Share the link below.', severity: 'success' })
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Could not assign the paper.'))
      setSnack({ message: apiErrorMessage(error, 'Could not assign the paper.'), severity: 'error' })
    }
  }

  const handleReissue = async (assignment: PaperAssignment) => {
    try {
      const result = await reissueLink.mutateAsync({
        assignmentId: assignment.id,
        paperId,
        input: assignment.token_expires_at
          ? { token_expires_at: assignment.token_expires_at }
          : undefined,
      })
      if (result.assignment_token) {
        setGeneratedLink(buildAssignmentLink(window.location.origin, result.id, result.assignment_token))
        setGeneratedFor(
          facultyName.get(assignment.faculty_user_id) ?? assignment.faculty_user_id,
        )
      }
      setSnack({ message: 'New link generated. The previous link no longer works.', severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error, 'Could not reissue the link.'), severity: 'error' })
    }
  }

  const handleRevoke = async () => {
    if (!revokeTarget) return
    try {
      await revokeAssignment.mutateAsync({ assignmentId: revokeTarget.id, paperId })
      setRevokeTarget(null)
      setSnack({ message: 'Assignment revoked.', severity: 'success' })
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not revoke the assignment.')
      if (apiErrorCode(error) === 'ASSIGNMENT_REVOKED') {
        setRevokeTarget(null)
      }
      setSnack({ message, severity: 'error' })
    }
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ sx: { width: { xs: '100%', sm: 480 }, p: 0 } }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.25}
        sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}
      >
        <IconBadge icon={Users} tone="primary" size={34} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Faculty assignments
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
            Assign papers and manage one-time links
          </Typography>
        </Box>
        <IconButton size="small" aria-label="Close assignments" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </Stack>

      <Box sx={{ p: 2, overflowY: 'auto' }}>
        {generatedLink && (
          <Alert
            severity="success"
            icon={<KeyRound size={18} />}
            sx={{ mb: 2 }}
            onClose={() => setGeneratedLink(null)}
          >
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              Link for {generatedFor}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Shown once. Only its hash is stored; reissue if it is lost.
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                size="small"
                fullWidth
                value={generatedLink}
                InputProps={{ readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.75rem' } }}
                onFocus={(event) => event.target.select()}
              />
              <Tooltip title="Copy link">
                <Button
                  variant={copied ? 'contained' : 'outlined'}
                  color={copied ? 'success' : 'primary'}
                  onClick={() => void copyLink(generatedLink)}
                  sx={{ minWidth: 44, px: 1, textTransform: 'none' }}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </Button>
              </Tooltip>
            </Stack>
          </Alert>
        )}

        <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
          Assign a faculty member
        </Typography>
        {!permissions.canAssign ? (
          <Alert severity="info" sx={{ mt: 1 }}>
            You have read-only access to assignments. Assigning requires the examination
            paper assignment permission.
          </Alert>
        ) : (
          <Stack spacing={1.5} sx={{ mt: 1, mb: 2 }}>
            {facultyError && (
              <Alert severity="error">
                Could not load faculty. {apiErrorMessage(facultyError, 'Please retry.')}
              </Alert>
            )}
            <Autocomplete
              size="small"
              options={selectableFaculty}
              value={faculty.find((member) => member.id === facultyId) ?? null}
              getOptionLabel={(option) => option.full_name || option.name || option.email}
              onChange={(_event, value) => setFacultyId(value?.id ?? '')}
              renderInput={(params) => (
                <TextField {...params} label="Faculty member" placeholder="Search faculty" />
              )}
            />
            <TextField
              size="small"
              type="datetime-local"
              label="Deadline"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: minDeadline }}
              fullWidth
              helperText="Date and time. Faculty access and submissions close at this time."
            />
            {deadlineLabel && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 1,
                  px: 1.25,
                  py: 1,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: deadlineInPast ? 'warning.main' : 'divider',
                  bgcolor: (t) => alpha(t.palette.text.primary, 0.02),
                }}
              >
                <Box sx={{ color: deadlineInPast ? 'warning.main' : 'text.secondary', mt: 0.15 }}>
                  <CalendarClock size={16} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" sx={{ display: 'block', fontWeight: 700 }}>
                    Deadline: {deadlineLabel}
                  </Typography>
                  <Typography
                    variant="caption"
                    color={deadlineInPast ? 'warning.main' : 'text.secondary'}
                    sx={{ display: 'block' }}
                  >
                    {deadlineInPast
                      ? 'That time is in the past — choose a future date and time.'
                      : 'The faculty link stays usable until this time.'}
                  </Typography>
                </Box>
              </Box>
            )}
            <TextField
              size="small"
              label="Instructions"
              placeholder="Optional note for the faculty member"
              value={instructions}
              onChange={(event) => setInstructions(event.target.value)}
              multiline
              minRows={2}
            />
            {formError && <Alert severity="error">{formError}</Alert>}
            <Button
              variant="contained"
              startIcon={assignPaper.isPending ? <CircularProgress size={15} color="inherit" /> : <Mail size={16} />}
              disabled={assignPaper.isPending || selectableFaculty.length === 0 || deadlineInPast}
              onClick={() => void handleAssign()}
              sx={{ textTransform: 'none' }}
            >
              {assignPaper.isPending ? 'Assigning…' : 'Assign and generate link'}
            </Button>
          </Stack>
        )}

        <Divider sx={{ my: 2 }} />

        <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
          Assigned faculty
        </Typography>
        {assignmentsQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={22} />
          </Box>
        ) : assignments.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            This paper is not assigned to anyone yet.
          </Typography>
        ) : (
          <Stack spacing={1} sx={{ mt: 1 }}>
            {assignments.map((assignment) => (
              <Box
                key={assignment.id}
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  p: 1.25,
                  bgcolor: (t) => alpha(t.palette.text.primary, 0.01),
                  transition: 'border-color 160ms ease',
                  '&:hover': { borderColor: (t) => alpha(t.palette.primary.main, 0.35) },
                }}
              >
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="body2" sx={{ fontWeight: 700, flex: 1, minWidth: 0 }} noWrap>
                    {facultyName.get(assignment.faculty_user_id) ?? assignment.faculty_user_id}
                  </Typography>
                  <Chip
                    size="small"
                    label={assignmentStatusLabel(assignment)}
                    color={ASSIGNMENT_STATUS_COLOR[assignmentStatusLabel(assignment)]}
                    variant="outlined"
                  />
                </Stack>
                <Stack direction="row" spacing={1.5} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
                  {formatStamp(assignment.created_at) && (
                    <Typography variant="caption" color="text.secondary">
                      Assigned {formatStamp(assignment.created_at)}
                    </Typography>
                  )}
                  {formatStamp(assignment.deadline_at) && (
                    <Typography variant="caption" color="text.secondary">
                      Due {formatStamp(assignment.deadline_at)}
                    </Typography>
                  )}
                  {formatStamp(assignment.token_expires_at) &&
                    assignment.token_expires_at !== assignment.deadline_at && (
                      <Typography variant="caption" color="text.secondary">
                        Link expires {formatStamp(assignment.token_expires_at)}
                      </Typography>
                    )}
                </Stack>
                {assignment.is_reopened ? (
                  <>
                    <Typography variant="caption" color="info.main" sx={{ display: 'block', mt: 0.5, fontWeight: 600 }}>
                      Reopened — editing draft v{assignment.current_version_no ?? ''}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      Previously submitted v{assignment.version_no ?? '?'}{' '}
                      {formatStamp(assignment.submitted_at) ? `on ${formatStamp(assignment.submitted_at)}` : ''}
                    </Typography>
                  </>
                ) : assignment.submitted ? (
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                    <Typography variant="caption" color="success.main" sx={{ fontWeight: 600 }}>
                      Submitted {formatStamp(assignment.submitted_at) ?? ''}
                      {assignment.version_no ? ` · version ${assignment.version_no}` : ''}
                    </Typography>
                    {assignment.review_status && assignment.review_status !== 'pending' && (
                      <ReviewStatusChip status={assignment.review_status} />
                    )}
                  </Stack>
                ) : (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    Awaiting submission
                  </Typography>
                )}
                {assignment.instructions && (
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                    {assignment.instructions}
                  </Typography>
                )}
                {permissions.canAssign && (
                  <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                    {(assignment.status === 'pending' || assignment.is_expired) && (
                      <Button
                        size="small"
                        startIcon={<RefreshCw size={14} />}
                        disabled={reissueLink.isPending}
                        onClick={() => void handleReissue(assignment)}
                        sx={{ textTransform: 'none' }}
                      >
                        Reissue link
                      </Button>
                    )}
                    {assignment.status !== 'revoked' && (
                      <Button
                        size="small"
                        color="error"
                        startIcon={<Trash2 size={14} />}
                        onClick={() => setRevokeTarget(assignment)}
                        sx={{ textTransform: 'none' }}
                      >
                        Revoke
                      </Button>
                    )}
                  </Stack>
                )}
              </Box>
            ))}
          </Stack>
        )}
      </Box>

      <Dialog open={Boolean(revokeTarget)} onClose={() => setRevokeTarget(null)}>
        <DialogTitle>Revoke this assignment?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {revokeTarget
              ? `${facultyName.get(revokeTarget.faculty_user_id) ?? 'This faculty member'} will lose access to the paper immediately, and any outstanding link will stop working.`
              : ''}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRevokeTarget(null)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={revokeAssignment.isPending}
            onClick={() => void handleRevoke()}
            sx={{ textTransform: 'none' }}
          >
            {revokeAssignment.isPending ? 'Revoking…' : 'Revoke'}
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Drawer>
  )
}
