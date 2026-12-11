/**
 * Admissions - the head of the student lifecycle.
 *
 * One list, one workflow. An admission is created as a draft and moves
 * submit -> agree_fee -> approve -> enrol. Which actions are offered depends
 * on where it is, so the page never lets the office take a step the workflow
 * would refuse.
 *
 * Layout: header → filters (search, academic year, state pills) → the table
 * (the primary work) → seat matrix & merit panels → bulk allotment tools
 * collapsed at the bottom. Everything the office does daily is above the
 * fold; niche bulk operations stay one click away.
 */

import { useMemo, useState } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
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
  FormHelperText,
  Grid,
  IconButton,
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
  Tooltip,
  Typography,
} from '@mui/material'
import {
  CheckCircle2,
  ChevronDown,
  CircleSlash,
  FilePlus2,
  GraduationCap,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { PageHeader, Panel } from '@features/platform/ui'
import { apiErrorDetail } from '@shared/lib/apiErrors'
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
import { useAllotRollNumbers, useAllotSection, useSections } from '@hooks/useApi'
import { useTerms } from '../../structure/api/useStructure'

import { STATE_LABELS, STATE_COLORS } from '../constants'

/** Which action each state offers next. Mirrors the seeded workflow. */
const NEXT_ACTIONS: Record<string, { action: AdmissionAction; label: string }[]> = {
  draft: [
    { action: 'submit', label: 'Submit' },
    { action: 'cancel', label: 'Cancel' },
  ],
  registered: [
    { action: 'agree_fee', label: 'Agree fee' },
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
  approved: [{ action: 'enrol', label: 'Enrol' }],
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
  const [matrixYear, setMatrixYear] = useState('')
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
  const { data: seatMatrix = [] } = useSeatMatrix(matrixYear || undefined)
  const { data: meritList = [] } = useMeritList(matrixYear ? { academic_year: matrixYear } : undefined)
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: sections = [] } = useSections()
  const { data: terms = [] } = useTerms()
  const allotSection = useAllotSection()
  const allotRolls = useAllotRollNumbers()
  const actAdmission = useAdmissionAction()
  const enrolAdmission = useEnrolAdmission()

  const termYears = useMemo(
    () => Array.from(new Set(terms.map((t) => t.academic_year).filter(Boolean))).sort().reverse(),
    [terms],
  )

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

  const hasFilters = Boolean(search.trim() || stateFilter)
  const clearFilters = () => {
    setSearch('')
    setStateFilter('')
  }

  const parsedStudentIds = allotStudentIds.split(',').map((s) => s.trim()).filter(Boolean)
  const rollLines = rollAssignments.split('\n').filter((l) => l.trim())
  const parsedRolls = rollLines
    .map((l) => {
      const [student_id, roll_number] = l.split(':').map((s) => s.trim())
      return { student_id, roll_number }
    })
    .filter((r) => r.student_id && r.roll_number)
  const invalidRollCount = rollLines.length - parsedRolls.length

  const sectionName = (sectionId: string | null | undefined) =>
    sections.find((s) => s.id === sectionId)?.name ?? sectionId ?? '—'

  // One clear primary next step per row; the destructive step (cancel /
  // reject) is a compact icon action so rows never wrap or clip.
  const rowPrimary = (state: string) =>
    (NEXT_ACTIONS[state] ?? []).find((a) => a.action !== 'cancel' && a.action !== 'reject')
  const rowDestructive = (state: string) =>
    (NEXT_ACTIONS[state] ?? []).find((a) => a.action === 'cancel' || a.action === 'reject')
  const actionIcon = (action: AdmissionAction) =>
    action === 'approve' ? <CheckCircle2 size={14} />
      : action === 'cancel' || action === 'reject' ? <CircleSlash size={14} />
      : action === 'enrol' ? <UserCheck size={14} />
      : <GraduationCap size={14} />

  const openAction = (row: AdmissionRow, action: AdmissionAction, label: string) => {
    setDialog({ open: true, row, action, label })
    setComment('')
    setFeeStructureId('')
    setRollNumber('')
    setAcademicYear(new Date().getFullYear() + '-' + String(new Date().getFullYear() + 1).slice(-2))
  }

  const confirmDisabled =
    actAdmission.isPending || enrolAdmission.isPending ||
    (dialog.action === 'agree_fee' && !feeStructureId) ||
    (dialog.action === 'enrol' && !rollNumber.trim()) ||
    (dialog.action === 'reject' && !comment.trim())

  const confirmAction = async () => {
    if (!dialog.row || !dialog.action) return
    const row = dialog.row
    const action = dialog.action
    try {
      if (action === 'enrol') {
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
      setSnack({ message: apiErrorDetail(e, 'That action was refused.'), severity: 'error' })
    }
  }

  const handleAllotSection = () => {
    void allotSection.mutateAsync({ sectionId: allotSectionId, studentIds: parsedStudentIds })
      .then(() => setSnack({ message: 'Sections allotted.', severity: 'success' }))
      .catch((e: unknown) => setSnack({ message: apiErrorDetail(e, 'Allotment failed.'), severity: 'error' }))
  }

  const handleAllotRolls = () => {
    void allotRolls.mutateAsync(parsedRolls)
      .then(() => setSnack({ message: 'Roll numbers allotted.', severity: 'success' }))
      .catch((e: unknown) => setSnack({ message: apiErrorDetail(e, 'Roll allotment failed.'), severity: 'error' }))
  }

  const enrolYearOptions = useMemo(
    () => Array.from(new Set([academicYear, ...termYears].filter(Boolean))),
    [academicYear, termYears],
  )

  return (
    <Box>
      <Reveal>
        <PageHeader
          title="Admissions"
          subtitle="From enquiry to an enrolled student."
          breadcrumb="Academic / Admissions"
          actions={
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                onClick={() => void refetch()}
                disabled={isFetching}
                startIcon={
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-flex',
                      ...(isFetching ? { animation: 'ia-spin 1s linear infinite' } : {}),
                      '@keyframes ia-spin': { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } },
                    }}
                  >
                    <RefreshCw size={16} />
                  </Box>
                }
              >
                Refresh
              </Button>
              <Button variant="contained" startIcon={<FilePlus2 size={16} />} onClick={() => navigate('/dashboard/academic/admissions/new')}>
                New admission
              </Button>
            </Stack>
          }
        />
      </Reveal>

      {/* Filters: search + academic year, then state pills with live counts */}
      <Reveal delay={0.04}>
        <Card sx={{ p: 2, mb: 2 }}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                size="small"
                placeholder="Search name, application or admission number"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ flexGrow: 1, minWidth: 240 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                }}
              />
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>Academic year</InputLabel>
                <Select label="Academic year" value={matrixYear} onChange={(e) => setMatrixYear(e.target.value)}>
                  <MenuItem value="">All years</MenuItem>
                  {termYears.map((y) => (
                    <MenuItem key={y} value={y}>{y}</MenuItem>
                  ))}
                </Select>
                <FormHelperText>Seat matrix &amp; merit list</FormHelperText>
              </FormControl>
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                label={`All ${admissions.length}`}
                variant={stateFilter === '' ? 'filled' : 'outlined'}
                onClick={() => setStateFilter('')}
              />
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
          </Stack>
        </Card>
      </Reveal>

      {/* The list — the primary work on this screen */}
      <Reveal delay={0.08}>
        <Card sx={{ mb: 2 }}>
          <Stack direction="row" alignItems="baseline" spacing={1.5} sx={{ px: 2, pt: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>Applications</Typography>
            <Typography variant="caption" color="text.secondary">
              {filtered.length} shown{hasFilters ? ` of ${admissions.length}` : ''}
            </Typography>
          </Stack>
          <TableContainer>
            <Table size="small" sx={{ minWidth: 730, tableLayout: 'fixed', '& .MuiTableCell-root': { px: 1 } }}>
              <colgroup>
                <col style={{ width: 100 }} />
                <col style={{ width: 90 }} />
                <col style={{ width: 113 }} />
                <col style={{ width: 115 }} />
                <col style={{ width: 65 }} />
                <col style={{ width: 92 }} />
                <col style={{ width: 155 }} />
              </colgroup>
              <TableHead>
                <TableRow>
                  <TableCell>Application</TableCell>
                  <TableCell>Admission</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Guardian</TableCell>
                  <TableCell>Section</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell align="right">Next step</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Box sx={{ textAlign: 'center', py: 4 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Stack alignItems="center" spacing={1.5} sx={{ py: 4 }}>
                        <Typography variant="body2" color="text.secondary">
                          {hasFilters
                            ? 'No admissions match your search or filters.'
                            : admissions.length === 0
                              ? 'No admissions yet.'
                              : 'No admissions match your search or filters.'}
                        </Typography>
                        {hasFilters ? (
                          <Button size="small" variant="outlined" onClick={clearFilters}>Clear filters</Button>
                        ) : admissions.length === 0 ? (
                          <Button size="small" variant="outlined" startIcon={<FilePlus2 size={15} />} onClick={() => navigate('/dashboard/academic/admissions/new')}>
                            New admission
                          </Button>
                        ) : null}
                      </Stack>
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
                        noWrap
                        title={row.student_name}
                        sx={{ maxWidth: 97, cursor: 'pointer', '&:hover': { color: 'primary.main', textDecoration: 'underline' } }}
                        onClick={() => navigate(`/dashboard/academic/admissions/${row.id}/entry`)}
                      >
                        {row.student_name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" noWrap title={row.guardian_name ?? undefined} sx={{ maxWidth: 99 }}>
                        {row.guardian_name ?? '—'}
                      </Typography>
                      {row.guardian_phone && (
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', maxWidth: 99 }}>
                          {row.guardian_phone}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" noWrap title={sectionName(row.section_id)} sx={{ maxWidth: 49 }}>
                        {sectionName(row.section_id)}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={STATE_LABELS[row.state] ?? row.state}
                        color={STATE_COLORS[row.state] ?? 'default'}
                      />
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                        {rowPrimary(row.state) && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="primary"
                            sx={{ whiteSpace: 'nowrap' }}
                            startIcon={actionIcon(rowPrimary(row.state)!.action)}
                            onClick={() => openAction(row, rowPrimary(row.state)!.action, rowPrimary(row.state)!.label)}
                          >
                            {rowPrimary(row.state)!.label}
                          </Button>
                        )}
                        {rowDestructive(row.state) && (
                          <Tooltip title={rowDestructive(row.state)!.label}>
                            <IconButton
                              size="small"
                              color="error"
                              aria-label={rowDestructive(row.state)!.label}
                              onClick={() => openAction(row, rowDestructive(row.state)!.action, rowDestructive(row.state)!.label)}
                            >
                              <CircleSlash size={16} />
                            </IconButton>
                          </Tooltip>
                        )}
                        {!rowPrimary(row.state) && !rowDestructive(row.state) && (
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

      {/* Seat matrix & merit — side by side, full width of their columns */}
      <Reveal delay={0.12}>
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, lg: 6 }}>
            <Panel title="Seat matrix" subtitle="Capacity vs enrolled and approved, per section">
              {seatMatrix.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {matrixYear ? `No sections found for ${matrixYear}.` : 'No sections configured yet — add sections in Structure to see the seat matrix.'}
                </Typography>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Section</TableCell>
                        <TableCell>Programme</TableCell>
                        <TableCell align="right">Capacity</TableCell>
                        <TableCell align="right">Enrolled</TableCell>
                        <TableCell align="right">Approved</TableCell>
                        <TableCell align="right">Available</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {seatMatrix.map((r) => (
                        <TableRow key={r.section_id} hover>
                          <TableCell>{r.section_name}</TableCell>
                          <TableCell>{r.programme_name ?? '—'}</TableCell>
                          <TableCell align="right">{r.capacity ?? 'Unlimited'}</TableCell>
                          <TableCell align="right">{r.enrolled}</TableCell>
                          <TableCell align="right">{r.approved}</TableCell>
                          <TableCell align="right">{r.available ?? '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Panel>
          </Grid>
          <Grid size={{ xs: 12, lg: 6 }}>
            <Panel title="Merit list" subtitle="Ranked by previous-school percentage">
              {meritList.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No scored applications yet — percentages entered on applications rank here.
                </Typography>
              ) : (
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Rank</TableCell>
                        <TableCell>Student</TableCell>
                        <TableCell align="right">Previous %</TableCell>
                        <TableCell>School</TableCell>
                        <TableCell>State</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {meritList.slice(0, 10).map((m) => (
                        <TableRow key={m.admission_id} hover>
                          <TableCell>{m.rank}</TableCell>
                          <TableCell
                            sx={{ cursor: 'pointer', fontWeight: 600, '&:hover': { color: 'primary.main', textDecoration: 'underline' } }}
                            onClick={() => navigate(`/dashboard/academic/admissions/${m.admission_id}/entry`)}
                          >
                            {m.student_name}
                          </TableCell>
                          <TableCell align="right">{m.previous_percentage ?? '—'}</TableCell>
                          <TableCell>{m.previous_school ?? '—'}</TableCell>
                          <TableCell>
                            <Chip size="small" label={STATE_LABELS[m.state] ?? m.state} color={STATE_COLORS[m.state] ?? 'default'} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Panel>
          </Grid>
        </Grid>
      </Reveal>

      {/* Bulk operations — powerful but niche: collapsed until needed */}
      <Reveal delay={0.16}>
        <Accordion variant="outlined" sx={{ mb: 2 }}>
          <AccordionSummary expandIcon={<ChevronDown size={18} />}>
            <Typography variant="subtitle2" fontWeight={700}>
              Bulk allotment <Typography component="span" variant="caption" color="text.secondary">(enrolled students)</Typography>
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Stack spacing={1.5}>
                  <FormControl size="small" fullWidth>
                    <InputLabel>Section</InputLabel>
                    <Select
                      label="Section"
                      value={allotSectionId}
                      onChange={(e) => setAllotSectionId(e.target.value)}
                      displayEmpty
                    >
                      <MenuItem value="">Select a section</MenuItem>
                      {sections.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                    </Select>
                  </FormControl>
                  <TextField
                    size="small"
                    label="Student IDs"
                    placeholder="stu_1, stu_2, stu_3"
                    value={allotStudentIds}
                    onChange={(e) => setAllotStudentIds(e.target.value)}
                    helperText={allotStudentIds.trim() ? `${parsedStudentIds.length} student ID(s) parsed` : 'Comma-separated student IDs'}
                  />
                  <Box>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={!allotSectionId || parsedStudentIds.length === 0 || allotSection.isPending}
                      onClick={handleAllotSection}
                    >
                      Allot section
                    </Button>
                  </Box>
                </Stack>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Stack spacing={1.5}>
                  <TextField
                    size="small"
                    label="Roll assignments"
                    placeholder={'stu_1:101\nstu_2:102'}
                    value={rollAssignments}
                    onChange={(e) => setRollAssignments(e.target.value)}
                    multiline
                    minRows={3}
                    helperText={
                      rollLines.length === 0
                        ? 'One per line: student_id:roll_number'
                        : invalidRollCount > 0
                          ? `${parsedRolls.length} valid · ${invalidRollCount} line(s) need student_id:roll format`
                          : `${parsedRolls.length} assignment(s) parsed`
                    }
                    error={invalidRollCount > 0}
                  />
                  <Box>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={parsedRolls.length === 0 || invalidRollCount > 0 || allotRolls.isPending}
                      onClick={handleAllotRolls}
                    >
                      Allot roll numbers
                    </Button>
                  </Box>
                </Stack>
              </Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>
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
                  displayEmpty
                >
                  <MenuItem value="">Select a fee structure</MenuItem>
                  {feeStructures.map((s) => (
                    <MenuItem key={s.id} value={s.id}>
                      {s.name} ({s.code}) · ₹{s.total.toLocaleString()}
                    </MenuItem>
                  ))}
                </Select>
                <FormHelperText>
                  {feeStructures.length === 0
                    ? 'No fee structures configured yet — set one up in Fees before agreeing fees.'
                    : 'This structure is agreed for the student before approval.'}
                </FormHelperText>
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
                  helperText="Unique roll number for this student in the section"
                />
                <FormControl size="small" fullWidth>
                  <InputLabel>Academic year</InputLabel>
                  <Select label="Academic year" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
                    {enrolYearOptions.map((y) => (
                      <MenuItem key={y} value={y}>{y}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </>
            )}
            {dialog.action !== 'enrol' && (
              <TextField
                label={dialog.action === 'reject' ? 'Reason (required)' : 'Comment'}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                multiline
                minRows={2}
                size="small"
                helperText={dialog.action === 'reject' ? 'Recorded on the admission and shared as the outcome reason.' : 'Optional note recorded with this step.'}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(EMPTY_DIALOG)}>Cancel</Button>
          <Button
            variant="contained"
            color={dialog.action === 'reject' || dialog.action === 'cancel' ? 'error' : 'primary'}
            onClick={confirmAction}
            disabled={confirmDisabled}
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
