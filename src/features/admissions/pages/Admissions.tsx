/**
 * Admissions - the head of the student lifecycle.
 *
 * One list, one workflow. An admission is created as a draft and moves
 * submit -> agree_fee -> approve -> enrol. Which actions are offered depends
 * on where it is, so the page never lets the office take a step the workflow
 * would refuse.
 *
 * Layout: header → filter bar (search + state filter menu) → the table
 * (the primary work, with per-row onboarding progress) → bulk allotment
 * tools collapsed at the bottom. Everything the office does daily is above
 * the fold; niche bulk operations stay one click away.
 */

import { useEffect, useMemo, useState } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  alpha,
  Avatar,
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
  useTheme,
} from '@mui/material'
import {
  CheckCircle2,
  ChevronDown,
  CircleSlash,
  Clock,
  FilePlus2,
  Filter,
  GraduationCap,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { CircleProgress } from '@/components/ui/circle-progress'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { PageHeader } from '@features/platform/ui'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useAdmissionAction,
  useAdmissionReadiness,
  useAdmissions,
  useEnrolAdmission,
  useWhatsAppStatus,
  type AdmissionAction,
  type AdmissionRow,
} from '../hooks/useAdmissions'
import GuardianOtpVerification from '../components/GuardianOtpVerification'
import { useFeeStructures } from '../../fees/hooks/useFees'
import { useAllotRollNumbers, useAllotSection, useSections } from '@hooks/useApi'
import { useRollSuggestion, useTerms } from '../../structure/api/useStructure'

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

/** Initials avatar text — same helper style as the faculty Student Directory. */
const getInitials = (name?: string | null): string =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

/** Progress tiers — same thresholds/colours as faculty attendance. */
const progressTierColor = (pct: number) => (pct >= 75 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444')
const progressTierLabel = (pct: number) =>
  pct >= 100 ? 'Complete' : pct >= 75 ? 'On track' : pct >= 50 ? 'In progress' : 'Incomplete'

/** Faculty table header cell style (Student Directory). */
const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75,
} as const

interface StatPillProps {
  icon: React.ReactNode
  label: string
  value: number
  color: string
  border: string
  headerBg: string
  isDark: boolean
  plainValue?: boolean
}

/** Faculty Student Directory stat pill, verbatim design. */
function StatPill({ icon, label, value, color, border, headerBg, isDark, plainValue }: StatPillProps) {
  return (
    <Card
      sx={{
        px: 2, py: 1.25, borderRadius: 2.5, border: '1px solid', borderColor: border,
        bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1.5,
        flex: { xs: 1, sm: 'none' }, boxShadow: 'none',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': {
          transform: 'translateY(-2px)',
          borderColor: alpha(color, 0.35),
          boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : `0 4px 14px ${alpha(color, 0.08)}`,
        },
      }}
    >
      <Box sx={{
        width: 36, height: 36, borderRadius: 2, bgcolor: alpha(color, 0.12), color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {icon}
      </Box>
      <Box>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: plainValue ? 'inherit' : color, lineHeight: 1.1 }}>
          {value}
        </Typography>
      </Box>
    </Card>
  )
}

export default function Admissions() {
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])
  const [stateFilter, setStateFilter] = useState<string>('')
  const [dialog, setDialog] = useState<ActionDialogState>(EMPTY_DIALOG)
  const [comment, setComment] = useState('')
  const [feeStructureId, setFeeStructureId] = useState('')
  const [rollNumber, setRollNumber] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [otpVerified, setOtpVerified] = useState(false)
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const [allotSectionId, setAllotSectionId] = useState('')
  const [allotStudentIds, setAllotStudentIds] = useState('')
  const [rollAssignments, setRollAssignments] = useState('')

  const [yearFilter, setYearFilter] = useState('')
  // Search runs server-side (debounced) over every collected detail, so it
  // finds admissions beyond the first loaded page. The counts query stays
  // unsearched so the stat pills always show institution totals.
  const { data: admissions = [], isLoading, refetch, isFetching } = useAdmissions({
    ...(yearFilter ? { academic_year: yearFilter } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  })
  const { data: countsAdmissions = admissions } = useAdmissions(
    yearFilter ? { academic_year: yearFilter } : undefined,
  )
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: sections = [] } = useSections()
  const { data: terms = [] } = useTerms()
  const allotSection = useAllotSection()
  const allotRolls = useAllotRollNumbers()
  const actAdmission = useAdmissionAction()
  const enrolAdmission = useEnrolAdmission()
  // Human in the loop: the section series proposes a number, a person accepts
  // or edits it. The proposal is read-only and tenant-scoped on the server.
  const rollSuggestion = useRollSuggestion(
    dialog.open && dialog.action === 'enrol' ? dialog.row?.section_id : undefined,
    dialog.open && dialog.action === 'enrol',
  )
  // Approval OTP gate state: readiness tells us whether this institution
  // requires guardian-phone verification; the server enforces the same rule.
  const approvalReadiness = useAdmissionReadiness(
    dialog.open && dialog.action === 'approve' ? dialog.row?.id : undefined,
  )
  const whatsappStatus = useWhatsAppStatus(dialog.open && dialog.action === 'approve')
  const approvalPhoneCheck = approvalReadiness.data?.checks.find((c) => c.key === 'phone_verified')
  const otpRequired = approvalPhoneCheck?.required ?? false
  const otpSatisfied =
    !otpRequired ||
    otpVerified ||
    Boolean(dialog.row?.guardian_phone_verified_at) ||
    approvalPhoneCheck?.ok === true

  const termYears = useMemo(
    () => Array.from(new Set(terms.map((t) => t.academic_year).filter(Boolean))).sort().reverse(),
    [terms],
  )

  const filtered = useMemo(
    () => admissions.filter((a) => !stateFilter || a.state === stateFilter),
    [admissions, stateFilter],
  )

  const counts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const a of countsAdmissions) out[a.state] = (out[a.state] ?? 0) + 1
    return out
  }, [countsAdmissions])

  const inProgressCount =
    (counts.draft ?? 0) + (counts.registered ?? 0) + (counts.fee_agreed ?? 0) + (counts.fee_selected ?? 0)

  const hasFilters = Boolean(search.trim() || stateFilter || yearFilter)
  const clearFilters = () => {
    setSearch('')
    setStateFilter('')
    setYearFilter('')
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
    setOtpVerified(Boolean(row.guardian_phone_verified_at))
    setComment('')
    setFeeStructureId(action === 'agree_fee' ? (row.fee_structure_id ?? '') : '')
    setRollNumber('')
    setAcademicYear(new Date().getFullYear() + '-' + String(new Date().getFullYear() + 1).slice(-2))
  }

  const confirmDisabled =
    actAdmission.isPending || enrolAdmission.isPending ||
    (dialog.action === 'agree_fee' && !feeStructureId) ||
    (dialog.action === 'enrol' && !rollNumber.trim()) ||
    (dialog.action === 'reject' && !comment.trim()) ||
    (dialog.action === 'approve' && (approvalReadiness.isFetching || !otpSatisfied))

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

      <Reveal delay={0.02}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
          <StatPill icon={<Users size={18} />} label="Total Applications" value={countsAdmissions.length} color="#0d9488" border={border} headerBg={headerBg} isDark={isDark} plainValue />
          <StatPill icon={<Clock size={18} />} label="In Progress" value={inProgressCount} color="#f59e0b" border={border} headerBg={headerBg} isDark={isDark} />
          <StatPill icon={<CheckCircle2 size={18} />} label="Enrolled" value={counts.student ?? 0} color="#10b981" border={border} headerBg={headerBg} isDark={isDark} />
        </Box>
      </Reveal>

      {/* Filters: search + state dropdown (faculty Student Directory pattern) */}
      <Reveal delay={0.04}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search by student, guardian, phone, email, city, application or admission number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 280 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={() => setSearch('')}
                        aria-label="Clear search"
                        sx={{ p: 0.5, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                      >
                        <X size={14} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                  sx: { borderRadius: 2, fontSize: '0.85rem' },
                },
              }}
            />
            <TextField
              select
              size="small"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 170 } }}
              slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">All Years</MenuItem>
              {termYears.map((y) => (
                <MenuItem key={y} value={y}>{y}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 180 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Filter size={15} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  sx: { borderRadius: 2, fontSize: '0.85rem' },
                },
                select: { displayEmpty: true },
              }}
            >
              <MenuItem value="">All States ({countsAdmissions.length})</MenuItem>
              {Object.entries(STATE_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label} ({counts[value] ?? 0})
                </MenuItem>
              ))}
            </TextField>
            {debouncedSearch && (
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                {filtered.length} result{filtered.length === 1 ? '' : 's'} for “{debouncedSearch}”
              </Typography>
            )}
          </Box>
        </Card>
      </Reveal>

      {/* The list — the primary work on this screen */}
      <Reveal delay={0.08}>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', mb: 2 }}>
          <TableContainer
            sx={{
              overflowX: 'auto',
              overflowY: 'auto',
              maxHeight: 'calc(100vh - 380px)',
              '& .MuiTableCell-head': { position: 'sticky', top: 0, zIndex: 1, backgroundColor: headerBg },
            }}
          >
            <Table size="small" sx={{ minWidth: 720, tableLayout: 'fixed', '& .MuiTableCell-root': { px: 1 } }}>
              <colgroup>
                <col style={{ width: 118 }} />
                <col style={{ width: 90 }} />
                <col style={{ width: 100 }} />
                <col style={{ width: 60 }} />
                <col style={{ width: 112 }} />
                <col style={{ width: 160 }} />
                <col style={{ width: 160 }} />
              </colgroup>
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell sx={HEAD_CELL_SX}>Student</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Admission</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Guardian</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Section</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>State</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Progress</TableCell>
                  <TableCell align="right" sx={{ ...HEAD_CELL_SX, position: 'sticky', right: 0, bgcolor: headerBg, zIndex: 2 }}>Next step</TableCell>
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
                {filtered.map((row) => {
                  const pct = row.onboarding_progress ?? 0
                  return (
                  <TableRow
                    key={row.id}
                    hover
                    onClick={() => navigate(`/dashboard/academic/admissions/${row.id}/entry`)}
                    sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 'none' }, transition: 'background-color 0.15s ease' }}
                  >
                    {/* Student — faculty directory cell: initials avatar + name + application no */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar
                          sx={{
                            width: 36, height: 36,
                            bgcolor: isDark ? alpha('#0d9488', 0.15) : alpha('#0d9488', 0.1),
                            color: '#0d9488',
                            border: `1px solid ${isDark ? alpha('#0d9488', 0.3) : alpha('#0d9488', 0.2)}`,
                            fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.02em',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                          }}
                        >
                          {getInitials(row.student_name)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" noWrap title={row.student_name} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>
                            {row.student_name}
                          </Typography>
                          <Typography variant="caption" noWrap sx={{ color: 'text.secondary', fontWeight: 400, fontSize: '0.74rem', display: 'block' }}>
                            {row.application_no}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Admission number — faculty roll-number pill */}
                    <TableCell sx={{ py: 1.5 }}>
                      {row.admission_no ? (
                        <Box
                          sx={{
                            display: 'inline-flex', alignItems: 'center', fontFamily: 'monospace',
                            fontWeight: 600, fontSize: '0.78rem', color: 'text.primary',
                            bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                            px: 1.1, py: 0.45, borderRadius: 1.5, border: '1px solid', borderColor: border,
                          }}
                        >
                          {row.admission_no}
                        </Box>
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>
                      )}
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" noWrap title={row.guardian_name ?? undefined} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>
                        {row.guardian_name ?? '—'}
                      </Typography>
                      {row.guardian_phone && (
                        <Typography variant="caption" noWrap sx={{ color: 'text.secondary', fontWeight: 400, fontSize: '0.74rem', display: 'block' }}>
                          {row.guardian_phone}
                        </Typography>
                      )}
                      {row.guardian_phone_verified_at && (
                        <Chip
                          icon={<CheckCircle2 size={11} />}
                          label="OTP Verified"
                          color="success"
                          size="small"
                          sx={{ height: 18, fontSize: '0.62rem', mt: 0.3, '& .MuiChip-label': { px: 0.6 } }}
                        />
                      )}
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip
                        label={sectionName(row.section_id)}
                        size="small"
                        sx={{
                          height: 24, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5,
                          bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                          color: 'text.secondary', border: `1px solid ${border}`, maxWidth: 150,
                          '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
                        }}
                      />
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip
                        size="small"
                        label={STATE_LABELS[row.state] ?? row.state}
                        color={STATE_COLORS[row.state] ?? 'default'}
                      />
                    </TableCell>
                    {/* Overall progress — faculty attendance ring + tier chip */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box
                        sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
                        title={row.onboarding_tabs
                          ? Object.entries(row.onboarding_tabs).map(([k, v]) => `${v ? '✓' : '○'} ${k}`).join(' · ')
                          : undefined}
                      >
                        <CircleProgress
                          value={pct}
                          maxValue={100}
                          size={34}
                          strokeWidth={3.5}
                          trackColor={isDark ? 'rgba(255, 255, 255, 0.2)' : '#e2e8f0'}
                          useGradient
                          gradientColors={
                            pct >= 80 ? ['#10b981', '#059669']
                              : pct >= 65 ? ['#f59e0b', '#d97706']
                              : ['#ef4444', '#dc2626']
                          }
                        />
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 800, color: progressTierColor(pct), fontSize: '0.86rem', lineHeight: 1.1 }}>
                            {pct}%
                          </Typography>
                          <Box sx={{ mt: 0.25 }}>
                            <Chip
                              label={progressTierLabel(pct)}
                              size="small"
                              sx={{
                                height: 17, fontSize: '0.63rem', fontWeight: 600, px: 0.1,
                                bgcolor: alpha(progressTierColor(pct), 0.1),
                                color: progressTierColor(pct), border: 'none',
                              }}
                            />
                          </Box>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell align="right" sx={{ py: 1.5, whiteSpace: 'nowrap', position: 'sticky', right: 0, bgcolor: 'background.paper', zIndex: 1, boxShadow: '-8px 0 12px -8px rgba(0,0,0,0.18)' }}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                        {rowPrimary(row.state) && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="primary"
                            sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', fontWeight: 650 }}
                            startIcon={actionIcon(rowPrimary(row.state)!.action)}
                            onClick={(e) => { e.stopPropagation(); openAction(row, rowPrimary(row.state)!.action, rowPrimary(row.state)!.label) }}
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
                              sx={{ width: 32, height: 32, borderRadius: 1.75, border: `1px solid ${border}` }}
                              onClick={(e) => { e.stopPropagation(); openAction(row, rowDestructive(row.state)!.action, rowDestructive(row.state)!.label) }}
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
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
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
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Proposed roll number (from this section&apos;s series)
                  </Typography>
                  {rollSuggestion.isFetching && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>Checking the roll series…</Typography>
                  )}
                  {rollSuggestion.data?.configured && rollSuggestion.data.suggested_roll_number && (
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                      <Chip
                        label={rollSuggestion.data.suggested_roll_number}
                        color={rollSuggestion.data.collision ? 'error' : 'primary'}
                        variant="outlined"
                        sx={{ fontFamily: 'monospace' }}
                      />
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={rollSuggestion.data.collision}
                        onClick={() => setRollNumber(rollSuggestion.data?.suggested_roll_number ?? '')}
                      >
                        Use this number
                      </Button>
                    </Stack>
                  )}
                  {rollSuggestion.data && !rollSuggestion.data.configured && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      No roll series for this section yet. Configure one in Structure → Numbering,
                      or enter a roll number manually.
                    </Typography>
                  )}
                  {rollSuggestion.data?.collision && (
                    <Alert severity="warning" sx={{ mt: 1 }}>{rollSuggestion.data.message}</Alert>
                  )}
                  {rollSuggestion.isError && (
                    <Alert severity="info" sx={{ mt: 1 }}>
                      Could not load a proposal — enter a roll number manually.
                    </Alert>
                  )}
                </Box>
                <TextField
                  label="Roll number"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  size="small"
                  required
                  helperText={rollSuggestion.data?.message ?? 'Unique roll number for this student in the section'}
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
            {dialog.action === 'approve' && dialog.row && (
              <Stack spacing={1.5}>
                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
                  <Grid container spacing={1}>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Student</Typography>
                      <Typography variant="body2" fontWeight={600}>{dialog.row.student_name}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Parent / Guardian</Typography>
                      <Typography variant="body2" fontWeight={600}>{dialog.row.guardian_name ?? '—'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Registered mobile (WhatsApp)</Typography>
                      <Typography variant="body2">{dialog.row.guardian_phone ?? 'Not recorded'}</Typography>
                    </Grid>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <Typography variant="caption" color="text.secondary">Admission status</Typography>
                      <Box sx={{ mt: 0.3 }}>
                        <Chip size="small" label={STATE_LABELS[dialog.row.state] ?? dialog.row.state} color={STATE_COLORS[dialog.row.state] ?? 'default'} />
                      </Box>
                    </Grid>
                  </Grid>
                </Box>

                {whatsappStatus.data && (
                  <Alert severity={whatsappStatus.data.enabled && whatsappStatus.data.session_status === 'ready' ? 'success' : 'warning'}>
                    WhatsApp messaging: {whatsappStatus.data.message ?? whatsappStatus.data.session_status ?? 'status unavailable'}
                  </Alert>
                )}
                {!dialog.row.guardian_phone && (
                  <Alert severity="error">
                    No guardian phone is recorded on this admission. Add the parent/guardian mobile number before approval.
                  </Alert>
                )}
                {otpRequired && !otpSatisfied && dialog.row.guardian_phone && (
                  <Alert severity="warning">
                    Guardian WhatsApp OTP verification is required before this admission can be approved.
                  </Alert>
                )}
                {approvalReadiness.isFetching && (
                  <Typography variant="body2" color="text.secondary">Checking verification requirements…</Typography>
                )}

                <GuardianOtpVerification
                  key={dialog.row.id}
                  admissionId={dialog.row.id}
                  phone={dialog.row.guardian_phone}
                  parentName={dialog.row.guardian_name ?? undefined}
                  studentName={dialog.row.student_name}
                  verifiedAt={dialog.row.guardian_phone_verified_at ?? null}
                  serviceStatus={
                    whatsappStatus.data?.enabled
                      ? `Gateway session: ${whatsappStatus.data.session_status ?? 'unknown'}`
                      : null
                  }
                  notify={(message, severity) => setSnack({ message, severity })}
                  onVerifiedChange={setOtpVerified}
                />
              </Stack>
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
