/**
 * Edit admission — a dedicated workspace for changing an existing admission
 * (including enrolled students): admission numbers, course / class / section /
 * year, hostel / transport setup and other details.
 */
import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  alpha,
  Autocomplete,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Grid,
  InputAdornment,
  MenuItem,
  Skeleton,
  Snackbar,
  Stack,
  Switch,
  TextField,
  Typography,
  useTheme,
} from '@mui/material'
import {
  ArrowLeft,
  BedDouble,
  BookOpen,
  Bus,
  CalendarDays,
  Check,
  Coffee,
  GraduationCap,
  Home,
  MapPin,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@features/platform/ui'
import { Reveal } from '@shared/components/Reveal'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { useSections, useSettings } from '@hooks/useApi'
import { useCampuses, usePrograms, useTerms } from '../../structure/api/useStructure'
import { useFeeStructures } from '../../fees/hooks/useFees'
import ReorderableTable, { type ReorderableTableColumn } from '@shared/components/ReorderableTable'
import { STATE_COLORS } from '../constants'
import {
  useAdmission,
  useAdmissionSubjects,
  useAdmissions,
  useCustomizeAdmission,
  type AdmissionCustomizePayload,
  type AdmissionDetail,
  type AdmissionOfficeUsePatch,
  type AdmissionRow,
} from '../hooks/useAdmissions'

const SERVICES_FALLBACK = ['DayScholar', 'Residential', 'Semi-Residential', 'Transport']
const TYPES_FALLBACK = ['Regular', 'Transfer / Migration', 'Re-admission']
const QUOTAS_FALLBACK = ['General', 'OBC', 'SC', 'ST', 'EWS']

interface CustomizeForm {
  admission_no: string
  roll_number: string
  admission_date: string
  date_of_joining: string
  academic_year: string
  class_level: string
  programme_id: string
  section_id: string
  term_id: string
  campus_id: string
  admission_type: string
  category: string
  quota: string
  branch: string
  study_session: string
  fee_structure_id: string
  hostel_allotted: boolean
  transport_allotted: boolean
  bus_route: string
  stage: string
}

type TextKey =
  | 'admission_no'
  | 'roll_number'
  | 'admission_date'
  | 'date_of_joining'
  | 'academic_year'
  | 'class_level'
  | 'programme_id'
  | 'section_id'
  | 'term_id'
  | 'campus_id'
  | 'admission_type'
  | 'category'
  | 'quota'
  | 'branch'
  | 'study_session'
  | 'fee_structure_id'

const TEXT_KEYS: TextKey[] = [
  'admission_no', 'roll_number', 'admission_date', 'date_of_joining',
  'academic_year', 'class_level', 'programme_id', 'section_id', 'term_id',
  'campus_id', 'admission_type', 'category', 'quota', 'branch',
  'study_session', 'fee_structure_id',
]

const toForm = (admission: AdmissionDetail): CustomizeForm => ({
  admission_no: admission.admission_no ?? '',
  roll_number: admission.roll_number ?? '',
  admission_date: admission.admission_date ?? '',
  date_of_joining: admission.date_of_joining ?? '',
  academic_year: admission.academic_year ?? '',
  class_level: admission.class_level ?? '',
  programme_id: admission.programme_id ?? '',
  section_id: admission.section_id ?? '',
  term_id: admission.term_id ?? '',
  campus_id: admission.campus_id ?? '',
  admission_type: admission.admission_type ?? '',
  category: admission.category ?? '',
  quota: admission.quota ?? '',
  branch: admission.branch ?? '',
  study_session: admission.study_session ?? '',
  fee_structure_id: admission.fee_structure_id ?? '',
  hostel_allotted: Boolean(admission.office_use?.hostel_allotted),
  transport_allotted: Boolean(admission.office_use?.transport_allotted),
  bus_route: admission.office_use?.bus_route ?? '',
  stage: admission.office_use?.stage ?? '',
})

function buildPayload(form: CustomizeForm, baseline: CustomizeForm): AdmissionCustomizePayload {
  const payload: Record<string, unknown> = {}
  for (const key of TEXT_KEYS) {
    const value = form[key].trim()
    if (value !== baseline[key].trim()) payload[key] = value || null
  }
  const office: AdmissionOfficeUsePatch = {}
  let officeChanged = false
  if (form.hostel_allotted !== baseline.hostel_allotted) {
    office.hostel_allotted = form.hostel_allotted
    officeChanged = true
  }
  if (form.transport_allotted !== baseline.transport_allotted) {
    office.transport_allotted = form.transport_allotted
    officeChanged = true
  }
  if (form.bus_route.trim() !== baseline.bus_route.trim()) {
    office.bus_route = form.bus_route.trim() || null
    officeChanged = true
  }
  if (form.stage.trim() !== baseline.stage.trim()) {
    office.stage = form.stage.trim() || null
    officeChanged = true
  }
  if (officeChanged) payload.office_use = office
  return payload as AdmissionCustomizePayload
}

const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]!.toUpperCase()).join('') || '?'

function serviceVisual(service: string): { Icon: typeof Home; tint: string } {
  const lower = service.toLowerCase()
  if (lower.includes('transport') || lower.includes('bus')) return { Icon: Bus, tint: '#0ea5e9' }
  if (lower.includes('semi')) return { Icon: Coffee, tint: '#f59e0b' }
  if (lower.includes('residential') || lower.includes('hostel')) return { Icon: BedDouble, tint: '#8b5cf6' }
  return { Icon: Home, tint: '#0d9488' }
}

function serviceCaption(service: string): string {
  const lower = service.toLowerCase()
  if (lower.includes('transport') || lower.includes('bus')) return 'School transport & bus route'
  if (lower.includes('semi')) return 'Flexible day + residential'
  if (lower.includes('residential') || lower.includes('hostel')) return 'Hostel / boarding facility'
  return 'No hostel or transport'
}

const STATE_LABELS: Record<string, string> = {
  draft: 'Draft',
  registered: 'Registered',
  fee_agreed: 'Fee agreed',
  fee_selected: 'Fee selected',
  approved: 'Approved',
  student: 'Enrolled student',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

function stringList(value: unknown, fallback: string[]): string[] {
  const list = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : []
  return list.length > 0 ? list : fallback
}

const fmtDate = (value?: string | null): string => {
  if (!value) return '—'
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const capFirstValue = (value?: string | null): string =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '—'

function FieldText({ value, mono = false }: { value?: string | number | null; mono?: boolean }) {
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

/* ─────────────────────────── picker screen ─────────────────────────── */

function AdmissionPicker() {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const [search, setSearch] = useState('')
  const { data, isLoading, isFetching } = useAdmissions({
    search: search.trim() || undefined,
    limit: 100,
    sort: 'newest',
  })
  const { data: sections = [] } = useSections()
  const { data: campuses = [] } = useCampuses()
  const { data: programs = [] } = usePrograms()
  const rows = data?.items ?? []

  const sectionName = (id: string | null | undefined) =>
    sections.find((s) => s.id === id)?.name ?? (id || '—')
  const campusName = (id: string | null | undefined) =>
    id ? campuses.find((c) => c.id === id)?.name ?? id : '—'
  const programmeName = (id: string | null | undefined) => {
    if (!id) return '—'
    const found = programs.find((p) => p.id === id)
    return found?.name ?? found?.code ?? id
  }
  const sectionChipSx = {
    height: 24, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5,
    bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
    color: 'text.secondary', border: `1px solid ${border}`, maxWidth: 150,
    '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
  } as const

  const columns: ReorderableTableColumn<AdmissionRow>[] = [
    {
      id: 'admission_no', label: 'Admission', width: 120,
      render: (row) => row.admission_no ? (
        <Box sx={{
          display: 'inline-flex', alignItems: 'center', fontFamily: 'monospace',
          fontWeight: 600, fontSize: '0.78rem', color: 'text.primary',
          bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
          px: 1.1, py: 0.45, borderRadius: 1.5, border: '1px solid', borderColor: border,
        }}>
          {row.admission_no}
        </Box>
      ) : <FieldText value={null} />,
    },
    { id: 'application_no', label: 'Application', width: 125, render: (row) => <FieldText value={row.application_no} mono /> },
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
    { id: 'gender', label: 'Gender', width: 85, render: (row) => <FieldText value={capFirstValue(row.gender)} /> },
    { id: 'dob', label: 'DOB', width: 110, render: (row) => <FieldText value={fmtDate(row.dob)} /> },
    { id: 'class_level', label: 'Class', width: 110, render: (row) => <FieldText value={row.class_level} /> },
    {
      id: 'section', label: 'Section', width: 140,
      render: (row) => <Chip label={sectionName(row.section_id)} size="small" sx={sectionChipSx} />,
    },
    { id: 'academic_year', label: 'Academic year', width: 125, render: (row) => <FieldText value={row.academic_year} /> },
    { id: 'admission_type', label: 'Admission type', width: 155, render: (row) => <FieldText value={row.admission_type} /> },
    { id: 'category_quota', label: 'Category / quota', width: 145, render: (row) => <FieldText value={[row.category, row.quota].filter(Boolean).join(' / ')} /> },
    { id: 'roll_number', label: 'Roll no', width: 100, render: (row) => <FieldText value={row.roll_number} mono /> },
    { id: 'programme', label: 'Course / programme', width: 160, render: (row) => <FieldText value={programmeName(row.programme_id)} /> },
    { id: 'campus', label: 'Campus', width: 120, render: (row) => <FieldText value={campusName(row.campus_id)} /> },
    {
      id: 'guardian', label: 'Guardian', width: 190,
      render: (row) => (
        <>
          <FieldText value={row.guardian_name} />
          {row.guardian_relation && (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
              {row.guardian_relation}
            </Typography>
          )}
        </>
      ),
    },
    { id: 'guardian_phone', label: 'Guardian phone', width: 140, render: (row) => <FieldText value={row.guardian_phone} /> },
    {
      id: 'state', label: 'State', width: 120,
      render: (row) => (
        <Chip
          size="small"
          label={STATE_LABELS[row.state] ?? row.state}
          color={STATE_COLORS[row.state] ?? 'default'}
        />
      ),
    },
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title="Edit admission"
          subtitle="Select a student to change their admission number, course, class, year or hostel / transport details."
          breadcrumb="Academic / Admissions / Edit admission"
          actions={(
            <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/academic/admissions')}>
              Back to Admissions
            </Button>
          )}
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder="Search by student name, admission number, application number or guardian..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 280 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={15} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  sx: { borderRadius: 2, fontSize: '0.85rem' },
                },
              }}
            />
            <Chip
              size="small"
              label={isFetching ? 'Searching…' : `${data?.total ?? rows.length} student${(data?.total ?? rows.length) === 1 ? '' : 's'}`}
              sx={{ fontWeight: 600 }}
            />
          </Stack>
        </Card>
      </Reveal>

      <Reveal delay={0.08} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <ReorderableTable<AdmissionRow>
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          storageKey="ia_admission_edit_table_column_order"
          hint="Drag column headings to reorder · Swipe or scroll left / right for every detail"
          loading={isLoading}
          loadingRows={5}
          onRowClick={(row) => navigate(`/dashboard/academic/admissions/edit/${row.id}`)}
          leading={{
            width: 60,
            header: 'Profile',
            render: (row) => (
              <Avatar sx={{
                width: 36, height: 36, fontSize: '0.78rem', fontWeight: 700,
                bgcolor: alpha('#0d9488', isDark ? 0.2 : 0.1), color: '#0d9488',
                border: `1px solid ${alpha('#0d9488', isDark ? 0.35 : 0.22)}`,
              }}>
                {initials(row.full_name || row.student_name)}
              </Avatar>
            ),
          }}
          trailing={{
            width: 165,
            header: 'Edit',
            render: (row) => (
              <Button
                size="small"
                variant="outlined"
                startIcon={<SlidersHorizontal size={13} />}
                onClick={(event) => {
                  event.stopPropagation()
                  navigate(`/dashboard/academic/admissions/edit/${row.id}`)
                }}
                sx={{
                  borderRadius: 2, textTransform: 'none', fontWeight: 650,
                  fontSize: '0.74rem', whiteSpace: 'nowrap', px: 1,
                }}
              >
                Edit admission
              </Button>
            ),
          }}
          empty={(
            <Stack alignItems="center" spacing={1.5} sx={{ py: 4 }}>
              <Typography variant="body2" color="text.secondary">
                {search.trim() ? 'No students match that search.' : 'No students found yet.'}
              </Typography>
            </Stack>
          )}
        />
      </Reveal>
    </Box>
  )
}

/* ─────────────────────────── workspace ─────────────────────────── */

function EditorWorkspace({ admissionId }: { admissionId: string }) {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const accent = '#0d9488'

  const { data: admission, isLoading } = useAdmission(admissionId)
  const { data: sections = [] } = useSections()
  const { data: programs = [] } = usePrograms()
  const { data: campuses = [] } = useCampuses()
  const { data: terms = [] } = useTerms()
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: settings } = useSettings()
  const [form, setForm] = useState<CustomizeForm | null>(null)
  const [baseline, setBaseline] = useState<CustomizeForm | null>(null)
  const [hydratedId, setHydratedId] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [snack, setSnack] = useState<string | null>(null)

  const { data: programSettings } = useSettings(
    form?.programme_id ? { scope_type: 'program', scope_id: form.programme_id } : undefined,
  )
  const { data: subjects = [], isLoading: subjectsLoading } = useAdmissionSubjects(admissionId)
  const customizeAdmission = useCustomizeAdmission()

  useEffect(() => {
    if (admission && admission.id === admissionId && admission.id !== hydratedId) {
      /* eslint-disable react-hooks/set-state-in-effect -- hydrate the form once per admission */
      const next = toForm(admission)
      setForm(next)
      setBaseline(next)
      setHydratedId(admission.id)
      setSaveError(null)
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [admission, admissionId, hydratedId])

  const admissionServices = useMemo(() => stringList(settings?.admission_services, SERVICES_FALLBACK), [settings])
  const admissionTypes = useMemo(() => stringList(settings?.admission_types, TYPES_FALLBACK), [settings])
  const admissionQuotas = useMemo(() => stringList(settings?.admission_quotas, QUOTAS_FALLBACK), [settings])

  const yearValues = new Set<string>()
  for (const term of terms) if (term.academic_year) yearValues.add(term.academic_year)
  for (const section of sections) if (section.academic_year) yearValues.add(section.academic_year)
  if (admission?.academic_year) yearValues.add(admission.academic_year)
  if (form?.academic_year) yearValues.add(form.academic_year)
  const years = Array.from(yearValues).sort().reverse()

  const classValues = new Set<string>()
  const addClass = (value: unknown) => {
    if (typeof value === 'string' && value.trim()) classValues.add(value.trim())
  }
  if (Array.isArray(programSettings?.class_levels)) programSettings.class_levels.forEach(addClass)
  if (Array.isArray(settings?.class_levels)) settings.class_levels.forEach(addClass)
  for (const section of sections) addClass(section.class_level)
  addClass(admission?.class_level)
  if (form?.class_level) addClass(form.class_level)
  const classLevels = Array.from(classValues).sort()

  const filteredSections = form
    ? sections
      .filter((section) => {
        if (section.id === form.section_id) return true
        if (form.academic_year && section.academic_year !== form.academic_year) return false
        if (form.class_level && (section.class_level || 'Unspecified') !== form.class_level) return false
        if (form.programme_id && section.program_id && section.program_id !== form.programme_id) return false
        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name))
    : []

  const filteredTerms = form
    ? terms
      .filter((term) => !form.academic_year || term.academic_year === form.academic_year || term.id === form.term_id)
      .sort((a, b) => a.name.localeCompare(b.name))
    : []

  const filteredFeeStructures = form
    ? feeStructures
      .filter((fee) => !form.academic_year || !fee.academic_year || fee.academic_year === form.academic_year || fee.id === form.fee_structure_id)
      .sort((a, b) => a.name.localeCompare(b.name))
    : []

  const payload = useMemo(
    () => (form && baseline ? buildPayload(form, baseline) : {}),
    [form, baseline],
  )
  const changedFields = useMemo(() => {
    const keys = Object.keys(payload).filter((key) => key !== 'office_use')
    return keys.length + (payload.office_use ? Object.keys(payload.office_use).length : 0)
  }, [payload])
  const saving = customizeAdmission.isPending

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <PageHeader
          title="Edit admission"
          subtitle="Loading student…"
          breadcrumb="Academic / Admissions / Edit admission"
        />
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}><Card sx={{ p: 2, borderRadius: 2.5 }}><Skeleton variant="rounded" height={260} /></Card></Grid>
          <Grid size={{ xs: 12, md: 8 }}><Card sx={{ p: 2, borderRadius: 2.5 }}><Skeleton variant="rounded" height={360} /></Card></Grid>
        </Grid>
      </Box>
    )
  }

  if (!admission || admission.id !== admissionId) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <PageHeader
          title="Edit admission"
          subtitle="Change admission number, course, class, year and hostel / transport details."
          breadcrumb="Academic / Admissions / Edit admission"
        />
        <Alert
          severity="warning"
          action={<Button size="small" color="inherit" onClick={() => navigate('/dashboard/academic/admissions/edit')}>Change student</Button>}
        >
          Admission not found.
        </Alert>
      </Box>
    )
  }

  if (!form || !baseline) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <PageHeader title="Edit admission" subtitle="Loading student…" breadcrumb="Academic / Admissions / Edit admission" />
        <Card sx={{ p: 2, borderRadius: 2.5 }}><Skeleton variant="rounded" height={320} /></Card>
      </Box>
    )
  }

  const setField = <K extends keyof CustomizeForm>(key: K, value: CustomizeForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev))
    setSaveError(null)
  }

  const changeAdmissionNo = (value: string) => {
    setForm((prev) => {
      if (!prev || !baseline) return prev
      // Keep roll number following admission number while the two are in sync.
      const rollTracks = !prev.roll_number.trim() || prev.roll_number.trim() === baseline.admission_no.trim()
      return {
        ...prev,
        admission_no: value,
        ...(rollTracks ? { roll_number: value } : {}),
      }
    })
    setSaveError(null)
  }

  const changeYear = (year: string) => {
    setForm((prev) => {
      if (!prev) return prev
      const term = terms.find((item) => item.id === prev.term_id)
      const section = sections.find((item) => item.id === prev.section_id)
      return {
        ...prev,
        academic_year: year,
        term_id: term && term.academic_year === year ? prev.term_id : '',
        section_id: section && section.academic_year === year ? prev.section_id : '',
      }
    })
    setSaveError(null)
  }

  const changeProgram = (programmeId: string) => {
    setForm((prev) => {
      if (!prev) return prev
      const section = sections.find((item) => item.id === prev.section_id)
      const sectionFits = !section || !section.program_id || !programmeId || section.program_id === programmeId
      return {
        ...prev,
        programme_id: programmeId,
        section_id: sectionFits ? prev.section_id : '',
      }
    })
    setSaveError(null)
  }

  const changeClass = (classLevel: string) => {
    setForm((prev) => {
      if (!prev) return prev
      const section = sections.find((item) => item.id === prev.section_id)
      const sectionFits = !section || !section.class_level || section.class_level === classLevel
      return {
        ...prev,
        class_level: classLevel,
        section_id: sectionFits ? prev.section_id : '',
      }
    })
    setSaveError(null)
  }

  const changeSection = (sectionId: string) => {
    setForm((prev) => {
      if (!prev) return prev
      if (!sectionId) return { ...prev, section_id: '' }
      const section = sections.find((item) => item.id === sectionId)
      if (!section) return { ...prev, section_id: sectionId }
      const term = terms.find((item) => item.id === prev.term_id)
      const sectionTerm = section.term_id && terms.find((item) => item.id === section.term_id)
      const nextTerm = sectionTerm && sectionTerm.academic_year === section.academic_year
        ? sectionTerm.id
        : term && term.academic_year === section.academic_year
          ? prev.term_id
          : ''
      return {
        ...prev,
        section_id: sectionId,
        academic_year: section.academic_year || prev.academic_year,
        class_level: section.class_level || prev.class_level,
        programme_id: section.program_id || prev.programme_id,
        term_id: nextTerm,
      }
    })
    setSaveError(null)
  }

  const applyService = (service: string) => {
    setForm((prev) => {
      if (!prev) return prev
      const lower = service.toLowerCase()
      let hostel = prev.hostel_allotted
      let transport = prev.transport_allotted
      let busRoute = prev.bus_route
      let stage = prev.stage
      if (lower.includes('day')) {
        hostel = false
        transport = false
        busRoute = ''
        stage = ''
      } else if (lower.includes('residential') || lower.includes('hostel')) {
        hostel = true
        transport = false
      } else if (lower.includes('transport') || lower.includes('bus')) {
        hostel = false
        transport = true
      }
      return {
        ...prev,
        category: service,
        hostel_allotted: hostel,
        transport_allotted: transport,
        bus_route: busRoute,
        stage,
      }
    })
    setSaveError(null)
  }

  const resetForm = () => {
    setForm(baseline)
    setSaveError(null)
  }

  const saveChanges = async () => {
    if (changedFields === 0 || saving) return
    if (!form.admission_no.trim()) {
      setSaveError('Admission number is required.')
      return
    }
    if (admission.state === 'student' && !form.roll_number.trim()) {
      setSaveError('Roll number is required for an enrolled student.')
      return
    }
    setSaveError(null)
    try {
      const updated = await customizeAdmission.mutateAsync({ admissionId: admission.id, payload })
      const next = toForm(updated)
      setForm(next)
      setBaseline(next)
      setHydratedId(updated.id)
      setSnack('Admission updated.')
    } catch (error) {
      setSaveError(apiErrorDetail(error, 'Could not save admission changes.'))
    }
  }

  const programName = programs.find((p) => p.id === admission.programme_id)?.name ?? admission.programme_id ?? '—'
  const sectionName = sections.find((s) => s.id === admission.section_id)?.name ?? admission.section_id ?? '—'
  const termName = terms.find((t) => t.id === admission.term_id)?.name ?? admission.term_id ?? '—'
  const campusName = campuses.find((c) => c.id === admission.campus_id)?.name ?? admission.campus_id ?? '—'
  const displayName = admission.full_name || admission.student_name
  const placementDirty = Boolean(baseline && (
    form.programme_id !== baseline.programme_id ||
    form.class_level !== baseline.class_level ||
    form.section_id !== baseline.section_id ||
    form.academic_year !== baseline.academic_year ||
    form.term_id !== baseline.term_id
  ))

  const cardSx = {
    p: { xs: 2, md: 2.5 },
    borderRadius: 2.5,
    boxShadow: 'none',
    border: '1px solid',
    borderColor: border,
  } as const

  const sectionHeading = (Icon: typeof SlidersHorizontal, title: string, subtitle: string, tint: string) => (
    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}>
      <Box sx={{
        width: 34, height: 34, borderRadius: 1.75, flexShrink: 0,
        display: 'grid', placeItems: 'center',
        bgcolor: alpha(tint, isDark ? 0.2 : 0.1), color: tint,
      }}>
        <Icon size={17} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.2 }}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{subtitle}</Typography>
      </Box>
    </Stack>
  )

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title="Edit admission"
          subtitle="Change admission number, course, class, year, hostel and transport details in one place."
          breadcrumb="Academic / Admissions / Edit admission"
          actions={(
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" startIcon={<UserRound size={15} />} onClick={() => navigate('/dashboard/academic/admissions/edit')}>
                Change student
              </Button>
              <Button variant="outlined" onClick={() => navigate(`/dashboard/academic/admissions/${admission.id}/entry`)}>
                Open full admission
              </Button>
              <Button variant="outlined" startIcon={<ArrowLeft size={15} />} onClick={() => navigate('/dashboard/academic/admissions')}>
                Admissions
              </Button>
            </Stack>
          )}
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Grid container spacing={2} alignItems="flex-start">
          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={2} sx={{ position: { md: 'sticky' }, top: { md: 16 } }}>
              <Card sx={cardSx}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Avatar sx={{
                    width: 50, height: 50, fontWeight: 800, fontSize: '0.9rem',
                    bgcolor: alpha(accent, isDark ? 0.22 : 0.12), color: accent,
                  }}>
                    {initials(displayName)}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle1" noWrap title={displayName} sx={{ fontWeight: 800, lineHeight: 1.25 }}>
                      {displayName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                      {admission.application_no}
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={0.75} sx={{ mt: 1.5, flexWrap: 'wrap', gap: 0.75 }}>
                  <Chip
                    size="small"
                    label={STATE_LABELS[admission.state] ?? admission.state}
                    sx={{ height: 23, fontWeight: 700, fontSize: '0.68rem', bgcolor: accent, color: '#fff' }}
                  />
                  {admission.category && (
                    <Chip size="small" variant="outlined" label={admission.category} sx={{ height: 23, fontSize: '0.68rem', fontWeight: 600 }} />
                  )}
                  {admission.office_use?.hostel_allotted && (
                    <Chip size="small" variant="outlined" label="Hostel" sx={{ height: 23, fontSize: '0.68rem' }} />
                  )}
                  {admission.office_use?.transport_allotted && (
                    <Chip size="small" variant="outlined" label="Transport" sx={{ height: 23, fontSize: '0.68rem' }} />
                  )}
                </Stack>

                <Divider sx={{ my: 1.75 }} />

                <Stack spacing={1}>
                  {[
                    ['Course / programme', programName],
                    ['Class', admission.class_level || '—'],
                    ['Section', sectionName],
                    ['Academic year', admission.academic_year || '—'],
                    ['Term', termName],
                    ['Campus', campusName],
                    ['Admission number', admission.admission_no || '—'],
                    ['Roll number', admission.roll_number || '—'],
                    ['Guardian', admission.guardian_phone || admission.guardian_name || '—'],
                  ].map(([label, value]) => (
                    <Stack key={label} direction="row" justifyContent="space-between" spacing={1} alignItems="baseline">
                      <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{label}</Typography>
                      <Typography
                        variant="caption"
                        noWrap
                        title={String(value)}
                        sx={{
                          fontWeight: 650, textAlign: 'right',
                          ...(label === 'Admission number' || label === 'Roll number' ? { fontFamily: 'monospace' } : {}),
                        }}
                      >
                        {value}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>

                <Alert
                  severity="info"
                  icon={<CalendarDays size={16} />}
                  sx={{ mt: 1.75, py: 0.5, fontSize: '0.72rem', borderRadius: 2 }}
                >
                  Admission status (Draft, Approved, Enrolled…) is changed from the admission workflow. This screen edits the details.
                </Alert>
              </Card>

              <Card sx={cardSx}>
                {sectionHeading(BookOpen, 'Course & subjects', 'Subjects for the selected course and section.', '#6366f1')}
                <Stack direction="row" spacing={0.75} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.75 }}>
                  <Chip size="small" label={programs.find((p) => p.id === form.programme_id)?.name ?? 'No programme'} sx={{ height: 22, fontSize: '0.66rem', fontWeight: 650 }} />
                  <Chip size="small" variant="outlined" label={form.class_level || 'No class'} sx={{ height: 22, fontSize: '0.66rem' }} />
                  <Chip size="small" variant="outlined" label={sections.find((s) => s.id === form.section_id)?.name ?? 'No section'} sx={{ height: 22, fontSize: '0.66rem' }} />
                </Stack>
                {placementDirty && (
                  <Typography variant="caption" color="warning.main" sx={{ display: 'block', mb: 1.25, fontWeight: 600 }}>
                    Course, class or section changed — save to refresh subjects.
                  </Typography>
                )}
                {subjectsLoading && (
                  <Stack spacing={1}>
                    <Skeleton variant="rounded" height={38} sx={{ borderRadius: 2 }} />
                    <Skeleton variant="rounded" height={38} sx={{ borderRadius: 2 }} />
                  </Stack>
                )}
                {!subjectsLoading && subjects.length === 0 && (
                  <Box sx={{
                    px: 2, py: 2.25, borderRadius: 2, border: '1px dashed', borderColor: border,
                    textAlign: 'center',
                  }}>
                    <GraduationCap size={20} style={{ opacity: 0.45 }} />
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      No subjects are mapped to this programme yet.
                    </Typography>
                  </Box>
                )}
                {!subjectsLoading && subjects.length > 0 && (
                  <Stack spacing={1}>
                    {subjects.map((subject) => (
                      <Box key={subject.code} sx={{
                        display: 'flex', alignItems: 'center', gap: 1,
                        px: 1.25, py: 0.9, borderRadius: 1.75, border: '1px solid', borderColor: border,
                      }}>
                        <Chip size="small" label={subject.code} sx={{ height: 21, fontFamily: 'monospace', fontSize: '0.62rem', fontWeight: 700 }} />
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography variant="caption" fontWeight={700} noWrap sx={{ display: 'block' }}>{subject.name}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.64rem' }}>
                            {subject.type || 'Subject'}{subject.credits != null ? ` · ${subject.credits} credits` : ''}
                          </Typography>
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Card>
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 8 }}>
            <Stack spacing={2}>
              <Card sx={cardSx}>
                {sectionHeading(SlidersHorizontal, 'Admission number & dates', 'Change the admission number, roll number and admission dates.', accent)}
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      size="small"
                      label="Admission number"
                      value={form.admission_no}
                      onChange={(event) => changeAdmissionNo(event.target.value)}
                      fullWidth
                      helperText="Unique across the institution. Enrolled students must keep a valid number."
                      slotProps={{ input: { sx: { fontFamily: 'monospace', fontWeight: 700 } } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      size="small"
                      label="Roll number"
                      value={form.roll_number}
                      onChange={(event) => setField('roll_number', event.target.value)}
                      fullWidth
                      helperText="Used on rosters and student records."
                      slotProps={{ input: { sx: { fontFamily: 'monospace', fontWeight: 700 } } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      size="small"
                      label="Admission date"
                      type="date"
                      value={form.admission_date}
                      onChange={(event) => setField('admission_date', event.target.value)}
                      fullWidth
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      size="small"
                      label="Date of joining"
                      type="date"
                      value={form.date_of_joining}
                      onChange={(event) => setField('date_of_joining', event.target.value)}
                      fullWidth
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      size="small"
                      label="Application number"
                      value={admission.application_no}
                      disabled
                      fullWidth
                      helperText="System-allocated; read-only."
                      slotProps={{ input: { sx: { fontFamily: 'monospace' } } }}
                    />
                  </Grid>
                </Grid>
              </Card>

              <Card sx={cardSx}>
                {sectionHeading(GraduationCap, 'Course, class & section', 'Change the course / programme, academic year, class, section and term.', '#6366f1')}
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      size="small"
                      label="Course / programme"
                      value={form.programme_id}
                      onChange={(event) => changeProgram(event.target.value)}
                      fullWidth
                    >
                      <MenuItem value="">No programme</MenuItem>
                      {form.programme_id && !programs.some((program) => program.id === form.programme_id) && (
                        <MenuItem value={form.programme_id}>{form.programme_id}</MenuItem>
                      )}
                      {programs.map((program) => (
                        <MenuItem key={program.id} value={program.id}>
                          {program.name}{program.code ? ` (${program.code})` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      size="small"
                      label="Academic year"
                      value={form.academic_year}
                      onChange={(event) => changeYear(event.target.value)}
                      fullWidth
                    >
                      <MenuItem value="">No academic year</MenuItem>
                      {form.academic_year && !years.includes(form.academic_year) && (
                        <MenuItem value={form.academic_year}>{form.academic_year}</MenuItem>
                      )}
                      {years.map((year) => (
                        <MenuItem key={year} value={year}>{year}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      freeSolo
                      options={classLevels}
                      value={form.class_level}
                      onChange={(_event, value) => changeClass(typeof value === 'string' ? value : '')}
                      onInputChange={(_event, value, reason) => {
                        if (reason === 'input' || reason === 'clear') changeClass(value)
                      }}
                      renderInput={(params) => (
                        <TextField {...params} size="small" label="Class" fullWidth placeholder="e.g. Grade 1, LKG" />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      size="small"
                      label="Section"
                      value={form.section_id}
                      onChange={(event) => changeSection(event.target.value)}
                      fullWidth
                      helperText={`${filteredSections.length} section${filteredSections.length === 1 ? '' : 's'} match this course, year and class.`}
                    >
                      <MenuItem value="">No section</MenuItem>
                      {filteredSections.map((section) => (
                        <MenuItem key={section.id} value={section.id}>
                          {section.name}
                          {section.class_level ? ` · ${section.class_level}` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      size="small"
                      label="Academic term"
                      value={form.term_id}
                      onChange={(event) => setField('term_id', event.target.value)}
                      fullWidth
                      helperText={form.academic_year ? `Terms in ${form.academic_year}` : 'Select an academic year to filter terms.'}
                    >
                      <MenuItem value="">No term</MenuItem>
                      {form.term_id && !filteredTerms.some((term) => term.id === form.term_id) && (
                        <MenuItem value={form.term_id}>{form.term_id}</MenuItem>
                      )}
                      {filteredTerms.map((term) => (
                        <MenuItem key={term.id} value={term.id}>
                          {term.name}{term.status ? ` · ${term.status}` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      size="small"
                      label="Campus"
                      value={form.campus_id}
                      onChange={(event) => setField('campus_id', event.target.value)}
                      fullWidth
                    >
                      <MenuItem value="">No campus</MenuItem>
                      {form.campus_id && !campuses.some((campus) => campus.id === form.campus_id) && (
                        <MenuItem value={form.campus_id}>{form.campus_id}</MenuItem>
                      )}
                      {campuses.map((campus) => (
                        <MenuItem key={campus.id} value={campus.id}>{campus.name}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      size="small"
                      label="Board"
                      value={form.branch}
                      onChange={(event) => setField('branch', event.target.value)}
                      fullWidth
                      placeholder="e.g. CBSE / State Board"
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      size="small"
                      label="Study session"
                      value={form.study_session}
                      onChange={(event) => setField('study_session', event.target.value)}
                      fullWidth
                      placeholder="e.g. 2027-28"
                    />
                  </Grid>
                </Grid>
              </Card>

              <Card sx={cardSx}>
                {sectionHeading(Bus, 'Hostel, transport & other details', 'Choose day scholar, hostel or transport, then update the related details.', '#0ea5e9')}

                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontWeight: 650 }}>
                  Student type
                </Typography>
                <Box sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr 1fr', sm: `repeat(${Math.min(4, Math.max(2, admissionServices.length))}, minmax(0, 1fr))` },
                  gap: 1.25,
                }}>
                  {admissionServices.map((service) => {
                    const { Icon, tint } = serviceVisual(service)
                    const selected = form.category === service
                    return (
                      <Box
                        key={service}
                        component="button"
                        type="button"
                        aria-pressed={selected}
                        onClick={() => applyService(service)}
                        sx={{
                          position: 'relative',
                          display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
                          gap: 0.75, p: 1.4, borderRadius: 2, cursor: 'pointer',
                          border: '1.5px solid',
                          borderColor: selected ? tint : border,
                          bgcolor: selected ? alpha(tint, isDark ? 0.16 : 0.07) : 'background.paper',
                          color: 'inherit', font: 'inherit', textAlign: 'left',
                          transition: 'border-color 0.15s ease, background-color 0.15s ease, transform 0.12s ease',
                          '&:hover': { borderColor: tint, transform: 'translateY(-1px)' },
                        }}
                      >
                        {selected && (
                          <Box sx={{
                            position: 'absolute', top: 8, right: 8, width: 18, height: 18,
                            borderRadius: '50%', bgcolor: tint, color: '#fff',
                            display: 'grid', placeItems: 'center',
                          }}>
                            <Check size={11} strokeWidth={3} />
                          </Box>
                        )}
                        <Box sx={{
                          width: 32, height: 32, borderRadius: 1.5,
                          display: 'grid', placeItems: 'center',
                          bgcolor: alpha(tint, isDark ? 0.24 : 0.13), color: tint,
                        }}>
                          <Icon size={16} />
                        </Box>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 750, fontSize: '0.8rem', lineHeight: 1.25 }}>{service}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.66rem', lineHeight: 1.25, mt: 0.25 }}>
                            {serviceCaption(service)}
                          </Typography>
                        </Box>
                      </Box>
                    )
                  })}
                </Box>

                <Grid container spacing={2} sx={{ mt: 1 }}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      select
                      size="small"
                      label="Admission type"
                      value={form.admission_type}
                      onChange={(event) => setField('admission_type', event.target.value)}
                      fullWidth
                    >
                      <MenuItem value="">No type</MenuItem>
                      {form.admission_type && !admissionTypes.includes(form.admission_type) && (
                        <MenuItem value={form.admission_type}>{form.admission_type}</MenuItem>
                      )}
                      {admissionTypes.map((type) => (
                        <MenuItem key={type} value={type}>{type}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      select
                      size="small"
                      label="Quota"
                      value={form.quota}
                      onChange={(event) => setField('quota', event.target.value)}
                      fullWidth
                    >
                      <MenuItem value="">No quota</MenuItem>
                      {form.quota && !admissionQuotas.includes(form.quota) && (
                        <MenuItem value={form.quota}>{form.quota}</MenuItem>
                      )}
                      {admissionQuotas.map((quota) => (
                        <MenuItem key={quota} value={quota}>{quota}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      select
                      size="small"
                      label="Fee structure"
                      value={form.fee_structure_id}
                      onChange={(event) => setField('fee_structure_id', event.target.value)}
                      fullWidth
                      helperText={form.academic_year ? `Structures for ${form.academic_year}` : undefined}
                    >
                      <MenuItem value="">No fee structure</MenuItem>
                      {form.fee_structure_id && !filteredFeeStructures.some((fee) => fee.id === form.fee_structure_id) && (
                        <MenuItem value={form.fee_structure_id}>{form.fee_structure_id}</MenuItem>
                      )}
                      {filteredFeeStructures.map((fee) => (
                        <MenuItem key={fee.id} value={fee.id}>
                          {fee.name}{fee.code ? ` · ${fee.code}` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                </Grid>

                <Divider sx={{ my: 2 }} />

                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1, fontWeight: 650 }}>
                  Facilities & transport
                </Typography>
                <Stack spacing={1.25}>
                  <Box sx={{
                    display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, py: 1.15,
                    borderRadius: 2, border: '1px solid',
                    borderColor: form.hostel_allotted ? alpha('#8b5cf6', 0.45) : border,
                    bgcolor: form.hostel_allotted ? alpha('#8b5cf6', isDark ? 0.14 : 0.05) : 'background.paper',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}>
                    <Box sx={{
                      width: 32, height: 32, borderRadius: 1.5, display: 'grid', placeItems: 'center',
                      bgcolor: alpha('#8b5cf6', isDark ? 0.24 : 0.12), color: '#8b5cf6',
                    }}>
                      <BedDouble size={16} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>Hostel allotted</Typography>
                      <Typography variant="caption" color="text.secondary">Residential / boarding accommodation.</Typography>
                    </Box>
                    <Switch
                      checked={form.hostel_allotted}
                      onChange={(event) => setField('hostel_allotted', event.target.checked)}
                      slotProps={{ input: { 'aria-label': 'Hostel allotted' } }}
                    />
                  </Box>

                  <Box sx={{
                    display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, py: 1.15,
                    borderRadius: 2, border: '1px solid',
                    borderColor: form.transport_allotted ? alpha('#0ea5e9', 0.45) : border,
                    bgcolor: form.transport_allotted ? alpha('#0ea5e9', isDark ? 0.14 : 0.05) : 'background.paper',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}>
                    <Box sx={{
                      width: 32, height: 32, borderRadius: 1.5, display: 'grid', placeItems: 'center',
                      bgcolor: alpha('#0ea5e9', isDark ? 0.24 : 0.12), color: '#0ea5e9',
                    }}>
                      <Bus size={16} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>Transport / bus allotted</Typography>
                      <Typography variant="caption" color="text.secondary">School transport with route and pickup stage.</Typography>
                    </Box>
                    <Switch
                      checked={form.transport_allotted}
                      onChange={(event) => {
                        const checked = event.target.checked
                        setForm((prev) => (prev ? {
                          ...prev,
                          transport_allotted: checked,
                          ...(checked ? {} : { bus_route: '', stage: '' }),
                        } : prev))
                        setSaveError(null)
                      }}
                      slotProps={{ input: { 'aria-label': 'Transport allotted' } }}
                    />
                  </Box>

                  {form.transport_allotted && (
                    <Grid container spacing={2} sx={{ pt: 0.25 }}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="Bus route"
                          value={form.bus_route}
                          onChange={(event) => setField('bus_route', event.target.value)}
                          fullWidth
                          placeholder="e.g. Route 4 — Kukatpally"
                          slotProps={{ input: { startAdornment: <InputAdornment position="start"><MapPin size={14} /></InputAdornment> } }}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <TextField
                          size="small"
                          label="Stage"
                          value={form.stage}
                          onChange={(event) => setField('stage', event.target.value)}
                          fullWidth
                          placeholder="e.g. Stage 2 — Miyapur"
                        />
                      </Grid>
                    </Grid>
                  )}
                </Stack>
              </Card>

              <Card sx={{
                p: 1.5, borderRadius: 2.5,
                border: '1px solid',
                borderColor: changedFields > 0 ? alpha(accent, 0.4) : border,
                boxShadow: changedFields > 0 ? '0 10px 26px rgba(15,23,42,0.1)' : 'none',
                bgcolor: 'background.paper',
              }}>
                {saveError && (
                  <Alert severity="error" onClose={() => setSaveError(null)} sx={{ mb: 1.25, borderRadius: 2 }}>
                    {saveError}
                  </Alert>
                )}
                <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap>
                  <Box sx={{ flex: 1, minWidth: 190 }}>
                    <Typography variant="body2" sx={{ fontWeight: 750 }}>
                      {changedFields === 0 ? 'No unsaved changes' : `${changedFields} change${changedFields === 1 ? '' : 's'} ready to save`}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Saves changes to the admission and the student record.
                    </Typography>
                  </Box>
                  <Button
                    variant="outlined"
                    startIcon={<RotateCcw size={15} />}
                    disabled={changedFields === 0 || saving}
                    onClick={resetForm}
                  >
                    Reset
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<Save size={15} />}
                    disabled={changedFields === 0 || saving}
                    onClick={() => void saveChanges()}
                    sx={{ textTransform: 'none', fontWeight: 750, borderRadius: 2 }}
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </Button>
                </Stack>
              </Card>
            </Stack>
          </Grid>
        </Grid>
      </Reveal>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity="success" onClose={() => setSnack(null)} variant="filled">
            {snack}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}

export default function AdmissionEditor() {
  const { admissionId } = useParams<{ admissionId: string }>()
  return admissionId ? <EditorWorkspace admissionId={admissionId} /> : <AdmissionPicker />
}
