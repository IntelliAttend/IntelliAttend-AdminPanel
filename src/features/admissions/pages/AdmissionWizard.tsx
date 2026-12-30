/**
 * Admission wizard - structured capture flow for a new admission.
 *
 * The wizard collects information in steps and persists progress as a local
 * draft so the operator can leave and return. When enough information exists
 * it can create a backend admission draft; workflow actions (submit, agree fee,
 * approve, enrol) remain separate, explicit transitions.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  FormControl,
  FormHelperText,
  Grid,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Popover,
  Select,
  Snackbar,
  Stack,
  Step,
  StepButton,
  StepLabel,
  Stepper,
  TextField,
  Typography,
  useTheme,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  FilePlus2,
  Lock,
  Save,
  SkipForward,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSections, useSettings } from '@hooks/useApi'
import { useSubjects } from '../../classes/hooks/useSubjects'
import { useFeeStructures } from '../../fees/hooks/useFees'
import { useBatches, useCampuses, usePrograms, useTerms } from '../../structure/api/useStructure'
import { useTerminology } from '@hooks/useTerminology'
import { Reveal } from '@shared/components/Reveal'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useAdmission,
  useCreateAdmission,
  useCommitAdmission,
  printAdmissionForm,
  useUpdateAdmission,
  type AdmissionCreatePayload,
} from '../hooks/useAdmissions'
import GuardianOtpVerification from '../components/GuardianOtpVerification'
import { COUNTRIES, INDIA_STATES } from '../data/indiaGeography'

type StepKey = 'student' | 'guardian' | 'academic' | 'fee' | 'review'

interface WizardForm {
  student_name: string
  first_name: string
  middle_name: string
  last_name: string
  admission_date: string
  admission_no: string
  category: string
  academic_year: string
  term_id: string
  quota: string
  fee_structure_id: string
  dob: string
  gender: string
  blood_group: string
  guardian_name: string
  guardian_relation: string
  guardian_phone: string
  guardian_email: string
  guardian_occupation: string
  address: string
  city: string
  state_name: string
  pincode: string
  programme_id: string
  campus_id: string
  section_id: string
  class_level: string
  batch_id: string
  batch_year: string
  emergency_name: string
  emergency_phone: string
  emergency_email: string
  performance_name: string
  performance_phone: string
  admission_type: string
  previous_school: string
  previous_class: string
  previous_board: string
  previous_percentage: string
  previous_year: string
  allergies: string
  chronic_conditions: string
  medication: string
  medical_notes: string
  source: string
  campaign: string
  counsellor: string
  enquiry_fee: string
  remarks: string
}

const EMPTY_FORM: WizardForm = {
  student_name: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  admission_date: new Date().toISOString().slice(0, 10),
  admission_no: '',
  category: '',
  academic_year: '',
  term_id: '',
  quota: '',
  fee_structure_id: '',
  dob: '',
  gender: '',
  blood_group: '',
  guardian_name: '',
  guardian_relation: '',
  guardian_phone: '',
  guardian_email: '',
  guardian_occupation: '',
  address: '',
  city: '',
  state_name: '',
  pincode: '',
  programme_id: '',
  campus_id: '',
  section_id: '',
  class_level: '',
  batch_id: '',
  batch_year: '',
  emergency_name: '',
  emergency_phone: '',
  emergency_email: '',
  performance_name: '',
  performance_phone: '',
  admission_type: '',
  previous_school: '',
  previous_class: '',
  previous_board: '',
  previous_percentage: '',
  previous_year: '',
  allergies: '',
  chronic_conditions: '',
  medication: '',
  medical_notes: '',
  source: '',
  campaign: '',
  counsellor: '',
  enquiry_fee: '',
  remarks: '',
}

const GUARDIAN_RELATIONS = ['Father', 'Mother', 'Guardian', 'Brother', 'Sister', 'Uncle', 'Aunt', 'Grandfather', 'Grandmother', 'Other']
const GUARDIAN_OCCUPATIONS = ['Teacher', 'Doctor', 'Engineer', 'Business Owner', 'Farmer', 'Government Employee', 'Private Employee', 'Self Employed', 'Homemaker', 'Retired', 'Other']

const STEPS: { key: StepKey; label: string; description: string; optional?: boolean }[] = [
  { key: 'student', label: 'Student', description: 'Identity and basic details' },
  { key: 'guardian', label: 'Guardian & Contact', description: 'Responsible person and address' },
  { key: 'academic', label: 'Academic Context', description: 'Programme, placement and previous education' },
  { key: 'fee', label: 'Fee', description: 'Fee structure for this admission' },
  { key: 'review', label: 'Review', description: 'Confirm and save the admission draft' },
]

const DRAFT_KEY_NEW = 'admissions:wizard:draft:new'

function draftKey(id?: string) {
  return id ? `admissions:wizard:draft:${id}` : DRAFT_KEY_NEW
}

function loadDraft(id?: string): { form: WizardForm; activeStep: number; serverId?: string; savedAt?: string } | null {
  try {
    const raw = localStorage.getItem(draftKey(id))
    if (!raw) return null
    const parsed = JSON.parse(raw) as { form?: Partial<WizardForm>; activeStep?: number; serverId?: string; savedAt?: string }
    if (!parsed.form) return null
    return {
      form: { ...EMPTY_FORM, ...parsed.form },
      activeStep: typeof parsed.activeStep === 'number' ? parsed.activeStep : 0,
      serverId: parsed.serverId,
      savedAt: parsed.savedAt,
    }
  } catch {
    return null
  }
}

function saveDraft(id: string | undefined, payload: { form: WizardForm; activeStep: number; serverId?: string }) {
  localStorage.setItem(
    draftKey(id),
    JSON.stringify({ ...payload, savedAt: new Date().toISOString() }),
  )
}

function clearDraft(id?: string) {
  localStorage.removeItem(draftKey(id))
}

function toPayload(form: WizardForm): AdmissionCreatePayload {
  const trim = (v: string) => {
    const t = v.trim()
    return t === '' ? null : t
  }
  const num = (v: string) => {
    const t = v.trim()
    if (t === '') return null
    const n = Number(t)
    return Number.isFinite(n) ? n : null
  }
  const int = (v: string) => {
    const n = num(v)
    return n == null ? null : Math.trunc(n)
  }
  const guardianName = trim(form.guardian_name)
  const address = {
    street: trim(form.address),
    city: trim(form.city),
    state_name: trim(form.state_name),
    pincode: trim(form.pincode),
  }
  return {
    student_name: form.student_name.trim() || [form.first_name, form.middle_name, form.last_name].filter((p) => p.trim()).join(' '),
    first_name: trim(form.first_name),
    middle_name: trim(form.middle_name),
    last_name: trim(form.last_name),
    admission_date: trim(form.admission_date),
    admission_no: trim(form.admission_no) || null,
    dob: trim(form.dob),
    gender: trim(form.gender),
    guardian_name: trim(form.guardian_name),
    guardian_relation: trim(form.guardian_relation),
    guardian_phone: trim(form.guardian_phone),
    guardian_email: trim(form.guardian_email),
    guardian_occupation: trim(form.guardian_occupation),
    address: trim(form.address),
    city: trim(form.city),
    state_name: trim(form.state_name),
    pincode: trim(form.pincode),
    programme_id: trim(form.programme_id),
    campus_id: trim(form.campus_id),
    section_id: trim(form.section_id),
    class_level: trim(form.class_level) || null,
    batch_id: form.batch_id ? Number(form.batch_id) : null,
    batch_year: int(form.batch_year),
    guardians: guardianName ? [{
      name: guardianName,
      relation: trim(form.guardian_relation),
      mobile_phone: trim(form.guardian_phone),
      email: trim(form.guardian_email),
      occupation: trim(form.guardian_occupation),
      is_primary: true,
    }] : [],
    addresses: Object.values(address).some(Boolean) ? [{ kind: 'correspondence' as const, ...address }] : [],
    contacts: [
      ...(form.emergency_name.trim() ? [{ kind: 'emergency', name: form.emergency_name.trim(), phone: trim(form.emergency_phone), email: trim(form.emergency_email) }] : []),
      ...(form.performance_name.trim() ? [{ kind: 'performance', name: form.performance_name.trim(), phone: trim(form.performance_phone) }] : []),
    ] as NonNullable<AdmissionCreatePayload['contacts']>,
    admission_type: trim(form.admission_type),
    quota: trim(form.quota) || null,
    term_id: trim(form.term_id) || null,
    category: trim(form.category),
    academic_year: trim(form.academic_year),
    fee_structure_id: trim(form.fee_structure_id),
    previous_school: trim(form.previous_school),
    previous_class: trim(form.previous_class),
    previous_board: trim(form.previous_board),
    previous_percentage: num(form.previous_percentage),
    previous_year: int(form.previous_year),
    allergies: trim(form.allergies),
    chronic_conditions: trim(form.chronic_conditions),
    medication: trim(form.medication),
    medical_notes: trim(form.medical_notes),
    source: trim(form.source),
    campaign: trim(form.campaign),
    counsellor: trim(form.counsellor),
    enquiry_fee: num(form.enquiry_fee),
    remarks: trim(form.remarks),
  }
}

function fromDetail(detail: Record<string, unknown>): Partial<WizardForm> {
  const str = (k: string) => {
    const v = detail[k]
    return v == null ? '' : String(v)
  }
  return {
    student_name: str('student_name'),
    first_name: str('first_name'),
    middle_name: str('middle_name'),
    last_name: str('last_name'),
    admission_date: str('admission_date'),
    admission_no: str('admission_no'),
    category: str('category'),
    academic_year: str('academic_year'),
    term_id: str('term_id'),
    quota: str('quota'),
    fee_structure_id: str('fee_structure_id'),
    dob: str('dob'),
    gender: str('gender'),
    blood_group: str('blood_group'),
    guardian_name: str('guardian_name'),
    guardian_relation: str('guardian_relation'),
    guardian_phone: str('guardian_phone'),
    guardian_email: str('guardian_email'),
    guardian_occupation: str('guardian_occupation'),
    address: str('address'),
    city: str('city'),
    state_name: str('state_name'),
    pincode: str('pincode'),
    programme_id: str('programme_id'),
    campus_id: str('campus_id'),
    section_id: str('section_id'),
    class_level: str('class_level'),
    batch_id: detail.batch_id ? String(detail.batch_id) : '',
    batch_year: str('batch_year'),
    emergency_name: (detail.contacts as Array<{ kind: string; name: string }> | undefined)?.find(c => c.kind === 'emergency')?.name ?? '',
    emergency_phone: (detail.contacts as Array<{ kind: string; phone?: string }> | undefined)?.find(c => c.kind === 'emergency')?.phone ?? '',
    emergency_email: (detail.contacts as Array<{ kind: string; email?: string }> | undefined)?.find(c => c.kind === 'emergency')?.email ?? '',
    performance_name: (detail.contacts as Array<{ kind: string; name: string }> | undefined)?.find(c => c.kind === 'performance')?.name ?? '',
    performance_phone: (detail.contacts as Array<{ kind: string; phone?: string }> | undefined)?.find(c => c.kind === 'performance')?.phone ?? '',
    admission_type: str('admission_type'),
    previous_school: str('previous_school'),
    previous_class: str('previous_class'),
    previous_board: str('previous_board'),
    previous_percentage: str('previous_percentage'),
    previous_year: str('previous_year'),
    allergies: str('allergies'),
    chronic_conditions: str('chronic_conditions'),
    medication: str('medication'),
    medical_notes: str('medical_notes'),
    source: str('source'),
    campaign: str('campaign'),
    counsellor: str('counsellor'),
    enquiry_fee: str('enquiry_fee'),
    remarks: str('remarks'),
  }
}

function FieldRow({ children }: { children: React.ReactNode }) {
  return (
    <Grid container spacing={2}>
      {children}
    </Grid>
  )
}

function F({ children, sm = 6 }: { children: React.ReactNode; sm?: number }) {
  return (
    <Grid size={{ xs: 12, sm }}>
      {children}
    </Grid>
  )
}

/** Date of birth: type "DD MM YYYY" directly or pick from a month/year calendar. */
function formatDobDigits(digits: string): string {
  const d = digits.slice(0, 2)
  const m = digits.slice(2, 4)
  const y = digits.slice(4, 8)
  return [d, m, y].filter(Boolean).join(' ')
}
function DobField({ value, onChange, disabled }: {
  value: string
  onChange: (iso: string) => void
  disabled?: boolean
}) {
  const isoToDigits = (iso: string) => {
    const [y, m, d] = iso.split('-')
    return y && m && d ? `${d}${m}${y}` : ''
  }
  const [draft, setDraft] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const typed = draft !== null ? draft : formatDobDigits(isoToDigits(value))

  const handleChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8)
    if (digits.length === 0) {
      setDraft(null)
      onChange('')
      return
    }
    if (digits.length === 8) {
      const dd = Number(digits.slice(0, 2))
      const mm = Number(digits.slice(2, 4))
      const yyyy = Number(digits.slice(4, 8))
      const dt = new Date(yyyy, mm - 1, dd)
      if (dd >= 1 && dd <= 31 && mm >= 1 && mm <= 12 && dt.getFullYear() === yyyy && dt.getMonth() === mm - 1 && dt.getDate() === dd) {
        setDraft(null)
        onChange(`${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`)
        return
      }
    }
    setDraft(formatDobDigits(digits))
  }

  const picked = value ? new Date(`${value}T00:00:00`) : undefined
  const today = new Date()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.09) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.04) : '#f8fafc'
  const textSecondary = theme.palette.text.secondary
  return (
    <>
      <TextField
        label="Date of birth"
        value={typed}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="DD MM YYYY"
        fullWidth
        disabled={disabled}
        sx={studentFieldSx}
        InputLabelProps={{ shrink: true }}
        inputProps={{ inputMode: 'numeric', maxLength: 10 }}
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <IconButton size="small" aria-label="Pick date of birth" onClick={(e) => setAnchor(e.currentTarget)} disabled={disabled} edge="end">
                <CalendarDays size={16} />
              </IconButton>
            </InputAdornment>
          ),
        }}
      />
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.75, borderRadius: 2.5, border: '1px solid', borderColor: border,
              boxShadow: '0 10px 28px rgba(15, 23, 42, 0.14)', bgcolor: 'background.paper',
            },
          },
        }}
      >
        <Box sx={{
          p: 1.75,
          '& .rdp-root': {
            '--rdp-accent-color': '#0d9488',
            '--rdp-accent-background-color': alpha('#0d9488', 0.1),
            '--rdp-today-color': '#0d9488',
            '--rdp-day-width': '36px',
            '--rdp-day-height': '36px',
            '--rdp-day_button-width': '34px',
            '--rdp-day_button-height': '34px',
            '--rdp-day_button-border-radius': '10px',
            '--rdp-nav_button-width': '30px',
            '--rdp-nav_button-height': '30px',
            '--rdp-nav-height': '38px',
            '--rdp-dropdown-gap': '0.35rem',
            '--rdp-weekday-opacity': '1',
            '--rdp-weekday-padding': '0.35rem 0',
            fontFamily: 'inherit',
            fontSize: '0.82rem',
          },
          '& .rdp-month_caption': { fontSize: '0.86rem', fontWeight: 700 },
          '& .rdp-dropdown_root': {
            px: 0.75, height: 30, borderRadius: 1.5, border: '1px solid', borderColor: border,
            bgcolor: headerBg, transition: 'border-color 0.15s ease',
            '&:hover': { borderColor: '#0d9488' },
          },
          '& .rdp-dropdown': {
            appearance: 'none', WebkitAppearance: 'none',
            border: 'none', background: 'transparent', outline: 'none',
            fontFamily: 'inherit', fontSize: '0.82rem', fontWeight: 700,
            color: 'text.primary', cursor: 'pointer', py: 0, pl: 0.25, pr: 0.5,
          },
          '& .rdp-chevron': { width: 13, height: 13, fill: '#0d9488' },
          '& .rdp-button_previous, & .rdp-button_next': {
            borderRadius: 1.5, color: '#0d9488', transition: 'background-color 0.15s ease',
            '&:hover, &:focus-visible': { bgcolor: alpha('#0d9488', 0.1), outline: 'none' },
          },
          '& .rdp-weekday': {
            fontSize: '0.66rem', fontWeight: 700, letterSpacing: 0.6,
            textTransform: 'uppercase', color: textSecondary,
          },
          '& .rdp-day_button': {
            fontSize: '0.8rem', fontWeight: 500, borderRadius: '10px',
            transition: 'background-color 0.15s ease, color 0.15s ease',
            '&:hover': { bgcolor: alpha('#0d9488', 0.09) },
          },
          '& .rdp-today:not([data-selected="true"]) .rdp-day_button': {
            color: '#0d9488', fontWeight: 800, bgcolor: alpha('#0d9488', 0.06),
          },
          '& .rdp-selected .rdp-day_button': {
            bgcolor: '#0d9488', color: '#fff', fontWeight: 700,
            '&:hover': { bgcolor: '#0b7f75' },
          },
          '& .rdp-selected': { fontSize: '0.8rem' },
          '& .rdp-outside': { opacity: 0.45 },
        }}>
          <DayPicker
            mode="single"
            captionLayout="dropdown"
            startMonth={new Date(1950, 0)}
            endMonth={new Date(today.getFullYear(), 11)}
            defaultMonth={picked && !isNaN(picked.getTime()) ? picked : new Date(2000, 0)}
            selected={picked && !isNaN(picked.getTime()) ? picked : undefined}
            onSelect={(d) => {
              if (d) {
                const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                setDraft(null)
                onChange(iso)
              }
              setAnchor(null)
            }}
          />
        </Box>
      </Popover>
    </>
  )
}

const sectionCardSx = {
  p: { xs: 2, md: 3 },
  borderRadius: 3,
  border: '1px solid',
  borderColor: 'divider',
  boxShadow: 'none',
} as const

/** One control height across text fields and selects in the Student card. */
const studentFieldSx = { '& .MuiOutlinedInput-root': { height: 48 } } as const

export default function AdmissionWizard() {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const { admissionId } = useParams<{ admissionId: string }>()
  const isEdit = Boolean(admissionId)

  const { data: existing, isLoading: existingLoading } = useAdmission(admissionId)
  const { data: programs = [], isLoading: programsLoading } = usePrograms()
  const { data: batches = [] } = useBatches()
  const { data: campuses = [], isLoading: campusesLoading } = useCampuses()
  const { data: sections = [], isLoading: sectionsLoading } = useSections()
  const { subjects, loading: subjectsLoading } = useSubjects()
  const { data: feeStructures = [], isLoading: feesLoading } = useFeeStructures()
  const { data: terms = [] } = useTerms()
  const { data: settings } = useSettings()
  const termYears = useMemo(
    () => Array.from(new Set(terms.map((tm) => tm.academic_year).filter(Boolean))).sort().reverse(),
    [terms],
  )
  const admissionServices = useMemo(() => {
    const v = settings?.admission_services
    const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : []
    return list.length > 0 ? list : ['DayScholar', 'Residential', 'Semi-Residential', 'Transport']
  }, [settings])
  // Admission types come from Institution Setup (admission_types setting,
  // seeded per institution archetype by the backend until saved). The
  // fallback mirrors the backend's school seed and only applies while the
  // settings call is in flight.
  const admissionTypes = useMemo(() => {
    const v = settings?.admission_types
    const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : []
    return list.length > 0 ? list : ['Regular', 'Transfer / Migration', 'Re-admission']
  }, [settings])
  // Quota/category basis is a separate dimension from admission type and
  // service. An empty list (saved explicitly by the institution) hides it.
  const admissionQuotas = useMemo(() => {
    const v = settings?.admission_quotas
    return Array.isArray(v)
      ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : ['General', 'OBC', 'SC', 'ST', 'EWS']
  }, [settings])
  // Academic year: default to the current fiscal year and never offer a
  // past year. Mirrors the backend floor (current_academic_year); when no
  // configured year is current/future yet, fall back to all configured
  // years so a misconfigured tenant can still admit.
  const fiscalCurrentYear = useMemo(() => {
    const startMonth = typeof settings?.fiscal_year_start_month === 'number'
      ? settings.fiscal_year_start_month
      : 7
    const now = new Date()
    const startYear = now.getMonth() + 1 >= startMonth ? now.getFullYear() : now.getFullYear() - 1
    return `${startYear}-${String(startYear + 1).slice(2)}`
  }, [settings])
  const allowedYears = useMemo(() => {
    const allowed = termYears.filter((y) => y >= fiscalCurrentYear)
    return allowed.length > 0 ? allowed : termYears
  }, [termYears, fiscalCurrentYear])
  const t = useTerminology()
  const createAdmission = useCreateAdmission()
  const commitAdmission = useCommitAdmission()
  const updateAdmission = useUpdateAdmission()

  const [form, setForm] = useState<WizardForm>(EMPTY_FORM)
  const { data: programSettings } = useSettings(
    form.programme_id ? { scope_type: 'program', scope_id: form.programme_id } : undefined,
  )
  const classLevels = Array.isArray(programSettings?.class_levels)
    ? (programSettings.class_levels as unknown[]).filter((x): x is string => typeof x === 'string')
    : Array.isArray(settings?.class_levels)
      ? (settings.class_levels as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
  const [activeStep, setActiveStep] = useState(0)
  const [serverId, setServerId] = useState<string | undefined>(admissionId)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' | 'info' } | null>(null)
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(null)
  const [guardianCountry, setGuardianCountry] = useState<string>('India')
  const [relationOther, setRelationOther] = useState(false)
  const [occupationOther, setOccupationOther] = useState(false)

  // Edit mode: a previously verified guardian phone starts locked.
  useEffect(() => {
    if (existing?.guardian_phone_verified_at && existing?.guardian_phone) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate lock from server detail */
      setVerifiedPhone(existing.guardian_phone)
    }
  }, [existing])

  // Hydrate from local draft first, then merge server detail for edit mode.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- intentional hydration from local draft / server detail */
    // For a brand-new admission always start at the first step so the operator
    // sees the student capture form immediately; a saved draft only restores
    // the entered values, not the step position.
    const local = loadDraft(admissionId)
    if (local) {
      setForm(local.form)
      if (admissionId) {
        setActiveStep(Math.min(Math.max(local.activeStep, 0), STEPS.length - 1))
      } else {
        setActiveStep(0)
      }
      setServerId(local.serverId ?? admissionId)
      setSavedAt(local.savedAt ?? null)
    }
    setHydrated(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [admissionId])

  useEffect(() => {
    if (!isEdit || !existing) return
    /* eslint-disable react-hooks/set-state-in-effect -- merge server detail only when no local draft exists */
    setForm((prev) => {
      const local = loadDraft(admissionId)
      // If local draft exists, keep it - operator may have unsaved edits.
      if (local) return prev
      return { ...EMPTY_FORM, ...fromDetail(existing as unknown as Record<string, unknown>) }
    })
    setServerId(existing.id)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isEdit, existing, admissionId])

  // Autosave local draft.
  useEffect(() => {
    if (!hydrated) return
    const t = window.setTimeout(() => {
      saveDraft(admissionId, { form, activeStep, serverId })
      setSavedAt(new Date().toISOString())
    }, 400)
    return () => window.clearTimeout(t)
  }, [form, activeStep, serverId, admissionId, hydrated])

  const setField = useCallback(<K extends keyof WizardForm>(key: K, value: WizardForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  const errors = useMemo(() => {
    const e: Partial<Record<keyof WizardForm, string>> = {}
    if (!form.first_name.trim()) e.first_name = 'First name is required'
    if (!form.last_name.trim()) e.last_name = 'Last name is required'
    if (!form.student_name.trim() && !form.first_name.trim() && !form.last_name.trim()) e.student_name = 'Student name is required'
    if (form.guardian_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guardian_email.trim())) {
      e.guardian_email = 'Enter a valid email'
    }
    if (form.guardian_phone && !/^[0-9+\-\s()]{7,20}$/.test(form.guardian_phone.trim())) {
      e.guardian_phone = 'Enter a valid phone number'
    }
    if (form.pincode && !/^[0-9A-Za-z\-\s]{3,12}$/.test(form.pincode.trim())) {
      e.pincode = 'Enter a valid pincode'
    }
    if (form.previous_percentage) {
      const n = Number(form.previous_percentage)
      if (!Number.isFinite(n) || n < 0 || n > 100) e.previous_percentage = 'Enter a value between 0 and 100'
    }
    return e
  }, [form])

  const canCreate = form.student_name.trim().length > 0 || (form.first_name.trim().length > 0 && form.last_name.trim().length > 0)

  // Institution setup must exist before a new admission can be placed: a
  // campus, courses (programmes) and sections (class groups). Without them
  // placement was blind free-text and records failed validation server-side.
  // Subjects are needed to teach enrolled students, so they guide rather
  // than gate admission. Editing an existing draft is never gated.
  // Fee structures offered for this admission: the ones Fees configured
  // for the selected course/campus/year (null fields are institution-wide
  // and always apply). No silent fallback to every structure — when none
  // match, the Fee step says so and points at Fees setup.
  const applicableFeeStructures = feeStructures.filter(
    (s) =>
      (!s.programme_id || !form.programme_id || s.programme_id === form.programme_id) &&
      (!s.campus_id || !form.campus_id || s.campus_id === form.campus_id) &&
      (!s.service || !form.category || s.service === form.category) &&
      (!s.academic_year || !form.academic_year || s.academic_year === form.academic_year),
  )
  const selectedFeeStructure = feeStructures.find((s) => s.id === form.fee_structure_id)

  const setupSteps = [
    { key: 'campus', label: 'Campus', detail: 'Site(s) your institution operates from', count: campuses.length, href: '/dashboard/academic/structure', required: true },
    { key: 'programme', label: `${t.program} (course)`, detail: 'Courses you offer, grouped under departments', count: programs.length, href: '/dashboard/academic/structure', required: true },
    { key: 'section', label: 'Section (class group)', detail: 'Class groups students are placed into', count: sections.length, href: '/dashboard/academic/classes', required: true },
    { key: 'fee', label: 'Fee structure', detail: 'Fees configured for a course/batch — needed to agree fees on admission', count: feeStructures.length, href: '/dashboard/academic/fees', required: true },
    { key: 'subject', label: 'Subjects', detail: 'Subjects taught after enrolment', count: subjects.length, href: '/dashboard/academic/classes', required: false },
  ]
  const setupSettled = !campusesLoading && !programsLoading && !sectionsLoading && !subjectsLoading && !feesLoading
  const missingRequired = setupSteps.filter((s) => s.required && s.count === 0)
  const missingLabels = missingRequired.map((s) => s.label).join(', ')
  const setupIncomplete = !isEdit && setupSettled && missingRequired.length > 0

  const persistServerDraft = useCallback(async (navigateToEditOnCreate = true): Promise<string | null> => {
    const payload = toPayload(form)
    if (!payload.student_name) {
      setSnack({ message: 'Student name is required before saving a draft.', severity: 'error' })
      return null
    }
    if (setupIncomplete) {
      setSnack({ message: `Complete institution setup first: ${missingLabels}.`, severity: 'error' })
      return null
    }
    try {
      if (serverId) {
        await updateAdmission.mutateAsync({ admissionId: serverId, payload })
        setSnack({ message: 'Draft saved.', severity: 'success' })
        return serverId
      }
      const created = await createAdmission.mutateAsync(payload)
      setServerId(created.id)
      clearDraft(undefined)
      saveDraft(created.id, { form, activeStep, serverId: created.id })
      setSnack({ message: 'Draft created.', severity: 'success' })
      if (navigateToEditOnCreate) {
        navigate(`/dashboard/academic/admissions/${created.id}/entry`, { replace: true })
      }
      return created.id
    } catch (e: unknown) {
      // If backend update isn't available, keep local draft and be explicit.
      const detail = apiErrorDetail(e, 'Could not save draft.')
      if (serverId) {
        setSnack({ message: `Server save failed: ${detail}. Draft kept locally.`, severity: 'error' })
        return serverId
      }
      setSnack({ message: detail, severity: 'error' })
      return null
    }
  }, [form, serverId, updateAdmission, createAdmission, activeStep, navigate, setupIncomplete, missingLabels])

  const handleSaveDraft = async () => {
    saveDraft(admissionId, { form, activeStep, serverId })
    setSavedAt(new Date().toISOString())
    await persistServerDraft()
  }

  const relationIsOther = relationOther || (Boolean(form.guardian_relation) && !GUARDIAN_RELATIONS.includes(form.guardian_relation))
  const occupationIsOther = occupationOther || (Boolean(form.guardian_occupation) && !GUARDIAN_OCCUPATIONS.includes(form.guardian_occupation))
  const relationSelectValue = relationIsOther ? 'Other' : (form.guardian_relation || '')
  const occupationSelectValue = occupationIsOther ? 'Other' : (form.guardian_occupation || '')
  const stateOptions = guardianCountry === 'India' ? Object.keys(INDIA_STATES) : []
  const cityOptions = guardianCountry === 'India' && form.state_name ? (INDIA_STATES[form.state_name] ?? []) : []
  const phoneLocked = Boolean(verifiedPhone) && verifiedPhone === form.guardian_phone.trim()
  // Once the guardian phone is OTP-verified, the whole identity block
  // (student + guardian + relation + occupation) locks: that verified
  // information is the onboarding source and the fee-collection contact.
  const identityLocked = phoneLocked

  // Per-course placement options. A course with no sections configured
  // in Structure simply has no Section field; the same conditional rule
  // applies to intake batches. Batches with no programme are
  // institution-wide and always offered.
  const sectionsForProgramme = form.programme_id
    ? sections.filter((s) => s.program_id === form.programme_id)
    : []
  const batchesForProgramme = batches.filter(
    (b) => !b.program_id || !form.programme_id || b.program_id === form.programme_id,
  )
  const showSection = Boolean(form.programme_id) && sectionsForProgramme.length > 0
  const showBatch = Boolean(form.programme_id) && batchesForProgramme.length > 0
  // Terms belong to an academic year; the picker only offers terms for the
  // selected year. Active terms are preferred, but a configured draft term
  // is still selectable (enrolment later requires an active one).
  const termsForYear = useMemo(
    () => terms.filter((tm) => !form.academic_year || tm.academic_year === form.academic_year),
    [terms, form.academic_year],
  )

  // Default the academic year to the current fiscal year (forward-only:
  // past years are never offered, matching the backend floor).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- one-time default when the allowed-years list arrives */
    if (!form.academic_year && allowedYears.length > 0) {
      setField('academic_year', allowedYears.includes(fiscalCurrentYear) ? fiscalCurrentYear : allowedYears[0])
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [form.academic_year, allowedYears, fiscalCurrentYear, setField])

  // Keep the term consistent with the academic year. Prefer the active term
  // for that year; never leave a term from another year in the payload.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- keep term aligned with academic year */
    if (termsForYear.length === 0) {
      if (form.term_id) setField('term_id', '')
    } else if (!termsForYear.some((tm) => tm.id === form.term_id)) {
      const preferred = termsForYear.find((tm) => tm.status === 'active') ?? termsForYear[0]
      setField('term_id', preferred.id)
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [form.academic_year, form.term_id, termsForYear, setField])

  // Clear stale placement when the course changes (or on restore): a
  // section/batch that does not belong to the selected course must never
  // ride along into the payload.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- stale placement cleanup on course change */
    if (form.programme_id && form.section_id && sections.length > 0 && !sections.some((s) => s.id === form.section_id && s.program_id === form.programme_id)) {
      setField('section_id', '')
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [form.programme_id, form.section_id, sections, setField])
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- stale placement cleanup on course change */
    if (form.programme_id && form.batch_id) {
      const batch = batches.find((b) => String(b.id) === form.batch_id)
      if (batch?.program_id && batch.program_id !== form.programme_id) {
        setField('batch_id', '')
        setField('batch_year', '')
      }
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [form.programme_id, form.batch_id, batches, setField])

  // The Academic step's must-intake list: every field is a dropdown fed
  // by Institution Setup/Structure, and all of them are required before
  // the operator can move on. Section/batch are required only when the
  // selected course actually has them configured.
  const academicMissing: string[] = []
  if (!allowedYears.includes(form.academic_year)) academicMissing.push('academic year')
  if (termsForYear.length > 0 && !termsForYear.some((tm) => tm.id === form.term_id)) academicMissing.push('academic term')
  if (!admissionTypes.includes(form.admission_type)) academicMissing.push('admission type')
  if (admissionQuotas.length > 0 && !admissionQuotas.includes(form.quota)) academicMissing.push('quota / category')
  if (!form.category) academicMissing.push('admission service')
  if (!form.campus_id) academicMissing.push('campus')
  if (!form.programme_id) academicMissing.push(t.program)
  if (showSection && !form.section_id) academicMissing.push('section')
  if (showBatch && !form.batch_id) academicMissing.push('intake batch')

  // Step sequencing: each step unlocks only when the previous one is
  // complete — Guardian needs a valid Student, Fee needs the Academic
  // context (course) it is priced from, Review comes last.
  const stepValid = (key: StepKey): boolean => {
    if (key === 'student') return !errors.first_name && !errors.last_name
    if (key === 'guardian') return !errors.guardian_phone
    if (key === 'academic') return academicMissing.length === 0
    if (key === 'fee') return applicableFeeStructures.length === 0 || Boolean(form.fee_structure_id)
    return true
  }
  const firstInvalidStep = STEPS.findIndex((s) => !stepValid(s.key))
  const reachableStep = firstInvalidStep === -1 ? STEPS.length - 1 : firstInvalidStep

  useEffect(() => {
    if (activeStep > reachableStep) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- clamp restored step to the unlocked range */
      setActiveStep(reachableStep)
    }
  }, [activeStep, reachableStep])

  const handleNext = () => {
    if (!stepValid(STEPS[activeStep].key)) {
      setSnack({
        message: STEPS[activeStep].key === 'academic'
          ? `Complete the Academic step first: ${academicMissing.join(', ')}.`
          : 'Complete this step before continuing.',
        severity: 'error',
      })
      return
    }
    setActiveStep((s) => Math.min(s + 1, STEPS.length - 1))
  }
  const handleBack = () => setActiveStep((s) => Math.max(s - 1, 0))

  const handleCreate = async () => {
    if (errors.student_name) {
      setActiveStep(0)
      setSnack({ message: errors.student_name, severity: 'error' })
      return
    }
    if (setupIncomplete) {
      setSnack({ message: `Complete institution setup first: ${missingLabels}.`, severity: 'error' })
      return
    }
    const payload = toPayload(form) as Parameters<typeof commitAdmission.mutateAsync>[0]
    try {
      const result = await commitAdmission.mutateAsync(payload)
      clearDraft(admissionId)
      clearDraft(undefined)
      clearDraft(serverId)
      setSnack({
        message: `Admission created — student ${result.student_id ? 'added to Students' : 'registered'}${result.admission_no ? ` (${result.admission_no})` : ''}.`,
        severity: 'success',
      })
      // Land on the admissions list, not Students: admission operators
      // (e.g. a desk-only accountant on a tenant without attendance_core)
      // have no Students navigation entry and would hit the permission
      // gate. Delay so the local success snackbar is actually seen
      // before this wizard unmounts.
      window.setTimeout(() => navigate('/dashboard/academic/admissions', { replace: true }), 1200)
    } catch (e: unknown) {
      setSnack({ message: apiErrorDetail(e, 'Could not create admission.'), severity: 'error' })
    }
  }


  const stepHasIssue = (key: StepKey) => {
    if (key === 'student') return Boolean(errors.first_name || errors.last_name)
    if (key === 'guardian') return Boolean(errors.guardian_email || errors.guardian_phone || errors.pincode)
    if (key === 'academic') return Boolean(errors.previous_percentage) || setupIncomplete
    return false
  }

  if (isEdit && existingLoading && !hydrated) {
    return <Box sx={{ p: 3 }}><Typography color="text.secondary">Loading admission...</Typography></Box>
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1240, mx: 'auto' }}>
      <Reveal>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} sx={{ mb: 2 }}>
          <Box>
            <Button
              startIcon={<ArrowLeft size={16} />}
              onClick={() => navigate('/dashboard/academic/admissions')}
              sx={{ mb: 1, px: 0 }}
            >
              Back to admissions
            </Button>
            <Typography variant="h5" fontWeight={700}>
              {isEdit ? 'Edit admission draft' : 'New admission'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Capture details in steps. You can move back and forth, skip optional sections, and save draft anytime.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <Chip
              size="small"
              variant="outlined"
              label={savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString()}` : 'Not saved yet'}
            />
          </Stack>
        </Stack>
      </Reveal>

      {!isEdit && (!setupSettled || setupIncomplete) && (
        <Reveal delay={0.02}>
          <Card sx={{ ...sectionCardSx, mb: 2, borderColor: setupIncomplete ? 'warning.main' : 'divider' }}>
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>Institution Settings before admissions</Typography>
                <Typography variant="body2" color="text.secondary">
                  An admission places a student into your campus, course and section — set those up first, in this order, so the record validates. Subjects come after enrolment, when classes begin.
                </Typography>
              </Box>
              {!setupSettled ? (
                <Typography variant="body2" color="text.secondary">Checking institution setup…</Typography>
              ) : setupSteps.map((step, i) => (
                <Stack key={step.key} direction="row" alignItems="center" spacing={1.5}>
                  <Box sx={{ width: 26, height: 26, flexShrink: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', ...(step.count > 0 ? { bgcolor: 'success.light', color: 'success.contrastText' } : { bgcolor: 'warning.light', color: 'warning.contrastText' }) }}>
                    {step.count > 0 ? <CheckCircle2 size={15} /> : <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>}
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={600}>{step.label}{step.required ? '' : ' (after admission)'}</Typography>
                    <Typography variant="caption" color="text.secondary">{step.detail}</Typography>
                  </Box>
                  {step.count > 0 ? (
                    <Chip size="small" color="success" variant="outlined" label={`${step.count} set up`} />
                  ) : (
                    <Button size="small" variant="outlined" color="warning" onClick={() => navigate(step.href)}>Set up</Button>
                  )}
                </Stack>
              ))}
              {setupIncomplete && (
                <Alert severity="warning" variant="outlined" icon={<AlertTriangle size={18} />}>
                  Complete the steps above ({missingLabels}) before saving an admission. You can keep filling the form — it autosaves locally.
                </Alert>
              )}
            </Stack>
          </Card>
        </Reveal>
      )}

      <Reveal delay={0.04}>
        <Card sx={{ ...sectionCardSx, mb: 2 }}>
          <Stepper nonLinear activeStep={activeStep} alternativeLabel>
            {STEPS.map((step, index) => (
              <Step key={step.key} completed={!stepHasIssue(step.key) && index < activeStep}>
                <StepButton color="inherit" disabled={index > reachableStep} onClick={() => setActiveStep(index)}>
                  <StepLabel
                    error={stepHasIssue(step.key)}
                    optional={step.optional ? <Typography variant="caption">Optional</Typography> : undefined}
                  >
                    {step.label}
                  </StepLabel>
                </StepButton>
              </Step>
            ))}
          </Stepper>
        </Card>
      </Reveal>

      <Reveal delay={0.08}>
        <Card sx={sectionCardSx}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, mb: 3, flexWrap: 'wrap' }}>
            <Box>
              <Typography variant="h6" fontWeight={700}>{STEPS[activeStep].label}</Typography>
              <Typography variant="body2" color="text.secondary">{STEPS[activeStep].description}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                {activeStep === 0 && 'Enter the student\'s name and basic details.'}
                {activeStep === 1 && 'Enter guardian and address details. All fields are optional; use "Next" or "Skip step".'}
                {activeStep === 2 && 'Set admission placement and previous education. Use "Next" to continue.'}
                {activeStep === 3 && 'Pick the fee structure for this admission. Medical and other details are completed after creation.'}
                {activeStep === 4 && 'Review the summary and click "Create Admission" to register the student directly.'}
              </Typography>
            </Box>
            {activeStep === 0 && (
              <Box sx={{ px: 2, py: 1, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', minWidth: 190 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6 }}>
                  Admission date
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {form.admission_date
                    ? new Date(`${form.admission_date}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
                    : new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </Typography>
              </Box>
            )}
          </Box>

          {STEPS[activeStep].key === 'student' && (
            <Box>
              {/* Live identity preview — initials follow the typed name */}
              <Stack
                direction="row" spacing={1.5} alignItems="center"
                sx={{ p: 1.5, mb: 3, borderRadius: 2, bgcolor: headerBg, border: '1px solid', borderColor: border }}
              >
                <Avatar sx={{ width: 42, height: 42, bgcolor: alpha('#0d9488', 0.12), color: '#0d9488', fontWeight: 700, fontSize: '0.86rem', border: `1px solid ${alpha('#0d9488', 0.25)}` }}>
                  {((form.first_name?.trim()[0] ?? '') + (form.last_name?.trim()[0] ?? '') || '?').toUpperCase()}
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                    {[form.first_name, form.middle_name, form.last_name].filter(Boolean).join(' ').trim() || 'Student name preview'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {identityLocked ? 'Identity verified — locked for onboarding and fees' : 'Enter the name exactly as on the birth certificate'}
                  </Typography>
                </Box>
                {identityLocked && <Lock size={15} color="#10b981" />}
              </Stack>

              <Typography variant="caption" sx={{ display: 'block', mb: 1.25, color: 'text.secondary', fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Student name
              </Typography>
              <FieldRow>
                <F sm={4}><TextField label="First name" value={form.first_name} onChange={(e) => setField('first_name', e.target.value)} fullWidth required disabled={identityLocked} error={Boolean(errors.first_name)} helperText={errors.first_name} sx={studentFieldSx} /></F>
                <F sm={4}><TextField label="Middle name" value={form.middle_name} onChange={(e) => setField('middle_name', e.target.value)} fullWidth disabled={identityLocked} sx={studentFieldSx} /></F>
                <F sm={4}><TextField label="Last name" value={form.last_name} onChange={(e) => setField('last_name', e.target.value)} fullWidth required disabled={identityLocked} error={Boolean(errors.last_name)} helperText={errors.last_name} sx={studentFieldSx} /></F>
              </FieldRow>

              <Divider sx={{ my: 2.5 }} />

              <Typography variant="caption" sx={{ display: 'block', mb: 1.25, color: 'text.secondary', fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Personal details
              </Typography>
              <FieldRow>
                <F sm={4}><DobField value={form.dob} onChange={(v) => setField('dob', v)} disabled={identityLocked} /></F>
                <F sm={4}>
                  <FormControl fullWidth disabled={identityLocked} sx={studentFieldSx}>
                    <InputLabel>Gender</InputLabel>
                    <Select label="Gender" value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                      <MenuItem value="">Not specified</MenuItem>
                      <MenuItem value="male">Male</MenuItem>
                      <MenuItem value="female">Female</MenuItem>
                      <MenuItem value="other">Other</MenuItem>
                    </Select>
                  </FormControl>
                </F>
                <F sm={4}>
                  <FormControl fullWidth disabled={identityLocked} sx={studentFieldSx}>
                    <InputLabel>Blood group</InputLabel>
                    <Select label="Blood group" value={form.blood_group} onChange={(e) => setField('blood_group', e.target.value)}>
                      <MenuItem value="">Not specified</MenuItem>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
                    </Select>
                  </FormControl>
                </F>
              </FieldRow>

              <Divider sx={{ my: 2.5 }} />

              <Typography variant="caption" sx={{ display: 'block', mb: 1.25, color: 'text.secondary', fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Admission number
              </Typography>
              <FieldRow>
                <F sm={4}>
                  <TextField
                    label="Admission number"
                    value={form.admission_no}
                    onChange={(e) => setField('admission_no', e.target.value)}
                    fullWidth
                    sx={studentFieldSx}
                  />
                </F>
              </FieldRow>
            </Box>
          )}

          {STEPS[activeStep].key === 'guardian' && (
            <Box>
              {identityLocked && (
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 1.5, mb: 2.5, borderRadius: 2, bgcolor: headerBg, border: '1px solid', borderColor: border }}>
                  <Avatar sx={{ width: 40, height: 40, bgcolor: alpha('#0d9488', 0.12), color: '#0d9488', fontWeight: 700, fontSize: '0.84rem', border: `1px solid ${alpha('#0d9488', 0.25)}` }}>
                    {((form.guardian_name?.trim()[0] ?? '') || '?').toUpperCase()}
                  </Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                      {form.guardian_name?.trim() || 'Guardian name preview'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Identity verified — guardian details locked for onboarding and fees
                    </Typography>
                  </Box>
                  <Lock size={15} color="#10b981" />
                </Stack>
              )}

              <Typography variant="caption" sx={{ display: 'block', mb: 1.25, color: 'text.secondary', fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Guardian
              </Typography>
              <FieldRow>
                <F sm={4}><TextField label="Guardian name" value={form.guardian_name} onChange={(e) => setField('guardian_name', e.target.value)} fullWidth disabled={identityLocked} sx={studentFieldSx} /></F>
                <F sm={4}>
                  <FormControl fullWidth sx={studentFieldSx}>
                    <InputLabel shrink>Relation</InputLabel>
                    <Select
                      label="Relation"
                      disabled={identityLocked}
                      value={relationSelectValue}
                      onChange={(e) => {
                        const v = e.target.value
                        if (v === 'Other') { setRelationOther(true); setField('guardian_relation', '') }
                        else { setRelationOther(false); setField('guardian_relation', v) }
                      }}
                    >
                      <MenuItem value="">Select relation</MenuItem>
                      {GUARDIAN_RELATIONS.filter((r) => r !== 'Other').map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                      <MenuItem value="Other">Other</MenuItem>
                    </Select>
                  </FormControl>
                </F>
                <F sm={4}>
                  <FormControl fullWidth sx={studentFieldSx}>
                    <InputLabel shrink>Occupation</InputLabel>
                    <Select
                      label="Occupation"
                      disabled={identityLocked}
                      value={occupationSelectValue}
                      onChange={(e) => {
                        const v = e.target.value
                        if (v === 'Other') { setOccupationOther(true); setField('guardian_occupation', '') }
                        else { setOccupationOther(false); setField('guardian_occupation', v) }
                      }}
                    >
                      <MenuItem value="">Select occupation</MenuItem>
                      {GUARDIAN_OCCUPATIONS.filter((o) => o !== 'Other').map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                      <MenuItem value="Other">Other</MenuItem>
                    </Select>
                  </FormControl>
                </F>
                {relationIsOther && (
                  <F sm={4}><TextField label="Specify relation" value={form.guardian_relation} onChange={(e) => setField('guardian_relation', e.target.value)} fullWidth disabled={identityLocked} placeholder="e.g. Grandmother" sx={studentFieldSx} /></F>
                )}
                {occupationIsOther && (
                  <F sm={4}><TextField label="Specify occupation" value={form.guardian_occupation} onChange={(e) => setField('guardian_occupation', e.target.value)} fullWidth disabled={identityLocked} placeholder="e.g. Driver" sx={studentFieldSx} /></F>
                )}
                <F sm={6}>
                  <TextField
                    label="Guardian phone (WhatsApp)"
                    value={form.guardian_phone}
                    onChange={(e) => {
                      setField('guardian_phone', e.target.value)
                      if (verifiedPhone && e.target.value.trim() !== verifiedPhone) setVerifiedPhone(null)
                    }}
                    fullWidth
                    disabled={phoneLocked}
                    error={Boolean(errors.guardian_phone)}
                    helperText={phoneLocked ? 'Verified — locked' : errors.guardian_phone || 'WhatsApp number for OTP verification (optional)'}
                    sx={studentFieldSx}
                    InputProps={phoneLocked ? { endAdornment: <InputAdornment position="end"><CheckCircle2 size={16} color="#10b981" /></InputAdornment> } : undefined}
                  />
                </F>
                <F sm={6}><TextField label="Email" value={form.guardian_email} onChange={(e) => setField('guardian_email', e.target.value)} fullWidth disabled={identityLocked} error={Boolean(errors.guardian_email)} helperText={errors.guardian_email} sx={studentFieldSx} /></F>
              </FieldRow>

              <Box sx={{ mt: 2, px: 1.5, py: 1.25, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: headerBg }}>
                <GuardianOtpVerification
                  phone={form.guardian_phone}
                  parentName={form.guardian_name}
                  studentName={form.student_name}
                  verifiedAt={existing?.guardian_phone_verified_at ?? null}
                  notify={(message, severity) => setSnack({ message, severity })}
                  onVerified={() => setVerifiedPhone(form.guardian_phone.trim())}
                  onReset={() => setVerifiedPhone(null)}
                />
              </Box>

              <Divider sx={{ my: 2 }} />

              <Typography variant="caption" sx={{ display: 'block', mb: 1.25, color: 'text.secondary', fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Residence address
              </Typography>
              <FieldRow>
                <F sm={3}>
                  <Autocomplete
                    options={[...COUNTRIES]}
                    value={guardianCountry}
                    onChange={(_, v) => { setGuardianCountry(v || 'India'); if ((v || 'India') !== 'India') { setField('state_name', ''); setField('city', '') } }}
                    disableClearable
                    sx={studentFieldSx}
                    renderInput={(params) => <TextField {...params} label="Country of residence" sx={studentFieldSx} />}
                  />
                </F>
                <F sm={3}>
                  <Autocomplete
                    freeSolo
                    options={stateOptions}
                    value={form.state_name || ''}
                    onChange={(_, v) => { const next = typeof v === 'string' ? v : ''; setField('state_name', next); setField('city', '') }}
                    onInputChange={(_, v, reason) => { if (reason === 'input' || reason === 'clear') setField('state_name', v) }}
                    sx={studentFieldSx}
                    renderInput={(params) => <TextField {...params} label="State" sx={studentFieldSx} />}
                  />
                </F>
                <F sm={3}>
                  <Autocomplete
                    freeSolo
                    options={cityOptions}
                    value={form.city || ''}
                    onChange={(_, v) => setField('city', typeof v === 'string' ? v : '')}
                    onInputChange={(_, v, reason) => { if (reason === 'input' || reason === 'clear') setField('city', v) }}
                    sx={studentFieldSx}
                    renderInput={(params) => <TextField {...params} label="City" sx={studentFieldSx} />}
                  />
                </F>
                <F sm={3}><TextField label="Pincode" value={form.pincode} onChange={(e) => setField('pincode', e.target.value)} fullWidth error={Boolean(errors.pincode)} helperText={errors.pincode} sx={studentFieldSx} /></F>
                <F sm={12}><TextField label="Address" value={form.address} onChange={(e) => setField('address', e.target.value)} fullWidth multiline minRows={1} sx={studentFieldSx} /></F>
              </FieldRow>

              <Divider sx={{ my: 2 }} />

              <Typography variant="caption" sx={{ display: 'block', mb: 1.25, color: 'text.secondary', fontWeight: 700, letterSpacing: 0.7, textTransform: 'uppercase', fontSize: '0.68rem' }}>
                Emergency & performance contacts
              </Typography>
              <FieldRow>
                <F sm={4}><TextField label="Emergency contact name" value={form.emergency_name} onChange={(e) => setField('emergency_name', e.target.value)} fullWidth sx={studentFieldSx} /></F>
                <F sm={4}><TextField label="Emergency phone" value={form.emergency_phone} onChange={(e) => setField('emergency_phone', e.target.value)} fullWidth sx={studentFieldSx} /></F>
                <F sm={4}><TextField label="Emergency email" value={form.emergency_email} onChange={(e) => setField('emergency_email', e.target.value)} fullWidth sx={studentFieldSx} /></F>
                <F sm={4}><TextField label="Performance contact name" value={form.performance_name} onChange={(e) => setField('performance_name', e.target.value)} fullWidth sx={studentFieldSx} /></F>
                <F sm={4}><TextField label="Performance phone" value={form.performance_phone} onChange={(e) => setField('performance_phone', e.target.value)} fullWidth sx={studentFieldSx} /></F>
              </FieldRow>
            </Box>
          )}

          {STEPS[activeStep].key === 'academic' && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>1 · Admission placement</Typography>
                <FieldRow>
                  <F sm={3}>
                    <FormControl fullWidth required>
                      <InputLabel shrink>Academic year</InputLabel>
                      <Select displayEmpty label="Academic year" value={allowedYears.includes(form.academic_year) ? form.academic_year : ''} onChange={(e) => setField('academic_year', e.target.value)}>
                        <MenuItem value="" disabled>Select academic year</MenuItem>
                        {allowedYears.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth required={termsForYear.length > 0}>
                      <InputLabel shrink>Academic term</InputLabel>
                      <Select displayEmpty label="Academic term" value={termsForYear.some((tm) => tm.id === form.term_id) ? form.term_id : ''} onChange={(e) => setField('term_id', e.target.value)}>
                        <MenuItem value="" disabled>{termsForYear.length ? 'Select term' : 'No term configured'}</MenuItem>
                        {termsForYear.map((tm) => <MenuItem key={tm.id} value={tm.id}>{tm.name || `${tm.academic_year} · ${tm.semester}`}</MenuItem>)}
                      </Select>
                      <FormHelperText>{termsForYear.length ? 'From your configured academic terms; enrolment needs an active term' : 'Configure terms in Structure first'}</FormHelperText>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth required>
                      <InputLabel shrink>Admission type</InputLabel>
                      <Select displayEmpty label="Admission type" value={admissionTypes.includes(form.admission_type) ? form.admission_type : ''} onChange={(e) => setField('admission_type', e.target.value)}>
                        <MenuItem value="" disabled>Select admission type</MenuItem>
                        {admissionTypes.map((ty) => <MenuItem key={ty} value={ty}>{ty}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  {admissionQuotas.length > 0 && (
                    <F sm={3}>
                      <FormControl fullWidth required>
                        <InputLabel shrink>Quota / category</InputLabel>
                        <Select displayEmpty label="Quota / category" value={admissionQuotas.includes(form.quota) ? form.quota : ''} onChange={(e) => setField('quota', e.target.value)}>
                          <MenuItem value="" disabled>Select quota</MenuItem>
                          {admissionQuotas.map((q) => <MenuItem key={q} value={q}>{q}</MenuItem>)}
                        </Select>
                        <FormHelperText>Reservation basis — separate from type and service</FormHelperText>
                      </FormControl>
                    </F>
                  )}
                  <F sm={3}>
                    <FormControl fullWidth required>
                      <InputLabel shrink>Admission service</InputLabel>
                      <Select displayEmpty label="Admission service" value={form.category} onChange={(e) => setField('category', e.target.value)}>
                        <MenuItem value="" disabled>Select service</MenuItem>
                        {admissionServices.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                      </Select>
                      <FormHelperText>Day scholar, residential, transport… — set in Institution Settings; drives the fee step</FormHelperText>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth required>
                      <InputLabel shrink>Campus</InputLabel>
                      <Select displayEmpty label="Campus" value={form.campus_id || ''} onChange={(e) => setField('campus_id', e.target.value)}>
                        <MenuItem value="" disabled>Select campus</MenuItem>
                        {campuses.map((c) => <MenuItem key={c.id} value={c.id}>{c.name || c.code || c.id}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                </FieldRow>
              </Box>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>2 · Intake & section</Typography>
                <FieldRow>
                  <F sm={3}>
                    <FormControl fullWidth required>
                      <InputLabel shrink>{`${t.program} (course)`}</InputLabel>
                      <Select displayEmpty label={`${t.program} (course)`} value={form.programme_id || ''} onChange={(e) => {
                        const programmeId = e.target.value
                        setField('programme_id', programmeId)
                        if (form.section_id && !sections.some((s) => s.id === form.section_id && s.program_id === programmeId)) {
                          setField('section_id', '')
                        }
                      }}>
                        <MenuItem value="" disabled>{`Select ${t.program}`}</MenuItem>
                        {programs.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth>
                      <InputLabel shrink>{t.class} level</InputLabel>
                      <Select
                        displayEmpty
                        label={`${t.class} level`}
                        value={form.class_level || ''}
                        onChange={(e) => setField('class_level', e.target.value)}
                      >
                        <MenuItem value="">No {t.class.toLowerCase()} level</MenuItem>
                        {classLevels.map((level) => <MenuItem key={level} value={level}>{level}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  {showSection && (
                    <F sm={3}>
                      <FormControl fullWidth required>
                        <InputLabel shrink>Section</InputLabel>
                        <Select displayEmpty label="Section" value={form.section_id || ''} onChange={(e) => setField('section_id', e.target.value)}>
                          <MenuItem value="" disabled>Select section</MenuItem>
                          {sectionsForProgramme.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                        </Select>
                      </FormControl>
                    </F>
                  )}
                  {showBatch && (
                    <>
                      <F sm={3}>
                        <FormControl fullWidth required>
                          <InputLabel shrink>Intake batch</InputLabel>
                          <Select displayEmpty label="Intake batch" value={form.batch_id || ''} onChange={(e) => {
                            const batchId = e.target.value
                            setField('batch_id', batchId)
                            const batch = batchesForProgramme.find((b) => String(b.id) === batchId)
                            if (batch) setField('batch_year', String(batch.admission_year))
                          }}>
                            <MenuItem value="" disabled>Select intake batch</MenuItem>
                            {batchesForProgramme.map((b) => <MenuItem key={b.id} value={String(b.id)}>{b.code} · {b.name}</MenuItem>)}
                          </Select>
                        </FormControl>
                      </F>
                      <F sm={3}>
                        <TextField
                          label="Batch year"
                          type="number"
                          value={form.batch_year}
                          onChange={(e) => setField('batch_year', e.target.value)}
                          fullWidth
                          disabled={Boolean(form.batch_id)}
                          helperText={form.batch_id ? 'Derived from the intake batch' : undefined}
                        />
                      </F>
                    </>
                  )}
                  {!form.programme_id && (
                    <F sm={12}>
                      <Typography variant="caption" color="text.secondary">
                        Choose a course above — its sections and intake batches appear here.
                      </Typography>
                    </F>
                  )}
                  {Boolean(form.programme_id) && !showSection && !showBatch && (
                    <F sm={12}>
                      <Typography variant="caption" color="text.secondary">
                        No sections or intake batches are configured for this course in Structure setup — nothing to choose here.
                      </Typography>
                    </F>
                  )}
                </FieldRow>
              </Box>
              <Divider />
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Previous education</Typography>
                <FieldRow>
                  <F sm={4}><TextField label="Previous school" value={form.previous_school} onChange={(e) => setField('previous_school', e.target.value)} fullWidth /></F>
                  <F sm={2}><TextField label="Class" value={form.previous_class} onChange={(e) => setField('previous_class', e.target.value)} fullWidth /></F>
                  <F sm={2}><TextField label="Board" value={form.previous_board} onChange={(e) => setField('previous_board', e.target.value)} fullWidth /></F>
                  <F sm={2}><TextField label="Percentage" type="number" value={form.previous_percentage} onChange={(e) => setField('previous_percentage', e.target.value)} fullWidth error={Boolean(errors.previous_percentage)} helperText={errors.previous_percentage} /></F>
                  <F sm={2}><TextField label="Year" type="number" value={form.previous_year} onChange={(e) => setField('previous_year', e.target.value)} fullWidth /></F>
                </FieldRow>
              </Box>
            </Stack>
          )}

          {STEPS[activeStep].key === 'fee' && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Fee structure</Typography>
                {feeStructures.length === 0 ? (
                  <Alert
                    severity="warning"
                    variant="outlined"
                    action={<Button size="small" onClick={() => navigate('/dashboard/academic/fees')}>Set up fees</Button>}
                  >
                    No fee structures configured yet. Create one in Fees first — admissions need a fee structure to agree fees.
                  </Alert>
                ) : applicableFeeStructures.length === 0 ? (
                  <Alert
                    severity="warning"
                    variant="outlined"
                    action={<Button size="small" onClick={() => navigate('/dashboard/academic/fees')}>Set up fees</Button>}
                  >
                    No fee structure is configured for the selected course, campus and academic year yet. Create one in Fees for this combination first.
                  </Alert>
                ) : (
                  <>
                    <FormControl fullWidth size="small">
                      <InputLabel>Fee structure</InputLabel>
                      <Select label="Fee structure" value={form.fee_structure_id} onChange={(e) => setField('fee_structure_id', e.target.value)}>
                        {applicableFeeStructures.map((s) => (
                          <MenuItem key={s.id} value={s.id}>{s.name} ({s.code}) · ₹{s.total.toLocaleString()}</MenuItem>
                        ))}
                      </Select>
                      <FormHelperText>
                        {form.programme_id
                          ? `Structures configured in Fees for the selected course, campus and academic year. Service chosen in the Academic step: ${form.category || '—'}.`
                          : 'Pick a structure — course-specific ones appear after choosing a course in the Academic step.'} Final agreement happens after Submit, from the admissions list.
                      </FormHelperText>
                    </FormControl>
                    {selectedFeeStructure && (
                      <Card variant="outlined" sx={{ p: 2, mt: 2 }}>
                        <Stack spacing={0.75}>
                          <Typography variant="body2"><strong>{selectedFeeStructure.name}</strong> ({selectedFeeStructure.code})</Typography>
                          {form.category && (
                            <Typography variant="body2" color="text.secondary">
                              Admission service: {form.category}
                            </Typography>
                          )}
                          {selectedFeeStructure.lines && selectedFeeStructure.lines.length > 0 ? (
                            <Stack spacing={0.25}>
                              {selectedFeeStructure.lines.map((line) => (
                                <Typography key={line.head_id} variant="body2" color={line.amount < 0 ? 'success.main' : 'text.secondary'}>
                                  {line.head_name || 'Fee head'}: {line.amount < 0 ? `−₹${Math.abs(line.amount).toLocaleString()}` : `₹${line.amount.toLocaleString()}`}
                                </Typography>
                              ))}
                              {(selectedFeeStructure.discount_total ?? 0) < 0 && (
                                <>
                                  <Typography variant="body2" color="text.secondary">
                                    Subtotal: ₹{(selectedFeeStructure.subtotal ?? selectedFeeStructure.total).toLocaleString()}
                                  </Typography>
                                  <Typography variant="body2" fontWeight={700} color="success.main">
                                    Discount: −₹{Math.abs(selectedFeeStructure.discount_total ?? 0).toLocaleString()}
                                  </Typography>
                                </>
                              )}
                            </Stack>
                          ) : null}
                          <Typography variant="body2" fontWeight={700}>
                            Total payable: ₹{selectedFeeStructure.total.toLocaleString()}
                            {selectedFeeStructure.line_count != null ? ` · ${selectedFeeStructure.line_count} line item(s)` : ''}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Discounts and concessions are configured in Fees — this step only displays what the structure contains.
                          </Typography>
                          {(selectedFeeStructure.academic_year || selectedFeeStructure.effective_from) && (
                            <Typography variant="caption" color="text.secondary">
                              {[selectedFeeStructure.academic_year, selectedFeeStructure.effective_from ? `from ${selectedFeeStructure.effective_from}` : null].filter(Boolean).join(' · ')}
                            </Typography>
                          )}
                        </Stack>
                      </Card>
                    )}
                  </>
                )}
              </Box>
              <Divider />
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Intake source</Typography>
                <FieldRow>
                  <F sm={3}><TextField label="Source" value={form.source} onChange={(e) => setField('source', e.target.value)} fullWidth placeholder="Walk-in / Referral / ..." /></F>
                  <F sm={3}><TextField label="Campaign" value={form.campaign} onChange={(e) => setField('campaign', e.target.value)} fullWidth /></F>
                  <F sm={3}><TextField label="Counsellor" value={form.counsellor} onChange={(e) => setField('counsellor', e.target.value)} fullWidth /></F>
                  <F sm={3}><TextField label="Enquiry fee" type="number" value={form.enquiry_fee} onChange={(e) => setField('enquiry_fee', e.target.value)} fullWidth /></F>
                  <F sm={12}><TextField label="Remarks" value={form.remarks} onChange={(e) => setField('remarks', e.target.value)} fullWidth multiline minRows={3} /></F>
                </FieldRow>
              </Box>
            </Stack>
          )}

          {STEPS[activeStep].key === 'review' && (
            <Stack spacing={2}>
              <Alert severity={canCreate && !setupIncomplete ? 'success' : 'warning'} variant="outlined">
                {setupIncomplete
                  ? 'Institution Settings is incomplete — add the missing campus, course or section above before saving.'
                  : canCreate
                    ? 'Required information is present. You can save this admission draft now.'
                    : 'Student name is required before the draft can be created.'}
              </Alert>
              <Grid container spacing={2}>
                {[
                  ['Student', [form.first_name, form.middle_name, form.last_name].filter(Boolean).join(' ') || form.student_name || '—'],
                  ['DOB / Gender', [form.dob || '—', form.gender || '—'].join(' / ')],
                  ['Guardian', form.guardian_name || '—'],
                  ['Contact', [form.guardian_phone, form.guardian_email].filter(Boolean).join(' · ') || '—'],
                  ['Address', [form.address, form.city, form.state_name, form.pincode].filter(Boolean).join(', ') || '—'],
                  ['Placement', [
                    form.admission_type,
                    campuses.find((c) => c.id === form.campus_id)?.name || form.campus_id,
                    programs.find((p) => p.id === form.programme_id)?.name || form.programme_id,
                    sections.find((s) => s.id === form.section_id)?.name || form.section_id,
                  ].filter(Boolean).join(' · ') || '—'],
                  ['Academic term', termsForYear.find((tm) => tm.id === form.term_id)?.name || form.academic_year || '—'],
                  ['Quota / category', form.quota || '—'],
                  ['Admission service', form.category || '—'],
                  ['Fee structure', selectedFeeStructure ? `${selectedFeeStructure.name} (₹${selectedFeeStructure.total.toLocaleString()})` : 'Not selected'],
                  ['Previous education', [form.previous_school, form.previous_class, form.previous_board].filter(Boolean).join(' · ') || '—'],
                  ['Source', [form.source, form.campaign, form.counsellor].filter(Boolean).join(' · ') || '—'],
                ].map(([label, value]) => (
                  <Grid key={label} size={{ xs: 12, sm: 6 }}>
                    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: (t) => alpha(t.palette.primary.main, 0.03), border: '1px solid', borderColor: 'divider' }}>
                      <Typography variant="caption" color="text.secondary">{label}</Typography>
                      <Typography variant="body2" fontWeight={600}>{value}</Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
              <Divider />
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Documents</Typography>
                <Typography variant="body2" color="text.secondary">
                  Mandatory documents — Birth Certificate, Transfer Certificate, Student Aadhaar, Passport Photo,
                  Previous Report Card — are uploaded and verified after the draft is created (Documents tab).
                  Approval stays blocked until all five are verified.
                </Typography>
              </Box>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Button
                  variant="outlined"
                  disabled={!serverId}
                  onClick={() => serverId && printAdmissionForm(serverId).catch((e: unknown) =>
                    setSnack({ severity: 'error', message: apiErrorDetail(e, 'Could not open the admission form for printing.') }))}
                >
                  Print / download admission form
                </Button>
                {!serverId && (
                  <Typography variant="caption" color="text.secondary">
                    Save the draft first to print the form here.
                  </Typography>
                )}
              </Stack>
              <FormHelperText>
                Creating an admission registers the student immediately. Remaining guardian details are collected later through the parent WhatsApp onboarding link.
              </FormHelperText>
            </Stack>
          )}

          <Divider sx={{ my: 3 }} />

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            sx={{
              position: 'sticky',
              bottom: 0,
              bgcolor: 'background.paper',
              pt: 2,
              pb: 1,
              zIndex: 1,
            }}
          >
            <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
              <Button variant="outlined" startIcon={<Save size={16} />} onClick={handleSaveDraft} disabled={createAdmission.isPending || updateAdmission.isPending || setupIncomplete}>
                Save draft
              </Button>
              {setupIncomplete && (
                <Typography variant="caption" color="warning.main">
                  Finish institution setup above to enable saving.
                </Typography>
              )}
              {STEPS[activeStep].optional && activeStep < STEPS.length - 1 && (
                <Button variant="text" startIcon={<SkipForward size={16} />} onClick={handleNext}>
                  Skip step
                </Button>
              )}
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button variant="text" disabled={activeStep === 0} onClick={handleBack} startIcon={<ArrowLeft size={16} />}>
                Back
              </Button>
              {activeStep < STEPS.length - 1 ? (
                <Button variant="contained" onClick={handleNext} disabled={!stepValid(STEPS[activeStep].key)} endIcon={<ArrowRight size={16} />}>
                  Next
                </Button>
              ) : (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleCreate}
                  disabled={!canCreate || commitAdmission.isPending || createAdmission.isPending || updateAdmission.isPending || setupIncomplete}
                  startIcon={serverId ? <CheckCircle2 size={16} /> : <FilePlus2 size={16} />}
                >
                  {serverId ? 'Create Admission' : 'Create Admission'}
                </Button>
              )}
            </Stack>
          </Stack>
        </Card>
      </Reveal>

      <Snackbar open={Boolean(snack)} autoHideDuration={4000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)} variant="filled">{snack.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

// AUDITMARKER12345

