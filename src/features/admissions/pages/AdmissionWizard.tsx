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
  Box,
  Button,
  Card,
  Chip,
  Divider,
  FormControl,
  FormHelperText,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Step,
  StepButton,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material'
import { alpha } from '@mui/material/styles'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import dayjs from 'dayjs'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  Save,
  SkipForward,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSections } from '@hooks/useApi'
import { useCampuses } from '../../structure/api/useStructure'
import { Reveal } from '@shared/components/Reveal'
import {
  useAdmission,
  useCreateAdmission,
  useUpdateAdmission,
  type AdmissionCreatePayload,
} from '../hooks/useAdmissions'

type StepKey = 'student' | 'guardian' | 'academic' | 'background' | 'review'

interface WizardForm {
  student_name: string
  surname: string
  full_name: string
  dob: string
  gender: string
  blood_group: string
  guardian_name: string
  guardian_relation: string
  phone_country_code: string
  guardian_phone: string
  guardian_email: string
  country: string
  guardian_occupation: string
  address: string
  city: string
  state_name: string
  pincode: string
  programme_id: string
  campus_id: string
  section_id: string
  batch_year: string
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
  surname: '',
  full_name: '',
  dob: '',
  gender: '',
  blood_group: '',
  guardian_name: '',
  guardian_relation: '',
  phone_country_code: '+91',
  guardian_phone: '',
  guardian_email: '',
  country: 'India',
  guardian_occupation: '',
  address: '',
  city: '',
  state_name: '',
  pincode: '',
  programme_id: '',
  campus_id: '',
  section_id: '',
  batch_year: '',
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

const COUNTRIES = ['India', 'USA', 'UK', 'Canada', 'Australia', 'Other']

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Delhi', 'Chandigarh', 'Puducherry', 'Jammu & Kashmir',
  'Ladakh',
]

const STATE_CITIES: Record<string, string[]> = {
  'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar', 'Khammam', 'Ramagundam', 'Mahbubnagar', 'Nalgonda', 'Adilabad', 'Suryapet'],
  'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Rajahmundry', 'Tirupati', 'Kakinada', 'Kadapa', 'Anantapur'],
  'Karnataka': ['Bengaluru', 'Mysuru', 'Hubli', 'Mangaluru', 'Belagavi', 'Davanagere', 'Ballari', 'Vijayapura', 'Shivamogga', 'Tumakuru'],
  'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Tiruppur', 'Vellore', 'Erode', 'Thoothukudi'],
  'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Aurangabad', 'Solapur', 'Amravati', 'Kolhapur', 'Navi Mumbai'],
  'Delhi': ['New Delhi', 'Delhi'],
  'West Bengal': ['Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri', 'Bardhaman', 'Malda', 'Baharampur', 'Habra', 'Kharagpur'],
  'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Ghaziabad', 'Agra', 'Varanasi', 'Meerut', 'Prayagraj', 'Bareilly', 'Aligarh', 'Moradabad'],
  'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar', 'Junagadh', 'Gandhinagar', 'Anand', 'Navsari'],
  'Rajasthan': ['Jaipur', 'Jodhpur', 'Kota', 'Bikaner', 'Ajmer', 'Udaipur', 'Bhilwara', 'Alwar', 'Bharatpur', 'Sikar'],
  'Punjab': ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Pathankot', 'Hoshiarpur', 'Batala', 'Moga'],
  'Haryana': ['Faridabad', 'Gurugram', 'Panipat', 'Ambala', 'Yamunanagar', 'Rohtak', 'Hisar', 'Karnal', 'Sonipat', 'Panchkula'],
  'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Dewas', 'Satna', 'Ratlam', 'Rewa'],
  'Bihar': ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Purnia', 'Darbhanga', 'Bihar Sharif', 'Arrah', 'Begusarai', 'Katihar'],
  'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur', 'Puri', 'Balasore', 'Bhadrak', 'Baripada', 'Jharsuguda'],
  'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Kollam', 'Thrissur', 'Palakkad', 'Alappuzha', 'Malappuram', 'Kannur', 'Kottayam'],
  'Assam': ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia', 'Tezpur', 'Bongaigaon', 'Dhubri', 'Diphu'],
  'Jharkhand': ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro', 'Deoghar', 'Phusro', 'Hazaribagh', 'Giridih', 'Ramgarh', 'Medininagar'],
  'Chhattisgarh': ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon', 'Jagdalpur', 'Raigarh', 'Ambikapur', 'Mahasamund'],
  'Uttarakhand': ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rudrapur', 'Kashipur', 'Rishikesh', 'Kotdwar', 'Ramnagar', 'Pithoragarh'],
  'Himachal Pradesh': ['Shimla', 'Mandi', 'Solan', 'Dharamshala', 'Baddi', 'Nahan', 'Paonta Sahib', 'Sundarnagar', 'Chamba', 'Una'],
  'Goa': ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda', 'Bicholim', 'Curchorem', 'Sanquelim', 'Cuncolim', 'Quepem'],
  'Chandigarh': ['Chandigarh'],
  'Puducherry': ['Puducherry', 'Karaikal', 'Mahe', 'Yanam'],
  'Jammu & Kashmir': ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur', 'Kathua', 'Sopore', 'Pulwama', 'Kupwara', 'Rajouri'],
  'Ladakh': ['Leh', 'Kargil'],
  'Sikkim': ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan'],
  'Manipur': ['Imphal', 'Thoubal', 'Kakching', 'Ukhrul', 'Churachandpur', 'Bishnupur', 'Senapati', 'Tamenglong', 'Chandel', 'Jiribam'],
  'Meghalaya': ['Shillong', 'Tura', 'Nongstoin', 'Jowai', 'Baghmara', 'Williamnagar', 'Nongpoh', 'Mairang', 'Resubelpara', 'Khliehriat'],
  'Mizoram': ['Aizawl', 'Lunglei', 'Saiha', 'Champhai', 'Kolasib', 'Serchhip', 'Mamit', 'Lawngtlai', 'Saitual', 'Khawzawl'],
  'Nagaland': ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang', 'Wokha', 'Zunheboto', 'Mon', 'Phek', 'Kiphire', 'Longleng'],
  'Tripura': ['Agartala', 'Udaipur', 'Dharmanagar', 'Pratapgarh', 'Kailasahar', 'Belonia', 'Khowai', 'Ambassa', 'Teliamura', 'Sabroom'],
  'Arunachal Pradesh': ['Itanagar', 'Naharlagun', 'Pasighat', 'Tawang', 'Ziro', 'Bomdila', 'Tezu', 'Roing', 'Changlang', 'Namsai'],
}

const RELATIONS = ['Father', 'Mother', 'Guardian', 'Brother', 'Sister', 'Uncle', 'Aunt', 'Grandfather', 'Grandmother', 'Other']

const PHONE_CODES = [
  { code: '+91', country: 'India' },
  { code: '+1', country: 'USA/Canada' },
  { code: '+44', country: 'UK' },
  { code: '+61', country: 'Australia' },
  { code: '+971', country: 'UAE' },
  { code: '+65', country: 'Singapore' },
  { code: '+60', country: 'Malaysia' },
]

const STEPS: { key: StepKey; label: string; description: string; optional?: boolean }[] = [
  { key: 'student', label: 'Student', description: 'Identity and basic details' },
  { key: 'guardian', label: 'Guardian & Contact', description: 'Responsible person and address' },
  { key: 'academic', label: 'Academic Context', description: 'Programme, placement and previous education' },
  { key: 'background', label: 'Background & Medical', description: 'Source, health notes and remarks', optional: true },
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
  return {
    student_name: form.student_name.trim(),
    surname: trim(form.surname),
    full_name: trim(form.full_name),
    dob: trim(form.dob),
    gender: trim(form.gender),
    guardian_name: trim(form.guardian_name),
    guardian_relation: trim(form.guardian_relation),
    guardian_phone: trim(form.phone_country_code + ' ' + form.guardian_phone) === trim(form.phone_country_code) ? null : trim(form.phone_country_code + ' ' + form.guardian_phone),
    guardian_email: trim(form.guardian_email),
    guardian_occupation: trim(form.guardian_occupation),
    address: trim(form.address),
    city: trim(form.city),
    state_name: trim(form.state_name),
    pincode: trim(form.pincode),
    programme_id: trim(form.programme_id),
    campus_id: trim(form.campus_id),
    section_id: trim(form.section_id),
    batch_year: new Date().getFullYear(),
    admission_type: trim(form.admission_type),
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
    surname: str('surname'),
    full_name: str('full_name'),
    dob: str('dob'),
    gender: str('gender'),
    blood_group: str('blood_group'),
    guardian_name: str('guardian_name'),
    guardian_relation: str('guardian_relation'),
    guardian_phone: str('guardian_phone'),
    guardian_email: str('guardian_email'),
    phone_country_code: '+91',
    country: 'India',
    guardian_occupation: str('guardian_occupation'),
    address: str('address'),
    city: str('city'),
    state_name: str('state_name'),
    pincode: str('pincode'),
    programme_id: str('programme_id'),
    campus_id: str('campus_id'),
    section_id: str('section_id'),
    batch_year: str('batch_year'),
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

const sectionCardSx = {
  p: { xs: 2, md: 3 },
  borderRadius: 3,
  border: '1px solid',
  borderColor: 'divider',
  boxShadow: 'none',
} as const

export default function AdmissionWizard() {
  const navigate = useNavigate()
  const { admissionId } = useParams<{ admissionId: string }>()
  const isEdit = Boolean(admissionId)

  const { data: existing, isLoading: existingLoading } = useAdmission(admissionId)
  const createAdmission = useCreateAdmission()
  const updateAdmission = useUpdateAdmission()
  const { data: sections = [] } = useSections()
  const { data: campuses = [] } = useCampuses()

  const [form, setForm] = useState<WizardForm>(EMPTY_FORM)

  // Derive unique programs from sections
  const programs = useMemo(() => {
    const seen = new Set<string>()
    const result: { id: string; name: string }[] = []
    for (const sec of sections) {
      const pid = (sec as any).program_id
      if (pid && !seen.has(pid)) {
        seen.add(pid)
        result.push({ id: pid, name: pid })
      }
    }
    return result
  }, [sections])

  // Filter sections by selected program
  const filteredSections = useMemo(() => {
    if (!form.programme_id) return sections
    return sections.filter((sec: any) => sec.program_id === form.programme_id)
  }, [sections, form.programme_id])
  const [activeStep, setActiveStep] = useState(0)
  const [serverId, setServerId] = useState<string | undefined>(admissionId)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' | 'info' } | null>(null)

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
    if (!form.student_name.trim()) e.student_name = 'Student name is required'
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

  const canCreate = form.student_name.trim().length > 0

  const persistServerDraft = useCallback(async (navigateToEditOnCreate = true): Promise<string | null> => {
    const payload = toPayload(form)
    if (!payload.student_name) {
      setSnack({ message: 'Student name is required before saving a draft.', severity: 'error' })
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
        navigate(`/dashboard/academic/admissions/${created.id}/edit`, { replace: true })
      }
      return created.id
    } catch (e: unknown) {
      // If backend update isn't available, keep local draft and be explicit.
      const detail = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      if (serverId) {
        setSnack({ message: detail ? `Server save failed: ${detail}. Draft kept locally.` : 'Server save failed. Draft kept locally.', severity: 'info' })
        return serverId
      }
      setSnack({ message: detail ?? 'Could not save draft.', severity: 'error' })
      return null
    }
  }, [form, serverId, updateAdmission, createAdmission, activeStep, navigate])

  const handleSaveDraft = async () => {
    saveDraft(admissionId, { form, activeStep, serverId })
    setSavedAt(new Date().toISOString())
    await persistServerDraft()
  }

  const handleNext = () => setActiveStep((s) => Math.min(s + 1, STEPS.length - 1))
  const handleBack = () => setActiveStep((s) => Math.max(s - 1, 0))

  const handleCreate = async () => {
    if (errors.student_name) {
      setActiveStep(0)
      setSnack({ message: errors.student_name, severity: 'error' })
      return
    }
    const id = await persistServerDraft(false)
    if (id) {
      clearDraft(admissionId)
      clearDraft(undefined)
      clearDraft(id)
      navigate('/dashboard/academic/admissions', { replace: true })
    }
  }

  const completion = useMemo(() => {
    const checks = [
      form.student_name.trim(),
      form.dob,
      form.gender,
      form.guardian_name.trim(),
      form.guardian_phone.trim(),
      form.address.trim(),
      form.campus_id.trim() || form.programme_id.trim() || form.section_id.trim(),
      form.previous_school.trim() || form.previous_class.trim(),
    ]
    const done = checks.filter(Boolean).length
    return Math.round((done / checks.length) * 100)
  }, [form])

  const stepHasIssue = (key: StepKey) => {
    if (key === 'student') return Boolean(errors.student_name)
    if (key === 'guardian') return Boolean(errors.guardian_email || errors.guardian_phone || errors.pincode)
    if (key === 'academic') return Boolean(errors.previous_percentage)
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
            <Button
              variant="contained"
              size="small"
              onClick={handleSaveDraft}
              disabled={createAdmission.isPending || updateAdmission.isPending}
              sx={{ minWidth: 0, px: 1.5 }}
            >
              <Save size={16} />
            </Button>
          </Stack>
        </Stack>
      </Reveal>

      <Reveal delay={40}>
        <Card sx={{ ...sectionCardSx, mb: 2 }}>
          <Stepper nonLinear activeStep={activeStep} alternativeLabel>
            {STEPS.map((step, index) => (
              <Step key={step.key} completed={!stepHasIssue(step.key) && index < activeStep}>
                <StepButton color="inherit" onClick={() => setActiveStep(index)}>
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

      <Reveal delay={80}>
        <Card sx={sectionCardSx}>
          <Box sx={{ mb: 3 }}>
            <Typography variant="h6" fontWeight={700}>{STEPS[activeStep].label}</Typography>
            <Typography variant="body2" color="text.secondary">{STEPS[activeStep].description}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              {activeStep === 0 && 'Enter the student\'s name and basic details.'}
              {activeStep === 1 && 'Enter guardian and address details. All fields are optional; use "Next" or "Skip step".'}
              {activeStep === 2 && 'Set admission placement and previous education. Use "Next" to continue.'}
              {activeStep === 3 && 'Optional: medical notes, source and remarks. You can skip this step.'}
              {activeStep === 4 && 'Review the summary and click "Create admission draft" to save.'}
            </Typography>
          </Box>

          {STEPS[activeStep].key === 'student' && (
            <FieldRow>
              <F sm={6}><TextField label="Student name" value={form.student_name} onChange={(e) => setField('student_name', e.target.value)} fullWidth required error={Boolean(errors.student_name)} helperText={errors.student_name || 'Legal/full name as per records'} /></F>
              <F sm={3}><TextField label="Surname" value={form.surname} onChange={(e) => setField('surname', e.target.value)} fullWidth helperText="Family/surname" /></F>
              <F sm={3}><TextField label="Full name (as per records)" value={form.full_name} onChange={(e) => setField('full_name', e.target.value)} fullWidth helperText="Complete name" /></F>
              <F sm={3}>
                <DatePicker
                  label="Date of birth"
                  value={form.dob ? dayjs(form.dob) : null}
                  onChange={(v) => setField('dob', v ? v.format('YYYY-MM-DD') : '')}
                  slotProps={{ textField: { fullWidth: true, size: 'small' } }}
                />
              </F>
              <F sm={3}>
                <FormControl fullWidth>
                  <InputLabel>Gender</InputLabel>
                  <Select label="Gender" value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                    <MenuItem value="">Not specified</MenuItem>
                    <MenuItem value="male">Male</MenuItem>
                    <MenuItem value="female">Female</MenuItem>
                    <MenuItem value="other">Other</MenuItem>
                  </Select>
                </FormControl>
              </F>

            </FieldRow>
          )}

          {STEPS[activeStep].key === 'guardian' && (
            <FieldRow>
              <F sm={6}><TextField label="Guardian name" value={form.guardian_name} onChange={(e) => setField('guardian_name', e.target.value)} fullWidth /></F>
              <F sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Relation</InputLabel>
                  <Select label="Relation" value={form.guardian_relation} onChange={(e) => setField('guardian_relation', e.target.value)}>
                    <MenuItem value="">Select relation</MenuItem>
                    {RELATIONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                  </Select>
                </FormControl>
              </F>
              <F sm={3}><TextField label="Occupation" value={form.guardian_occupation} onChange={(e) => setField('guardian_occupation', e.target.value)} fullWidth /></F>
              <F sm={2}>
                <FormControl fullWidth size="small">
                  <InputLabel>Code</InputLabel>
                  <Select label="Code" value={form.phone_country_code} onChange={(e) => setField('phone_country_code', e.target.value)}>
                    {PHONE_CODES.map((pc) => <MenuItem key={pc.code} value={pc.code}>{pc.code} {pc.country}</MenuItem>)}
                  </Select>
                </FormControl>
              </F>
              <F sm={4}><TextField label="Phone" value={form.guardian_phone} onChange={(e) => setField('guardian_phone', e.target.value)} fullWidth error={Boolean(errors.guardian_phone)} helperText={errors.guardian_phone} /></F>
              <F sm={3}><TextField label="Email" value={form.guardian_email} onChange={(e) => setField('guardian_email', e.target.value)} fullWidth error={Boolean(errors.guardian_email)} helperText={errors.guardian_email} /></F>
              <F sm={3}>
                <FormControl fullWidth size="small">
                  <InputLabel>Country</InputLabel>
                  <Select label="Country" value={form.country} onChange={(e) => setField('country', e.target.value)}>
                    {COUNTRIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                  </Select>
                </FormControl>
              </F>
              <F sm={12}><TextField label="Address" value={form.address} onChange={(e) => setField('address', e.target.value)} fullWidth multiline minRows={2} /></F>
              <F sm={4}>
                {form.country === 'India' ? (
                  <FormControl fullWidth size="small">
                    <InputLabel>State</InputLabel>
                    <Select label="State" value={form.state_name} onChange={(e) => setField('state_name', e.target.value)}>
                      <MenuItem value="">Select state</MenuItem>
                      {INDIAN_STATES.map((st) => <MenuItem key={st} value={st}>{st}</MenuItem>)}
                    </Select>
                  </FormControl>
                ) : (
                  <TextField label="State" value={form.state_name} onChange={(e) => setField('state_name', e.target.value)} fullWidth />
                )}
              </F>
              <F sm={4}>
                {form.country === 'India' && form.state_name && STATE_CITIES[form.state_name] ? (
                  <FormControl fullWidth size="small">
                    <InputLabel>City</InputLabel>
                    <Select label="City" value={form.city} onChange={(e) => setField('city', e.target.value)}>
                      <MenuItem value="">Select city</MenuItem>
                      {STATE_CITIES[form.state_name].map((ct) => <MenuItem key={ct} value={ct}>{ct}</MenuItem>)}
                    </Select>
                  </FormControl>
                ) : (
                  <TextField label="City" value={form.city} onChange={(e) => setField('city', e.target.value)} fullWidth />
                )}
              </F>
              <F sm={4}><TextField label="Pincode" value={form.pincode} onChange={(e) => setField('pincode', e.target.value)} fullWidth error={Boolean(errors.pincode)} helperText={errors.pincode} /></F>
            </FieldRow>
          )}

          {STEPS[activeStep].key === 'academic' && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Admission placement</Typography>
                <FieldRow>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Admission type</InputLabel>
                      <Select label="Admission type" value={form.admission_type} onChange={(e) => setField('admission_type', e.target.value)}>
                        <MenuItem value="">Select type</MenuItem>
                        <MenuItem value="Regular">Regular</MenuItem>
                        <MenuItem value="Lateral">Lateral</MenuItem>
                        <MenuItem value="Transfer">Transfer</MenuItem>
                        <MenuItem value="Management">Management</MenuItem>
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Campus</InputLabel>
                      <Select label="Campus" value={form.campus_id} onChange={(e) => setField('campus_id', e.target.value)}>
                        <MenuItem value="">Select campus</MenuItem>
                        {campuses.map((c: any) => <MenuItem key={c.id} value={c.id}>{c.name ?? c.code ?? c.id}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Programme</InputLabel>
                      <Select label="Programme" value={form.programme_id} onChange={(e) => setField('programme_id', e.target.value)}>
                        <MenuItem value="">Select programme</MenuItem>
                        {programs.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Section</InputLabel>
                      <Select label="Section" value={form.section_id} onChange={(e) => setField('section_id', e.target.value)}>
                        <MenuItem value="">Select section</MenuItem>
                        {filteredSections.map((sec: any) => <MenuItem key={sec.id} value={sec.id}>{sec.name ?? sec.id}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}><TextField label="Batch year" value={new Date().getFullYear().toString()} fullWidth disabled helperText="Current academic year (auto)" /></F>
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

          {STEPS[activeStep].key === 'background' && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Medical</Typography>
                <FieldRow>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Blood group</InputLabel>
                      <Select label="Blood group" value={form.blood_group} onChange={(e) => setField('blood_group', e.target.value)}>
                        <MenuItem value="">Unknown</MenuItem>
                        {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => <MenuItem key={bg} value={bg}>{bg}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}><TextField label="Allergies" value={form.allergies} onChange={(e) => setField('allergies', e.target.value)} fullWidth /></F>
                  <F sm={3}><TextField label="Chronic conditions" value={form.chronic_conditions} onChange={(e) => setField('chronic_conditions', e.target.value)} fullWidth /></F>
                  <F sm={3}><TextField label="Medication" value={form.medication} onChange={(e) => setField('medication', e.target.value)} fullWidth /></F>
                  <F sm={12}><TextField label="Medical notes" value={form.medical_notes} onChange={(e) => setField('medical_notes', e.target.value)} fullWidth multiline minRows={2} /></F>
                </FieldRow>
              </Box>
              <Divider />
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Source & notes</Typography>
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
              <Alert severity={canCreate ? 'success' : 'warning'} variant="outlined">
                {canCreate ? 'Required information is present. You can save this admission draft now.' : 'Student name is required before the draft can be created.'}
              </Alert>
              <Grid container spacing={2}>
                {[
                  ['Student', form.student_name || '—'],
                  ['DOB / Gender', [form.dob || '—', form.gender || '—'].join(' / ')],
                  ['Guardian', form.guardian_name || '—'],
                  ['Contact', [form.guardian_phone, form.guardian_email].filter(Boolean).join(' · ') || '—'],
                  ['Address', [form.address, form.city, form.state_name, form.pincode].filter(Boolean).join(', ') || '—'],
                  ['Placement', [form.admission_type, form.campus_id, form.programme_id, form.section_id].filter(Boolean).join(' · ') || '—'],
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
              <FormHelperText>
                Saving creates/updates an admission draft. Workflow actions like submit, fee agreement, approval and enrolment happen from the admissions list after saving.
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
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Button variant="outlined" onClick={handleSaveDraft} disabled={createAdmission.isPending || updateAdmission.isPending} sx={{ minWidth: 0, px: 1.5 }}>
                <Save size={16} />
              </Button>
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
                <Button variant="contained" onClick={handleNext} endIcon={<ArrowRight size={16} />} disabled={activeStep === 0 && !form.student_name.trim()}>
                  Next
                </Button>
              ) : (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleCreate}
                  disabled={!canCreate || createAdmission.isPending || updateAdmission.isPending}
                  startIcon={serverId ? <CheckCircle2 size={16} /> : <FilePlus2 size={16} />}
                >
                  {serverId ? 'Save admission' : 'Create admission draft'}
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
