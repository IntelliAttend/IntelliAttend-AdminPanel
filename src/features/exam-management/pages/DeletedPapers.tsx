/**
 * Deleted question papers (Trash).
 *
 * Every paper the exam branch has moved to Trash, across all examinations, with
 * the date it was deleted and the date it becomes eligible for permanent
 * removal. Nothing is deleted here: papers stay until their retention window
 * passes, and can be restored to the active examination/review lists at any
 * time. Branch-only, backed by `GET /exam-papers?lifecycle=trash`.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  alpha,
} from '@mui/material'
import { FileText, RotateCcw, Trash2 } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import ConfirmActionDialog from '../components/ConfirmActionDialog'
import ExamManagementTabs from '../components/ExamManagementTabs'
import { ExamEmptyState, ExamPageHeader } from '../components/ExamPageUi'
import { useExamPermissions } from '../hooks/useExamPermissions'
import {
  useExaminations,
  useRestorePaperFromTrash,
  useTrashedPapers,
} from '../hooks/useExamPapers'
import { apiErrorMessage } from '../types'
import type { ExamPaper } from '../types'

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function DeletedPapers() {
  const permissions = useExamPermissions()
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<ExamPaper | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const trashQuery = useTrashedPapers()
  const examsQuery = useExaminations()
  const restorePaper = useRestorePaperFromTrash()

  const examNames = useMemo(() => {
    const map = new Map<string, string>()
    for (const exam of examsQuery.data ?? []) map.set(exam.id, exam.name)
    return map
  }, [examsQuery.data])

  const papers = trashQuery.data ?? []

  const handleRestore = async () => {
    if (!restoreTarget) return
    setDialogError(null)
    try {
      await restorePaper.mutateAsync(restoreTarget.id)
      setSnack({ message: 'Question paper restored.', severity: 'success' })
      setRestoreTarget(null)
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not restore the paper.')
      setDialogError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  if (!permissions.loading && !permissions.isBranch) {
    return (
      <Box>
        <ExamManagementTabs value="trash" />
        <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 900, mx: 'auto' }}>
          <Alert severity="info">
            Deleted papers are available to the examination branch only.
          </Alert>
        </Box>
      </Box>
    )
  }

  return (
    <Box>
      <ExamManagementTabs value="trash" />
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
        <ExamPageHeader
          icon={Trash2}
          title="Deleted papers"
          description="Papers moved to Trash remain until their retention period ends and can be restored to the active examination and review lists at any time."
          actions={
            !trashQuery.isLoading && papers.length > 0 ? (
              <Chip
                variant="outlined"
                label={`${papers.length} paper${papers.length === 1 ? '' : 's'} in Trash`}
              />
            ) : undefined
          }
        />

        {trashQuery.isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void trashQuery.refetch()}>
                Retry
              </Button>
            }
          >
            {apiErrorMessage(trashQuery.error, 'Could not load deleted papers.')}
          </Alert>
        ) : trashQuery.isLoading ? (
          <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
            <Box sx={{ p: 2 }}>
              <Skeleton width="30%" height={28} />
              <Skeleton width="50%" height={18} sx={{ mt: 1 }} />
            </Box>
            <Stack spacing={0} divider={<Box sx={{ borderTop: '1px solid', borderColor: 'divider' }} />}>
              {[0, 1, 2].map((key) => (
                <Stack key={key} direction="row" spacing={2} alignItems="center" sx={{ px: 2, py: 1.5 }}>
                  <Skeleton variant="rounded" width={32} height={32} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Skeleton width="35%" height={18} />
                    <Skeleton width="55%" height={14} />
                  </Box>
                  <Skeleton variant="rounded" width={90} height={24} />
                </Stack>
              ))}
            </Stack>
          </Paper>
        ) : papers.length === 0 ? (
          <ExamEmptyState
            icon={Trash2}
            title="No deleted papers"
            description="Papers you move to Trash will appear here until they are restored or their retention period ends."
          />
        ) : (
          <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
            <TableContainer>
              <Table size="small" sx={{ minWidth: 900 }}>
                <TableHead>
                  <TableRow
                    sx={(theme) => ({
                      '& th': {
                        bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.04 : 0.02),
                        fontWeight: 700,
                        fontSize: '0.72rem',
                        letterSpacing: '0.04em',
                        textTransform: 'uppercase',
                        color: 'text.secondary',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                      },
                    })}
                  >
                    <TableCell>Paper</TableCell>
                    <TableCell>Examination</TableCell>
                    <TableCell>Deleted on</TableCell>
                    <TableCell>Scheduled deletion</TableCell>
                    <TableCell>Retention</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {papers.map((paper) => (
                    <TableRow
                      key={paper.id}
                      hover
                      sx={{ '&:last-child td': { borderBottom: 0 } }}
                    >
                      <TableCell>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Box
                            sx={(theme) => ({
                              width: 30,
                              height: 30,
                              borderRadius: 1.5,
                              flexShrink: 0,
                              display: 'grid',
                              placeItems: 'center',
                              color: 'text.secondary',
                              bgcolor: alpha(theme.palette.text.primary, 0.05),
                            })}
                          >
                            <FileText size={15} />
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {paper.title}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {paper.paper_code} · {paper.subject_name}
                              {paper.subject_code ? ` (${paper.subject_code})` : ''}
                            </Typography>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {examNames.get(paper.examination_id) ?? '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{formatDate(paper.deleted_at)}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="error.main" sx={{ fontWeight: 600 }}>
                          {formatDate(paper.purge_after)}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={`${paper.retention_days ?? 30} days`}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<RotateCcw size={15} />}
                          onClick={() => {
                            setDialogError(null)
                            setRestoreTarget(paper)
                          }}
                          disabled={!permissions.isBranch}
                          sx={{ textTransform: 'none' }}
                        >
                          Restore
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}

        <Stack direction="row" spacing={1} sx={{ mt: 2 }} alignItems="center">
          <Trash2 size={15} style={{ opacity: 0.6 }} />
          <Typography variant="caption" color="text.secondary">
            {papers.length} paper{papers.length === 1 ? '' : 's'} in Trash. Permanent deletion is
            scheduled automatically after the retention period and never happens immediately.
          </Typography>
        </Stack>
      </Box>

      {restoreTarget && (
        <ConfirmActionDialog
          key={restoreTarget.id}
          open
          title="Restore question paper"
          confirmLabel="Restore"
          message={
            <>
              Restore <strong>{restoreTarget.title}</strong> from Trash? It returns to its
              examination and the review workspace, and its scheduled deletion is cancelled.
            </>
          }
          submitting={restorePaper.isPending}
          error={dialogError}
          onClose={() => setRestoreTarget(null)}
          onConfirm={handleRestore}
        />
      )}

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}