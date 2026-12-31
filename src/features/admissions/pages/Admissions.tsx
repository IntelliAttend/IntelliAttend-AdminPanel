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
  Alert,
  alpha,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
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
  CircleSlash,
  Clock,
  FilePlus2,
  Filter,
  GraduationCap,
  Info,
  RefreshCw,
  Wallet,
  AlertCircle,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { TableSkeleton } from '@shared/components/CardSkeleton'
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
import { useFeeCollectionBoard, useFeeStructures } from '../../fees/hooks/useFees'
import ProgressDial from '@shared/components/ProgressDial'
import { formatCurrency } from '@shared/utils/currency'
import { useSections } from '@hooks/useApi'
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


/** Faculty table header cell style (Student Directory). */
const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75,
} as const

interface StatPillProps {
  icon: React.ReactNode
  label: string
  value: number | string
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
  const [detailsRow, setDetailsRow] = useState<AdmissionRow | null>(null)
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

  const [yearFilter, setYearFilter] = useState('')
  // Search runs server-side (debounced) over every collected detail, so it
  // finds admissions beyond the first loaded page. The counts query stays
  // unsearched so the stat pills always show institution totals.
  const { data: _admissionsRaw = { items: [], total: 0, state_counts: {} }, isLoading, refetch, isFetching } = useAdmissions({
    ...(yearFilter ? { academic_year: yearFilter } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  })
  const { data: _countsAdmissionsRaw = { items: [], total: 0, state_counts: {} } } = useAdmissions(
    yearFilter ? { academic_year: yearFilter } : undefined,
  )
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: sections = [] } = useSections()
  const { data: terms = [] } = useTerms()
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

  const admissions = _admissionsRaw.items
  const countsAdmissions = _countsAdmissionsRaw.items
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

  const sectionName = (sectionId: string | null | undefined) =>
    sections.find((s) => s.id === sectionId)?.name ?? sectionId ?? '—'

  // Fee amounts already collected from each candidate — shared cached board
  // query with the Fees screen, so no extra request when navigating here.
  const { data: feeBoard } = useFeeCollectionBoard()
  const feeByAdmission = useMemo(() => {
    const map: Record<string, { agreed: number; paid: number; due: number; class_level?: string | null }> = {}
    for (const s of feeBoard?.students ?? []) {
      const ctx = feeBoard?.student_context?.[s.student_id]
      const key = ctx?.admission_no || s.student_id
      map[key] = { agreed: s.agreed, paid: s.paid, due: s.due, class_level: ctx?.class_level }
    }
    return map
  }, [feeBoard])
  const feeFor = (row: AdmissionRow) => feeByAdmission[row.admission_no || ''] ?? null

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

  const enrolYearOptions = useMemo(
    () => Array.from(new Set([academicYear, ...termYears].filter(Boolean))),
    [academicYear, termYears],
  )

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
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
          <StatPill icon={<Wallet size={18} />} label="Fees collected" value={formatCurrency(Number(feeBoard?.totals?.paid ?? 0))} color="#0d9488" border={border} headerBg={headerBg} isDark={isDark} />
          <StatPill icon={<AlertCircle size={18} />} label="Outstanding" value={formatCurrency(Number(feeBoard?.totals?.due ?? 0))} color="#ef4444" border={border} headerBg={headerBg} isDark={isDark} />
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
      <Reveal delay={0.08} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <TableContainer
            sx={{
              flex: 1, overflowX: 'auto',
              '& .MuiTableCell-head': { position: 'sticky', top: 0, zIndex: 1, backgroundColor: headerBg },
            }}
          >
            <Table size="small" sx={{ minWidth: 940, tableLayout: 'fixed', '& .MuiTableCell-root': { px: 1 } }}>
              <colgroup>
                <col style={{ width: 70 }} />
                <col style={{ width: 105 }} />
                <col style={{ width: 170 }} />
                <col style={{ width: 105 }} />
                <col style={{ width: 220 }} />
                <col style={{ width: 110 }} />
                <col style={{ width: 160 }} />
              </colgroup>
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell sx={HEAD_CELL_SX}>Profile</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Admission</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Name</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Section</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Amount paid</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>State</TableCell>
                  <TableCell align="right" sx={{ ...HEAD_CELL_SX, position: 'sticky', right: 0, bgcolor: headerBg, zIndex: 2 }}>Next step</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ p: 0 }}>
                      <TableSkeleton rows={5} columns={7} />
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
                  const fee = feeFor(row)
                  return (
                  <TableRow
                    key={row.id}
                    hover
                    onClick={() => navigate(`/dashboard/academic/admissions/${row.id}/entry`)}
                    sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 'none' }, transition: 'background-color 0.15s ease' }}
                  >
                    {/* 1. Student profile */}
                    <TableCell sx={{ py: 1.5 }}>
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
                    </TableCell>

                    {/* 2. Admission number — faculty roll-number pill */}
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

                    {/* 3. Full name + guardian relation */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" noWrap title={row.full_name || row.student_name} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>
                        {row.full_name || row.student_name}
                      </Typography>
                      {row.guardian_name && (
                        <Typography variant="caption" noWrap title={row.guardian_name} sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }}>
                          {row.guardian_relation ? `${row.guardian_relation}: ` : ''}{row.guardian_name}
                        </Typography>
                      )}
                    </TableCell>

                    {/* 4. Section */}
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

                    {/* 5. Amount paid with % ring */}
                    <TableCell sx={{ py: 1.5 }}>
                      <ProgressDial
                        value={Number(fee?.paid ?? 0)} max={Number(fee?.agreed ?? 0)} label={formatCurrency(Number(fee?.paid ?? 0))}
                        hint={Number(fee?.due ?? 0) > 0 ? `Due ${formatCurrency(Number(fee?.due ?? 0))}` : 'Fully paid'}
                      />
                    </TableCell>

                    {/* 6. State */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip
                        size="small"
                        label={STATE_LABELS[row.state] ?? row.state}
                        color={STATE_COLORS[row.state] ?? 'default'}
                      />
                    </TableCell>
                    <TableCell align="right" sx={{ py: 1.5, whiteSpace: 'nowrap', position: 'sticky', right: 0, bgcolor: 'background.paper', zIndex: 1, boxShadow: '-8px 0 12px -8px rgba(0,0,0,0.18)' }}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                        <Tooltip title="View details">
                          <IconButton size="small" aria-label="View details" onClick={(e) => { e.stopPropagation(); setDetailsRow(row) }}>
                            <Info size={16} />
                          </IconButton>
                        </Tooltip>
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


      {/* the workflow action */}
      <Dialog
        open={dialog.open}
        onClose={() => setDialog(EMPTY_DIALOG)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, border: '1px solid', borderColor: border, boxShadow: 'none' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, bgcolor: headerBg }}>{dialog.label}</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {dialog.row?.full_name || dialog.row?.student_name} · {dialog.row?.admission_no || dialog.row?.application_no}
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
        <DialogActions sx={{ px: 2, pb: 1.5 }}>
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

      {/* Candidate details — horizontally scrollable with pinned actions */}
      <Dialog
        open={Boolean(detailsRow)}
        onClose={() => setDetailsRow(null)}
        maxWidth="lg"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, border: '1px solid', borderColor: border, boxShadow: 'none' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, bgcolor: headerBg }}>
          Details · {detailsRow?.full_name || detailsRow?.student_name}
        </DialogTitle>
        <DialogContent dividers>
          {detailsRow && (() => {
            const fee = feeFor(detailsRow)
            const course = feeFor(detailsRow)?.class_level || '—'
            const info: Array<[string, string]> = [
              ['Application no', detailsRow.application_no ?? '—'],
              ['Course / Class', course],
              ['Academic year', detailsRow.academic_year ?? '—'],
              ['Date of joining', detailsRow.date_of_joining ?? '—'],
              ['Guardian relation', detailsRow.guardian_relation ?? '—'],
              ['Guardian email', detailsRow.guardian_email ?? '—'],
              ['Guardian occupation', detailsRow.guardian_occupation ?? '—'],
              ['Address', [detailsRow.address, detailsRow.city, detailsRow.state_name, detailsRow.pincode].filter(Boolean).join(', ') || '—'],
              ['Fee agreed / paid / due', fee ? `${formatCurrency(fee.agreed)} / ${formatCurrency(fee.paid)} / ${formatCurrency(fee.due)}` : '—'],
            ]
            return (
              <Stack spacing={2}>
                <Box sx={{ p: 2, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: headerBg, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 1.25 }}>
                  {info.map(([label, value]) => (
                    <Box key={label}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, fontSize: '0.68rem' }}>
                        {label}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{value}</Typography>
                    </Box>
                  ))}
                </Box>
                <TableContainer sx={{ overflowX: 'auto' }}>
                  <Table size="small" sx={{
                    minWidth: 1260, tableLayout: 'fixed',
                    '& .MuiTableCell-root': { px: 1 },
                    '& .MuiTableCell-body': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                  }}>
                    <colgroup>
                      <col style={{ width: 60 }} /><col style={{ width: 105 }} /><col style={{ width: 170 }} />
                      <col style={{ width: 105 }} /><col style={{ width: 130 }} /><col style={{ width: 210 }} />
                      <col style={{ width: 220 }} /><col style={{ width: 110 }} /><col style={{ width: 150 }} />
                    </colgroup>
                    <TableHead sx={{ bgcolor: headerBg }}>
                      <TableRow>
                        <TableCell sx={HEAD_CELL_SX}>Profile</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>Admission no</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>Name</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>Section</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>Course / Class</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>Guardian</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>Amount paid</TableCell>
                        <TableCell sx={HEAD_CELL_SX}>State</TableCell>
                        <TableCell align="right" sx={{ ...HEAD_CELL_SX, position: 'sticky', right: 0, bgcolor: headerBg, zIndex: 2, boxShadow: '-8px 0 12px -10px rgba(0,0,0,0.35)' }}>
                          Actions
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      <TableRow hover>
                        <TableCell>
                          <Avatar sx={{ width: 30, height: 30, bgcolor: isDark ? alpha('#0d9488', 0.15) : alpha('#0d9488', 0.1), color: '#0d9488', fontSize: '0.7rem', fontWeight: 700 }}>
                            {getInitials(detailsRow.student_name)}
                          </Avatar>
                        </TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{detailsRow.admission_no || '—'}</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{detailsRow.full_name || detailsRow.student_name}</TableCell>
                        <TableCell>{sectionName(detailsRow.section_id)}</TableCell>
                        <TableCell>{course}</TableCell>
                        <TableCell>
                          {detailsRow.guardian_name || '—'}
                          {detailsRow.guardian_phone ? ` · ${detailsRow.guardian_phone}` : ''}
                        </TableCell>
                        <TableCell>
                          <ProgressDial
                        value={Number(fee?.paid ?? 0)} max={Number(fee?.agreed ?? 0)} label={formatCurrency(Number(fee?.paid ?? 0))}
                        hint={Number(fee?.due ?? 0) > 0 ? `Due ${formatCurrency(Number(fee?.due ?? 0))}` : 'Fully paid'}
                      />
                        </TableCell>
                        <TableCell>{STATE_LABELS[detailsRow.state] ?? detailsRow.state}</TableCell>
                        <TableCell align="right" sx={{ position: 'sticky', right: 0, bgcolor: 'background.paper', zIndex: 1, boxShadow: '-8px 0 12px -10px rgba(0,0,0,0.35)' }}>
                          <Button size="small" variant="outlined" sx={{ borderRadius: 2, textTransform: 'none', whiteSpace: 'nowrap' }} onClick={() => { setDetailsRow(null); navigate(`/dashboard/academic/admissions/${detailsRow.id}/entry`) }}>
                            Open admission
                          </Button>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
              </Stack>
            )
          })()}
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 1.5 }}><Button onClick={() => setDetailsRow(null)}>Close</Button></DialogActions>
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
