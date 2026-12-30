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
  FilePlus2,
  GraduationCap,
  Info,
  Layers,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { PageHeader } from '@features/platform/ui'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useAdmissionAction,
  useAdmissionFilterOptions,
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
import ReorderableTable, { type ReorderableTableColumn } from '@shared/components/ReorderableTable'
import { formatCurrency } from '@shared/utils/currency'
import { useSections } from '@hooks/useApi'
import { useCampuses, usePrograms, useRollSuggestion, useTerms } from '../../structure/api/useStructure'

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

/** Compact labelled select for the admissions filter bar. */
function FilterSelect({ label, value, onChange, options, minWidth = 150 }: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  minWidth?: number
}) {
  return (
    <TextField
      select
      size="small"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ minWidth: { xs: '100%', sm: minWidth } }}
      slotProps={{
        input: { sx: { borderRadius: 2, fontSize: '0.85rem' } },
        select: { displayEmpty: true, inputProps: { 'aria-label': label } },
      }}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
      ))}
    </TextField>
  )
}

const SORT_OPTIONS = [
  { value: 'newest', label: 'Order: Newest first' },
  { value: 'oldest', label: 'Order: Oldest first' },
  { value: 'name_asc', label: 'Order: Name A–Z' },
  { value: 'name_desc', label: 'Order: Name Z–A' },
  { value: 'admission_no', label: 'Order: Admission no' },
  { value: 'academic_year', label: 'Order: Academic year' },
]

const PAGE_SIZES = [25, 50, 100]

const fmtDate = (value?: string | null): string => {
  if (!value) return '—'
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const capFirst = (value?: string | null): string =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '—'

function DataText({ value, mono = false }: { value?: string | number | null; mono?: boolean }) {
  const text = value === null || value === undefined || value === '' ? '—' : String(value)
  return (
    <Typography
      variant="body2"
      noWrap
      title={text}
      sx={{
        fontSize: '0.8rem',
        fontFamily: mono ? 'monospace' : undefined,
        color: text === '—' ? 'text.disabled' : 'text.primary',
      }}
    >
      {text}
    </Typography>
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
  const [admissionTypeFilter, setAdmissionTypeFilter] = useState('')
  const [genderFilter, setGenderFilter] = useState('')
  const [sectionFilter, setSectionFilter] = useState('')
  const [classFilter, setClassFilter] = useState('')
  const [sortOrder, setSortOrder] = useState('newest')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  // Every filter, the search and the sort run server-side over the full table
  // (paginated), so the same queries serve 10 or 100,000 admissions.
  const listParams = useMemo(() => ({
    ...(yearFilter ? { academic_year: yearFilter } : {}),
    ...(admissionTypeFilter ? { admission_type: admissionTypeFilter } : {}),
    ...(genderFilter ? { gender: genderFilter } : {}),
    ...(sectionFilter ? { section_id: sectionFilter } : {}),
    ...(classFilter ? { class_level: classFilter } : {}),
    ...(stateFilter ? { state: stateFilter } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    sort: sortOrder,
    limit: pageSize,
    offset: page * pageSize,
  }), [
    yearFilter, admissionTypeFilter, genderFilter, sectionFilter, classFilter,
    stateFilter, debouncedSearch, sortOrder, pageSize, page,
  ])
  const { data: listResult, isLoading, refetch, isFetching } = useAdmissions(listParams)
  const admissions = useMemo(() => listResult?.items ?? [], [listResult])
  const total = listResult?.total ?? 0
  const stateCounts = listResult?.state_counts ?? {}
  const { data: filterOptions } = useAdmissionFilterOptions()
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: sections = [] } = useSections()
  const { data: terms = [] } = useTerms()
  const { data: campuses = [] } = useCampuses()
  const { data: programmes = [] } = usePrograms()
  const programmeList = programmes as unknown as Array<{ id: string; name?: string; code?: string }>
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
  const academicYearOptions = useMemo(
    () => Array.from(new Set([...(filterOptions?.academic_years ?? []), ...termYears])).sort().reverse(),
    [filterOptions, termYears],
  )
  const admissionTypeOptions = filterOptions?.admission_types ?? []
  const genderOptions = filterOptions?.genders ?? ['Male', 'Female', 'Other']
  const classOptions = filterOptions?.class_levels ?? []
  const sectionOptions = useMemo(
    () => (filterOptions?.sections?.length
      ? filterOptions.sections
      : sections.map((s) => ({ id: s.id, name: s.name, class_level: null as string | null }))),
    [filterOptions, sections],
  )
  const stateOptions = useMemo(() => {
    const statesTotal = Object.values(stateCounts).reduce((sum, n) => sum + n, 0)
    return [
      { value: '', label: `All States (${statesTotal})` },
      ...Object.entries(STATE_LABELS).map(([value, label]) => ({
        value, label: `${label} (${stateCounts[value] ?? 0})`,
      })),
    ]
  }, [stateCounts])

  const hasFilters = Boolean(
    search.trim() || stateFilter || yearFilter || admissionTypeFilter ||
    genderFilter || sectionFilter || classFilter,
  )
  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setStateFilter('')
    setYearFilter('')
    setAdmissionTypeFilter('')
    setGenderFilter('')
    setSectionFilter('')
    setClassFilter('')
    setSortOrder('newest')
    setPage(0)
  }

  const sectionName = (sectionId: string | null | undefined) =>
    sectionOptions.find((s) => s.id === sectionId)?.name
    ?? sections.find((s) => s.id === sectionId)?.name
    ?? sectionId ?? '—'
  const campusName = (campusId: string | null | undefined) =>
    campusId ? campuses.find((c) => c.id === campusId)?.name ?? campusId : '—'
  const programmeName = (programmeId: string | null | undefined) => {
    if (!programmeId) return '—'
    const found = programmeList.find((p) => p.id === programmeId)
    return found?.name ?? found?.code ?? programmeId
  }
  const feeStructureName = (structureId: string | null | undefined) => {
    if (!structureId) return '—'
    return feeStructures.find((s) => s.id === structureId)?.name ?? structureId
  }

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

  const sectionChipSx = {
    height: 24, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5,
    bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
    color: 'text.secondary', border: `1px solid ${border}`, maxWidth: 150,
    '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
  } as const

  const dataColumns: ReorderableTableColumn<AdmissionRow>[] = [
    {
      id: 'admission_no', label: 'Admission', width: 110,
      render: (row) => row.admission_no ? (
        <Box sx={{
          display: 'inline-flex', alignItems: 'center', fontFamily: 'monospace',
          fontWeight: 600, fontSize: '0.78rem', color: 'text.primary',
          bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
          px: 1.1, py: 0.45, borderRadius: 1.5, border: '1px solid', borderColor: border,
        }}>
          {row.admission_no}
        </Box>
      ) : <DataText value={null} />,
    },
    { id: 'application_no', label: 'Application', width: 115, render: (row) => <DataText value={row.application_no} mono /> },
    {
      id: 'name', label: 'Name', width: 200,
      render: (row) => (
        <>
          <Typography variant="body2" noWrap title={row.full_name || row.student_name} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>
            {row.full_name || row.student_name}
          </Typography>
          {row.house_name && (
            <Typography variant="caption" noWrap title={row.house_name} sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }}>
              {row.house_name}
            </Typography>
          )}
        </>
      ),
    },
    {
      id: 'gender', label: 'Gender', width: 85,
      render: (row) => (
        <Typography variant="body2" noWrap sx={{ fontSize: '0.8rem', fontWeight: 600 }}>
          {capFirst(row.gender)}
        </Typography>
      ),
    },
    { id: 'dob', label: 'DOB', width: 105, render: (row) => <DataText value={fmtDate(row.dob)} /> },
    { id: 'class_level', label: 'Class', width: 110, render: (row) => <DataText value={row.class_level} /> },
    {
      id: 'section', label: 'Section', width: 130,
      render: (row) => <Chip label={sectionName(row.section_id)} size="small" sx={sectionChipSx} />,
    },
    { id: 'academic_year', label: 'Academic year', width: 125, render: (row) => <DataText value={row.academic_year} /> },
    { id: 'admission_type', label: 'Admission type', width: 155, render: (row) => <DataText value={row.admission_type} /> },
    { id: 'category_quota', label: 'Category / quota', width: 140, render: (row) => <DataText value={[row.category, row.quota].filter(Boolean).join(' / ')} /> },
    { id: 'roll_number', label: 'Roll no', width: 95, render: (row) => <DataText value={row.roll_number} mono /> },
    { id: 'campus', label: 'Campus', width: 120, render: (row) => <DataText value={campusName(row.campus_id)} /> },
    { id: 'programme', label: 'Programme', width: 150, render: (row) => <DataText value={programmeName(row.programme_id)} /> },
    { id: 'fee_structure', label: 'Fee structure', width: 150, render: (row) => <DataText value={feeStructureName(row.fee_structure_id)} /> },
    {
      id: 'guardian', label: 'Guardian', width: 190,
      render: (row) => (
        <>
          <DataText value={row.guardian_name} />
          {row.guardian_relation && (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
              {row.guardian_relation}
            </Typography>
          )}
        </>
      ),
    },
    { id: 'guardian_phone', label: 'Guardian phone', width: 135, render: (row) => <DataText value={row.guardian_phone} /> },
    { id: 'guardian_email', label: 'Guardian email', width: 190, render: (row) => <DataText value={row.guardian_email} /> },
    { id: 'student_mobile', label: 'Student mobile', width: 135, render: (row) => <DataText value={row.student_mobile} /> },
    { id: 'student_email', label: 'Student email', width: 190, render: (row) => <DataText value={row.student_email} /> },
    { id: 'city_state', label: 'City / state', width: 150, render: (row) => <DataText value={[row.city, row.state_name].filter(Boolean).join(', ')} /> },
    { id: 'previous_school', label: 'Previous school', width: 180, render: (row) => <DataText value={row.previous_school} /> },
    { id: 'date_of_joining', label: 'Date of joining', width: 115, render: (row) => <DataText value={fmtDate(row.date_of_joining)} /> },
    { id: 'admission_date', label: 'Admission date', width: 115, render: (row) => <DataText value={fmtDate(row.admission_date)} /> },
    { id: 'source', label: 'Source', width: 120, render: (row) => <DataText value={row.source} /> },
    { id: 'counsellor', label: 'Counsellor', width: 130, render: (row) => <DataText value={row.counsellor} /> },
    { id: 'onboarding', label: 'Onboarding', width: 100, render: (row) => <DataText value={row.onboarding_progress != null ? `${row.onboarding_progress}%` : null} /> },
    {
      id: 'amount_paid', label: 'Amount paid', width: 170,
      render: (row) => {
        const fee = feeFor(row)
        return (
          <ProgressDial
            value={Number(fee?.paid ?? 0)} max={Number(fee?.agreed ?? 0)} label={formatCurrency(Number(fee?.paid ?? 0))}
            hint={Number(fee?.due ?? 0) > 0 ? `Due ${formatCurrency(Number(fee?.due ?? 0))}` : 'Fully paid'}
          />
        )
      },
    },
    {
      id: 'state', label: 'State', width: 110,
      render: (row) => (
        <Chip size="small" label={STATE_LABELS[row.state] ?? row.state} color={STATE_COLORS[row.state] ?? 'default'} />
      ),
    },
  ]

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
                startIcon={<Layers size={16} />}
                onClick={() => navigate('/dashboard/academic/admissions/section-allotment')}
              >
                Section allotment
              </Button>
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

      {/* Filters — every control runs in SQL; option lists come from live data */}
      <Reveal delay={0.04}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search by student, guardian, phone, email, city, application or admission number..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0) }}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 260 } }}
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
                        onClick={() => { setSearch(''); setPage(0) }}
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
            <FilterSelect
              label="Academic batch"
              value={yearFilter}
              onChange={(value) => { setYearFilter(value); setPage(0) }}
              options={[{ value: '', label: 'All Batches' }, ...academicYearOptions.map((y) => ({ value: y, label: y }))]}
              minWidth={140}
            />
            <FilterSelect
              label="Admission type"
              value={admissionTypeFilter}
              onChange={(value) => { setAdmissionTypeFilter(value); setPage(0) }}
              options={[{ value: '', label: 'All Admission Types' }, ...admissionTypeOptions.map((t) => ({ value: t, label: t }))]}
              minWidth={185}
            />
            <FilterSelect
              label="Gender"
              value={genderFilter}
              onChange={(value) => { setGenderFilter(value); setPage(0) }}
              options={[{ value: '', label: 'All Genders' }, ...genderOptions.map((g) => ({ value: g, label: g }))]}
              minWidth={125}
            />
            <FilterSelect
              label="Class"
              value={classFilter}
              onChange={(value) => { setClassFilter(value); setPage(0) }}
              options={[{ value: '', label: 'All Classes' }, ...classOptions.map((c) => ({ value: c, label: c }))]}
              minWidth={135}
            />
            <FilterSelect
              label="Section"
              value={sectionFilter}
              onChange={(value) => { setSectionFilter(value); setPage(0) }}
              options={[{ value: '', label: 'All Sections' }, ...sectionOptions.map((s) => ({ value: s.id, label: s.name }))]}
              minWidth={150}
            />
            <FilterSelect
              label="Admission state"
              value={stateFilter}
              onChange={(value) => { setStateFilter(value); setPage(0) }}
              options={stateOptions}
              minWidth={160}
            />
            <FilterSelect
              label="Sort order"
              value={sortOrder}
              onChange={(value) => { setSortOrder(value || 'newest'); setPage(0) }}
              options={SORT_OPTIONS}
              minWidth={190}
            />
            {hasFilters && (
              <Button size="small" variant="text" startIcon={<X size={14} />} onClick={clearFilters}>
                Clear
              </Button>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', whiteSpace: 'nowrap', fontWeight: 600 }}>
              {isFetching ? 'Updating…' : `${total} result${total === 1 ? '' : 's'}`}
            </Typography>
          </Box>
        </Card>
      </Reveal>

      {/* The list — the primary work on this screen */}
      <Reveal delay={0.08} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <ReorderableTable<AdmissionRow>
          columns={dataColumns}
          rows={admissions}
          rowKey={(row) => row.id}
          storageKey="ia_admissions_column_order"
          hint="Drag column headings to reorder · Swipe or scroll left / right for every detail"
          loading={isLoading}
          loadingRows={5}
          onRowClick={(row) => navigate(`/dashboard/academic/admissions/${row.id}/entry`)}
          leading={{
            width: 60,
            header: 'Profile',
            render: (row) => (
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
            ),
          }}
          trailing={{
            width: 215,
            header: 'Next step',
            render: (row) => (
              <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                <Tooltip title="View details">
                  <IconButton size="small" aria-label="View details" onClick={(e) => { e.stopPropagation(); setDetailsRow(row) }}>
                    <Info size={16} />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Edit admission">
                  <IconButton
                    size="small"
                    aria-label="Edit admission"
                    onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/academic/admissions/edit/${row.id}`) }}
                  >
                    <SlidersHorizontal size={16} />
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
            ),
          }}
          empty={(
            <Stack alignItems="center" spacing={1.5} sx={{ py: 4 }}>
              <Typography variant="body2" color="text.secondary">
                {hasFilters
                  ? 'No admissions match your search or filters.'
                  : 'No admissions yet.'}
              </Typography>
              {hasFilters ? (
                <Button size="small" variant="outlined" onClick={clearFilters}>Clear filters</Button>
              ) : (
                <Button size="small" variant="outlined" startIcon={<FilePlus2 size={15} />} onClick={() => navigate('/dashboard/academic/admissions/new')}>
                  New admission
                </Button>
              )}
            </Stack>
          )}
          footer={(
            <Box sx={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: 1.5, px: 2, py: 1.25, borderTop: '1px solid', borderColor: border, flexWrap: 'wrap',
            }}>
              <Typography variant="caption" color="text.secondary">
                {total === 0
                  ? 'No results'
                  : `Showing ${page * pageSize + 1}–${Math.min(total, (page + 1) * pageSize)} of ${total}`}
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <TextField
                  select
                  size="small"
                  value={String(pageSize)}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
                  sx={{ minWidth: 105 }}
                  slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.8rem' } }, select: { displayEmpty: true } }}
                >
                  {PAGE_SIZES.map((size) => (
                    <MenuItem key={size} value={String(size)}>{size} / page</MenuItem>
                  ))}
                </TextField>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={page === 0 || isFetching}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  sx={{ textTransform: 'none', borderRadius: 2 }}
                >
                  Previous
                </Button>
                <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                  Page {page + 1} of {Math.max(1, Math.ceil(total / pageSize))}
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={(page + 1) * pageSize >= total || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  sx={{ textTransform: 'none', borderRadius: 2 }}
                >
                  Next
                </Button>
              </Stack>
            </Box>
          )}
        />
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
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button size="small" variant="outlined" startIcon={<SlidersHorizontal size={14} />} sx={{ borderRadius: 2, textTransform: 'none', whiteSpace: 'nowrap' }} onClick={() => { setDetailsRow(null); navigate(`/dashboard/academic/admissions/edit/${detailsRow.id}`) }}>
                              Edit admission
                            </Button>
                            <Button size="small" variant="outlined" sx={{ borderRadius: 2, textTransform: 'none', whiteSpace: 'nowrap' }} onClick={() => { setDetailsRow(null); navigate(`/dashboard/academic/admissions/${detailsRow.id}/entry`) }}>
                              Open admission
                            </Button>
                          </Stack>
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
