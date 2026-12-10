/**
 * Admissions - the head of the student lifecycle.
 *
 * One list, one workflow. An admission is created as a draft and moves
 * submit -> agree_fee -> approve -> enrol. Which actions are offered depends
 * on where it is, so the page never lets the office take a step the workflow
 * would refuse.
 */

import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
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
import {
  CheckCircle2,
  CircleSlash,
  FilePlus2,
  GraduationCap,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import {
  useAdmissionAction,
  useAdmissions,
  useEnrolAdmission,
  useMeritList,
  useSeatMatrix,
  type AdmissionAction,
  type AdmissionRow,
} from '../hooks/useAdmissions'
import { useFeeStructures } from '../../fees/hooks/useFees'
import { useAllotRollNumbers, useAllotSection } from '@hooks/useApi'
import { useSections } from '@hooks/useApi'

import { STATE_LABELS, STATE_COLORS } from '../constants'

/** Which action each state offers next. Mirrors the seeded workflow. */
const NEXT_ACTIONS: Record<string, { action: AdmissionAction; label: string }[]> = {
  draft: [
    { action: 'submit', label: 'Submit enquiry' },
    { action: 'cancel', label: 'Cancel' },
  ],
  registered: [
    { action: 'agree_fee', label: 'Agree fee structure' },
    { action: 'cancel', label: 'Cancel' },
  ],
  fee_agreed: [
    { action: 'approve', label: 'Approve' },
    { action: 'reject', label: 'Reject' },
  ],
  // The backend uses `fee_selected` after the fee is agreed; keep both keys
  // so the row never silently loses its Approve action.
  fee_selected: [
    { action: 'approve', label: 'Approve' },
    { action: 'reject', label: 'Reject' },
  ],
  approved: [{ action: 'enrol', label: 'Create student record' }],
}

interface ActionDialogState {
  open: boolean
  row: AdmissionRow | null
  action: AdmissionAction | null
  label: string
}

const EMPTY_DIALOG: ActionDialogState = { open: false, row: null, action: null, label: '' }

export default function Admissions() {
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState<string>('')
  const [dialog, setDialog] = useState<ActionDialogState>(EMPTY_DIALOG)
  const [comment, setComment] = useState('')
  const [feeStructureId, setFeeStructureId] = useState('')
  const [rollNumber, setRollNumber] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [allotSectionId, setAllotSectionId] = useState('')
  const [allotStudentIds, setAllotStudentIds] = useState('')
  const [rollAssignments, setRollAssignments] = useState('')

  const { data: admissions = [], isLoading, refetch, isFetching } = useAdmissions()
  const { data: seatMatrix = [] } = useSeatMatrix(academicYear || undefined)
  const { data: meritList = [] } = useMeritList(academicYear ? { academic_year: academicYear } : undefined)
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: sections = [] } = useSections()
  const allotSection = useAllotSection()
  const allotRolls = useAllotRollNumbers()
  const actAdmission = useAdmissionAction()
  const enrolAdmission = useEnrolAdmission()

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return admissions.filter((a) => {
      if (stateFilter && a.state !== stateFilter) return false
      if (!term) return true
      return (
        a.student_name?.toLowerCase().includes(term) ||
        a.application_no?.toLowerCase().includes(term) ||
        (a.admission_no ?? '').toLowerCase().includes(term) ||
        (a.guardian_phone ?? '').includes(term)
      )
    })
  }, [admissions, search, stateFilter])

  const counts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const a of admissions) out[a.state] = (out[a.state] ?? 0) + 1
    return out
  }, [admissions])

  const openAction = (row: AdmissionRow, action: AdmissionAction, label: string) => {
    setDialog({ open: true, row, action, label })
    setComment('')
    setFeeStructureId('')
    setRollNumber('')
    setAcademicYear(new Date().getFullYear() + '-' + String(new Date().getFullYear() + 1).slice(-2))
  }

  const confirmAction = async () => {
    if (!dialog.row || !dialog.action) return
    const row = dialog.row
    const action = dialog.action
    try {
      if (action === 'enrol') {
        if (!rollNumber.trim()) {
          setSnack({ message: 'A roll number is required to enrol.', severity: 'error' })
          return
        }
        await enrolAdmission.mutateAsync({
          admissionId: row.id,
          rollNumber: rollNumber.trim(),
          academicYear: academicYear.trim(),
        })
        setSnack({ message: 'Student record created.', severity: 'success' })
      } else {
        await actAdmission.mutateAsync({
          admissionId: row.id,
          action,
          comment: comment.trim() || undefined,
          feeStructureId: action === 'agree_fee' ? feeStructureId.trim() || undefined : undefined,
        })
        setSnack({ message: `Admission ${action.replace('_', ' ')}.`, severity: 'success' })
      }
      setDialog(EMPTY_DIALOG)
    } catch (e: unknown) {
      setSnack({
        message:
          (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'That action was refused.',
        severity: 'error',
      })
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <Reveal>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Admissions
            </Typography>
            <Typography variant="body2" color="text.secondary">
              From enquiry to an enrolled student.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<RefreshCw size={16} />}
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              Refresh
            </Button>
            <Button variant="contained" startIcon={<FilePlus2 size={16} />} onClick={() => navigate('/dashboard/academic/admissions/new')}>
              New admission
            </Button>
          </Stack>
        </Stack>
      </Reveal>

      <Reveal delay={0.06}>
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search name, application or admission number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search size={16} />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: 320 }}
          />
          <FormControl size="small" sx={{ minWidth: 170 }}>
            <InputLabel>State</InputLabel>
            <Select label="State" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              {Object.entries(STATE_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Reveal>

      <Reveal delay={0.1}>
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
          {Object.entries(STATE_LABELS).map(([value, label]) => (
            <Chip
              key={value}
              size="small"
              label={`${label} ${counts[value] ?? 0}`}
              color={STATE_COLORS[value]}
              variant={stateFilter === value ? 'filled' : 'outlined'}
              onClick={() => setStateFilter(stateFilter === value ? '' : value)}
            />
          ))}
        </Stack>
      </Reveal>

      <Reveal delay={0.14}>
        <Card sx={{ p: 2, mb: 2 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Bulk allotment (enrolled students)</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap">
            <Select size="small" value={allotSectionId} onChange={(e) => setAllotSectionId(e.target.value)} displayEmpty sx={{ minWidth: 200 }}>
              <MenuItem value="">Select section</MenuItem>
              {sections.map((s: { id: string; name: string }) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
            </Select>
            <TextField size="small" label="Student IDs (comma separated)" value={allotStudentIds} onChange={(e) => setAllotStudentIds(e.target.value)} sx={{ minWidth: 280 }} />
            <Button size="small" variant="outlined" disabled={!allotSectionId || !allotStudentIds.trim() || allotSection.isPending}
              onClick={() => void allotSection.mutateAsync({
                sectionId: allotSectionId,
                studentIds: allotStudentIds.split(',').map(s => s.trim()).filter(Boolean),
              }).then(() => setSnack({ message: 'Sections allotted', severity: 'success' }))
                .catch((e: any) => setSnack({ message: e?.response?.data?.detail ?? 'Allotment failed', severity: 'error' }))}>
              Allot section
            </Button>
            <TextField size="small" label="Roll assignments (student_id:roll, one per line)" value={rollAssignments} onChange={(e) => setRollAssignments(e.target.value)} fullWidth multiline minRows={2} />
            <Button size="small" variant="outlined" disabled={!rollAssignments.trim() || allotRolls.isPending}
              onClick={() => void allotRolls.mutateAsync(rollAssignments.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
                const [student_id, roll_number] = l.split(':').map(s => s.trim())
                return { student_id, roll_number }
              })).then(() => setSnack({ message: 'Roll numbers allotted', severity: 'success' }))
                .catch((e: any) => setSnack({ message: e?.response?.data?.detail ?? 'Roll allotment failed', severity: 'error' }))}>
              Allot roll numbers
            </Button>
          </Stack>
        </Card>
      </Reveal>

      <Reveal delay={0.14}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems="flex-start">
          <Card sx={{ p: 2, flex: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Seat matrix</Typography>
            {seatMatrix.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No sections found for this year.</Typography>
            ) : (
              <Table size="small">
                <TableHead><TableRow><th>Section</th><th>Programme</th><th>Capacity</th><th>Enrolled</th><th>Approved</th><th>Available</th></TableRow></TableHead>
                <TableBody>
                  {seatMatrix.map((r) => (
                    <TableRow key={r.section_id}>
                      <TableCell>{r.section_name}</TableCell>
                      <TableCell>{r.programme_name ?? '—'}</TableCell>
                      <TableCell>{r.capacity ?? 'Unlimited'}</TableCell>
                      <TableCell>{r.enrolled}</TableCell>
                      <TableCell>{r.approved}</TableCell>
                      <TableCell>{r.available ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
          <Card sx={{ p: 2, flex: 1 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Merit list (by previous percentage)</Typography>
            {meritList.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No scored applications yet.</Typography>
            ) : (
              <Table size="small">
                <TableHead><TableRow><th>#</th><th>Student</th><th>Previous %</th><th>School</th><th>State</th></TableRow></TableHead>
                <TableBody>
                  {meritList.slice(0, 10).map((m) => (
                    <TableRow key={m.admission_id}>
                      <TableCell>{m.rank}</TableCell>
                      <TableCell>{m.student_name}</TableCell>
                      <TableCell>{m.previous_percentage ?? '—'}</TableCell>
                      <TableCell>{m.previous_school ?? '—'}</TableCell>
                      <TableCell>{STATE_LABELS[m.state] ?? m.state}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </Stack>
      </Reveal>

      <Reveal delay={0.14}>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Application No</TableCell>
                  <TableCell>Admission No</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Guardian</TableCell>
                  <TableCell>Section</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell align="right">Next</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        No admissions yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {row.application_no}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {row.admission_no ?? '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography
                        variant="body2"
                        fontWeight={600}
                        sx={{ cursor: 'pointer', '&:hover': { color: 'primary.main', textDecoration: 'underline' } }}
                        onClick={() => navigate(`/dashboard/academic/admissions/${row.id}/entry`)}
                      >
                        {row.student_name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{row.guardian_name ?? '—'}</Typography>
                      {row.guardian_phone && (
                        <Typography variant="caption" color="text.secondary">
                          {row.guardian_phone}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{row.section_id ?? '—'}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={STATE_LABELS[row.state] ?? row.state}
                        color={STATE_COLORS[row.state] ?? 'default'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        {(NEXT_ACTIONS[row.state] ?? []).map((a) => (
                          <Button
                            key={a.action}
                            size="small"
                            variant={a.action === 'cancel' || a.action === 'reject' ? 'text' : 'outlined'}
                            color={a.action === 'cancel' || a.action === 'reject' ? 'error' : 'primary'}
                            startIcon={
                              a.action === 'approve' ? (
                                <CheckCircle2 size={14} />
                              ) : a.action === 'cancel' || a.action === 'reject' ? (
                                <CircleSlash size={14} />
                              ) : a.action === 'enrol' ? (
                                <UserCheck size={14} />
                              ) : (
                                <GraduationCap size={14} />
                              )
                            }
                            onClick={() => openAction(row, a.action, a.label)}
                          >
                            {a.label}
                          </Button>
                        ))}
                        {(NEXT_ACTIONS[row.state] ?? []).length === 0 && (
                          <Typography variant="caption" color="text.secondary">
                            complete
                          </Typography>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      {/* the workflow action */}
      <Dialog open={dialog.open} onClose={() => setDialog(EMPTY_DIALOG)} maxWidth="sm" fullWidth>
        <DialogTitle>{dialog.label}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {dialog.row?.student_name} · {dialog.row?.application_no}
          </Typography>
          <Stack spacing={2}>
            {dialog.action === 'agree_fee' && (
              <FormControl size="small" fullWidth>
                <InputLabel>Fee structure</InputLabel>
                <Select
                  label="Fee structure"
                  value={feeStructureId}
                  onChange={(e) => setFeeStructureId(e.target.value)}
                >
                  <MenuItem value="">Select a fee structure</MenuItem>
                  {feeStructures.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name} ({s.code}) · ₹{s.total.toLocaleString()}
                    </MenuItem>
                  ))}
                </Select>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 0.75, ml: 1.5 }}>
                  {feeStructures.length === 0
                    ? 'No fee structures configured yet.'
                    : 'This structure is agreed for the student before approval.'}
                </Typography>
              </FormControl>
            )}
            {dialog.action === 'enrol' && (
              <>
                <TextField
                  label="Roll number"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  size="small"
                  required
                />
                <TextField
                  label="Academic year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  size="small"
                  helperText="e.g. 2026-27"
                />
              </>
            )}
            {dialog.action !== 'enrol' && (
              <TextField
                label="Comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                multiline
                minRows={2}
                size="small"
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(EMPTY_DIALOG)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={confirmAction}
            disabled={actAdmission.isPending || enrolAdmission.isPending}
          >
            {dialog.label}
          </Button>
        </DialogActions>
      </Dialog>


      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)} variant="filled">
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}
