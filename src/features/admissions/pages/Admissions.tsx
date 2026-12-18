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
import { useFeeStructures } from '../../fees/hooks/useFees'
import {
  useAdmissionAction,
  useAdmissions,
  useCreateAdmission,
  useEnrolAdmission,
  type AdmissionAction,
  type AdmissionRow,
} from '../hooks/useAdmissions'

const STATE_LABELS: Record<string, string> = {
  draft: 'Draft',
  registered: 'Registered',
  fee_agreed: 'Fee agreed',
  approved: 'Approved',
  student: 'Enrolled',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

const STATE_COLORS: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  draft: 'default',
  registered: 'info',
  fee_agreed: 'warning',
  approved: 'success',
  student: 'success',
  rejected: 'error',
  cancelled: 'error',
}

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
    { action: 'approve', label: 'Approve admission' },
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
  const feeStructures = useFeeStructures()

  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState<string>('')
  const [dialog, setDialog] = useState<ActionDialogState>(EMPTY_DIALOG)
  const [comment, setComment] = useState('')
  const [feeStructureId, setFeeStructureId] = useState('')
  const [rollNumber, setRollNumber] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    student_name: '',
    guardian_name: '',
    guardian_relation: '',
    guardian_phone: '',
    guardian_email: '',
    previous_school: '',
    previous_class: '',
    source: '',
    remarks: '',
  })
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: admissions = [], isLoading } = useAdmissions()
  const createAdmission = useCreateAdmission()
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

  const submitCreate = async () => {
    if (!form.student_name.trim()) {
      setSnack({ message: 'The student needs a name.', severity: 'error' })
      return
    }
    try {
      await createAdmission.mutateAsync({
        student_name: form.student_name.trim(),
        guardian_name: form.guardian_name.trim() || null,
        guardian_relation: form.guardian_relation.trim() || null,
        guardian_phone: form.guardian_phone.trim() || null,
        guardian_email: form.guardian_email.trim() || null,
        previous_school: form.previous_school.trim() || null,
        previous_class: form.previous_class.trim() || null,
        source: form.source.trim() || null,
        remarks: form.remarks.trim() || null,
      })
      setCreateOpen(false)
      setForm({
        student_name: '',
        guardian_name: '',
        guardian_relation: '',
        guardian_phone: '',
        guardian_email: '',
        previous_school: '',
        previous_class: '',
        source: '',
        remarks: '',
      })
      setSnack({ message: 'Enquiry recorded.', severity: 'success' })
    } catch (e: unknown) {
      setSnack({
        message:
          (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'Could not record the enquiry.',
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
              onClick={() => navigate('/dashboard/academic/admissions')}
            >
              Refresh
            </Button>
            <Button variant="contained" startIcon={<FilePlus2 size={16} />} onClick={() => setCreateOpen(true)}>
              New enquiry
            </Button>
          </Stack>
        </Stack>
      </Reveal>

      <Reveal delay={60}>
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

      <Reveal delay={100}>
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

      <Reveal delay={140}>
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
                      <Typography variant="body2" fontWeight={600}>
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
      <Dialog aria-labelledby="dialog-title-1" open={dialog.open} onClose={() => setDialog(EMPTY_DIALOG)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">{dialog.label}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {dialog.row?.student_name} · {dialog.row?.application_no}
          </Typography>
          <Stack spacing={2}>
            {dialog.action === 'agree_fee' && (
              <>
                <FormControl fullWidth size="small">
                  <InputLabel id="fee-structure-label">Fee structure</InputLabel>
                  <Select
                    labelId="fee-structure-label"
                    label="Fee structure"
                    value={feeStructureId}
                    onChange={(e) => setFeeStructureId(e.target.value)}
                    disabled={feeStructures.isLoading || !(feeStructures.data ?? []).length}
                  >
                    {(feeStructures.data ?? []).map((structure) => (
                      <MenuItem key={structure.id} value={structure.id}>
                        {structure.name} ({structure.code}) — ₹{Number(structure.total).toLocaleString('en-IN')}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                {!feeStructures.isLoading && !(feeStructures.data ?? []).length && (
                  <Typography variant="caption" color="error">
                    No fee structures are configured. Create one in the Fees module first.
                  </Typography>
                )}
              </>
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

      {/* new enquiry */}
      <Dialog aria-labelledby="dialog-title-2" open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">New enquiry</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Student name"
              value={form.student_name}
              onChange={(e) => setForm({ ...form, student_name: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Guardian name"
              value={form.guardian_name}
              onChange={(e) => setForm({ ...form, guardian_name: e.target.value })}
              size="small"
            />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Relation"
                value={form.guardian_relation}
                onChange={(e) => setForm({ ...form, guardian_relation: e.target.value })}
                size="small"
              />
              <TextField
                label="Guardian phone"
                value={form.guardian_phone}
                onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })}
                size="small"
              />
            </Stack>
            <TextField
              label="Guardian email"
              value={form.guardian_email}
              onChange={(e) => setForm({ ...form, guardian_email: e.target.value })}
              size="small"
            />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Previous school"
                value={form.previous_school}
                onChange={(e) => setForm({ ...form, previous_school: e.target.value })}
                size="small"
              />
              <TextField
                label="Class sought"
                value={form.previous_class}
                onChange={(e) => setForm({ ...form, previous_class: e.target.value })}
                size="small"
              />
            </Stack>
            <TextField
              label="Source"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              size="small"
              helperText="How did they hear about us?"
            />
            <TextField
              label="Remarks"
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              size="small"
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitCreate} disabled={createAdmission.isPending}>
            Record enquiry
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        sx={{ zIndex: 1400 }}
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
