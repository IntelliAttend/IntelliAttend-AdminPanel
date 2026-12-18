/**
 * Examinations - the assessment stage.
 *
 * The cycle is the unit of work: schedule it, approve it, run it, grade it,
 * publish it. Candidates come from the section roster, seats come from the
 * rooms, and the grade comes from the tenant's scale.
 */

import { useMemo, useState } from 'react'
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Award, DoorOpen, Play, Users } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Can, CanFeatureFlag } from '@shared/components/Can'
import { Permission } from '@shared/lib/rbac'
import { Reveal } from '@shared/components/Reveal'
import {
  useAllocateSeating,
  useEvaluateExam,
  useExamAction,
  useExamCycle,
  useExamCycles,
  useRegisterCandidates,
  useExamTypes,
  type ExamAction,
} from '../hooks/useExams'

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  approved: 'Approved',
  conducted: 'Conducted',
  evaluated: 'Evaluated',
  published: 'Published',
  cancelled: 'Cancelled',
}

/** The next action each state offers, mirroring the seeded workflow. */
const NEXT_ACTIONS: Record<string, { action: ExamAction; label: string }[]> = {
  draft: [
    { action: 'schedule', label: 'Schedule' },
    { action: 'cancel', label: 'Cancel' },
  ],
  scheduled: [{ action: 'approve', label: 'Approve' }],
  approved: [{ action: 'conduct', label: 'Mark conducted' }],
  conducted: [{ action: 'evaluate', label: 'Grade' }],
  evaluated: [{ action: 'publish', label: 'Publish results' }],
}

export default function Exams() {
  const [selected, setSelected] = useState<string | null>(null)
  const [seatOpen, setSeatOpen] = useState(false)
  const [roomIds, setRoomIds] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: cycles = [], isLoading } = useExamCycles()
  const { data: types = [] } = useExamTypes()
  const { data: detail } = useExamCycle(selected ?? undefined)
  const register = useRegisterCandidates()
  const seat = useAllocateSeating()
  const evaluate = useEvaluateExam()
  const act = useExamAction()

  const counts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const c of cycles) out[c.status] = (out[c.status] ?? 0) + 1
    return out
  }, [cycles])

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      setSnack({ message: ok, severity: 'success' })
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'That was refused.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  const doSeating = async () => {
    if (!selected) return
    const ids = roomIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (ids.length === 0) {
      setSnack({ message: 'Give at least one room id.', severity: 'error' })
      return
    }
    await run(
      () => seat.mutateAsync({ cycleId: selected, room_ids: ids }),
      'Seats allocated.',
    )
    setSeatOpen(false)
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Examinations
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Candidates come from the roster. Grades come from the tenant's scale.
        </Typography>
      </Reveal>

      <Reveal delay={60}>
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <Chip key={value} size="small" variant="outlined" label={`${label} ${counts[value] ?? 0}`} />
          ))}
        </Stack>
      </Reveal>

      <Reveal delay={100}>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Exam</TableCell>
                  <TableCell>Section</TableCell>
                  <TableCell>Year</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Next</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && cycles.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        No examinations yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {cycles.map((c) => (
                  <TableRow key={c.id} hover selected={selected === c.id}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {c.name}
                      </Typography>
                    </TableCell>
                    <TableCell>{c.section_id ?? '—'}</TableCell>
                    <TableCell>{c.academic_year ?? '—'}</TableCell>
                    <TableCell>{c.exam_date ?? '—'}</TableCell>
                    <TableCell>
                      <Chip size="small" label={STATUS_LABELS[c.status] ?? c.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Button size="small" variant="text" onClick={() => setSelected(c.id)}>
                          Open
                        </Button>
                        {(NEXT_ACTIONS[c.status] ?? []).map((a) => (
                          <Button
                            key={a.action}
                            size="small"
                            variant={a.action === 'cancel' ? 'text' : 'outlined'}
                            color={a.action === 'cancel' ? 'error' : 'primary'}
                            onClick={() =>
                              run(
                                () => act.mutateAsync({ cycleId: c.id, action: a.action }),
                                `Exam ${a.action.replace('_', ' ')}.`,
                              )
                            }
                          >
                            {a.label}
                          </Button>
                        ))}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      {selected && (
        <Reveal delay={140}>
          <Card sx={{ p: 2, mt: 3 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              {detail?.name ?? selected}
            </Typography>
            {detail && (
              <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
                <Chip size="small" icon={<Users size={14} />} label={`${detail.candidates} candidate(s)`} />
                <Chip size="small" icon={<DoorOpen size={14} />} label={`${detail.seated} seated`} />
                <Chip size="small" label={`${detail.subjects.length} subject(s)`} />
              </Stack>
            )}

            <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
              <Can permission={Permission.EXAM_MANAGE}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Users size={14} />}
                  disabled={register.isPending}
                  onClick={() =>
                    run(
                      () => register.mutateAsync(selected),
                      'Candidates registered from the roster.',
                    )
                  }
                >
                  Register from roster
                </Button>
                <CanFeatureFlag flag="exam_automation">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<DoorOpen size={14} />}
                    onClick={() => {
                      setRoomIds('')
                      setSeatOpen(true)
                    }}
                  >
                    Allocate seats
                  </Button>
                </CanFeatureFlag>
              </Can>
              <Can permission={Permission.EXAM_EVALUATE}>
                <CanFeatureFlag flag="exam_automation">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Award size={14} />}
                    disabled={evaluate.isPending}
                    onClick={() => run(() => evaluate.mutateAsync(selected), 'Exam graded.')}
                  >
                    Grade
                  </Button>
                </CanFeatureFlag>
              </Can>
              <Can permission={Permission.EXAM_PUBLISH}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Play size={14} />}
                  disabled={act.isPending}
                  onClick={() =>
                    run(
                      () => act.mutateAsync({ cycleId: selected, action: 'publish' }),
                      'Results published.',
                    )
                  }
                >
                  Publish results
                </Button>
              </Can>
            </Stack>

            {detail && detail.subjects.length > 0 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Subject</TableCell>
                      <TableCell align="right">Max marks</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {detail.subjects.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          {s.name} <Typography variant="caption" color="text.secondary">{s.subject_code}</Typography>
                        </TableCell>
                        <TableCell align="right">{s.max_marks}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {types.length > 0 && (
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                {types.length} exam type(s) configured.
              </Typography>
            )}
          </Card>
        </Reveal>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={seatOpen} onClose={() => setSeatOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-1">Allocate seats</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Room ids, comma separated. Seats are filled in roll-number order, and the
            room&apos;s capacity is respected.
          </Typography>
          <TextField
            label="Room ids"
            value={roomIds}
            onChange={(e) => setRoomIds(e.target.value)}
            size="small"
            fullWidth
            placeholder="room-101, room-102"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSeatOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={doSeating} disabled={seat.isPending}>
            Allocate
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
