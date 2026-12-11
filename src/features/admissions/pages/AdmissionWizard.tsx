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
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FilePlus2,
  Save,
  SkipForward,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useSections } from '@hooks/useApi'
import { useSubjects } from '../../classes/hooks/useSubjects'
import { useFeeStructures } from '../../fees/hooks/useFees'
import { useBatches, useCampuses, usePrograms } from '../../structure/api/useStructure'
import { useTerminology } from '@hooks/useTerminology'
import { Reveal } from '@shared/components/Reveal'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useAdmission,
  useCreateAdmission,
  useSendGuardianOtp,
  useUpdateAdmission,
  useVerifyGuardianOtp,
  type AdmissionCreatePayload,
} from '../hooks/useAdmissions'

type StepKey = 'student' | 'guardian' | 'academic' | 'background' | 'review'

interface WizardForm {
  student_name: string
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
    batch_id: form.batch_id ? Number(form.batch_id) : null,
    batch_year: int(form.batch_year),
    contacts: [
      ...(form.emergency_name.trim() ? [{ kind: 'emergency', name: form.emergency_name.trim(), phone: trim(form.emergency_phone), email: trim(form.emergency_email) }] : []),
      ...(form.performance_name.trim() ? [{ kind: 'performance', name: form.performance_name.trim(), phone: trim(form.performance_phone) }] : []),
    ] as NonNullable<AdmissionCreatePayload['contacts']>,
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
  const { data: programs = [], isLoading: programsLoading } = usePrograms()
  const { data: batches = [] } = useBatches()
  const { data: campuses = [], isLoading: campusesLoading } = useCampuses()
  const { data: sections = [], isLoading: sectionsLoading } = useSections()
  const { subjects, loading: subjectsLoading } = useSubjects()
  const { data: feeStructures = [], isLoading: feesLoading } = useFeeStructures()
  const t = useTerminology()
  const createAdmission = useCreateAdmission()
  const updateAdmission = useUpdateAdmission()

  const [form, setForm] = useState<WizardForm>(EMPTY_FORM)
  const [activeStep, setActiveStep] = useState(0)
  const [serverId, setServerId] = useState<string | undefined>(admissionId)
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' | 'info' } | null>(null)
  const sendOtp = useSendGuardianOtp()
  const verifyOtp = useVerifyGuardianOtp()
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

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

  // Institution setup must exist before a new admission can be placed: a
  // campus, courses (programmes) and sections (class groups). Without them
  // placement was blind free-text and records failed validation server-side.
  // Subjects are needed to teach enrolled students, so they guide rather
  // than gate admission. Editing an existing draft is never gated.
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

  const handleSendOtp = async () => {
    try {
      const res = await sendOtp.mutateAsync(form.guardian_phone.trim())
      setOtpSent(true)
      setResendIn(30)
      setSnack({
        message:
          res.channel === 'sms'
            ? `WhatsApp unavailable — verification code sent to ${form.guardian_phone.trim()} by SMS.`
            : `Verification code sent to ${form.guardian_phone.trim()} on WhatsApp.`,
        severity: 'success',
      })
    } catch (e: unknown) {
      setSnack({ message: apiErrorDetail(e, 'Could not send the code.'), severity: 'error' })
    }
  }

  const handleVerifyOtp = async () => {
    try {
      await verifyOtp.mutateAsync({ phone: form.guardian_phone.trim(), code: otpCode.trim() })
      setVerifiedPhone(form.guardian_phone.trim())
      setSnack({ message: 'Phone verified — this number is now locked on this admission.', severity: 'success' })
    } catch (e: unknown) {
      setSnack({ message: apiErrorDetail(e, 'Verification failed.'), severity: 'error' })
    }
  }

  const relationSelectValue = !form.guardian_relation
    ? ''
    : GUARDIAN_RELATIONS.includes(form.guardian_relation)
      ? form.guardian_relation
      : 'Other'
  const occupationSelectValue = !form.guardian_occupation
    ? ''
    : GUARDIAN_OCCUPATIONS.includes(form.guardian_occupation)
      ? form.guardian_occupation
      : 'Other'
  const phoneLocked = Boolean(verifiedPhone) && verifiedPhone === form.guardian_phone.trim()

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


  const stepHasIssue = (key: StepKey) => {
    if (key === 'student') return Boolean(errors.student_name)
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

      {!isEdit && (
        <Reveal delay={0.02}>
          <Card sx={{ ...sectionCardSx, mb: 2, borderColor: setupIncomplete ? 'warning.main' : 'divider' }}>
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>Institution setup before admissions</Typography>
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

      <Reveal delay={0.08}>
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
              <F sm={3}><TextField label="Date of birth" type="date" value={form.dob} onChange={(e) => setField('dob', e.target.value)} fullWidth InputLabelProps={{ shrink: true }} /></F>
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
              <F><TextField label="Guardian name" value={form.guardian_name} onChange={(e) => setField('guardian_name', e.target.value)} fullWidth /></F>
              <F sm={3}>
                <FormControl fullWidth>
                  <InputLabel>Relation</InputLabel>
                  <Select
                    label="Relation"
                    value={relationSelectValue}
                    onChange={(e) => setField('guardian_relation', e.target.value === 'Other' ? '' : e.target.value)}
                  >
                    <MenuItem value="">Select relation</MenuItem>
                    {GUARDIAN_RELATIONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                  </Select>
                </FormControl>
              </F>
              <F sm={3}>
                <FormControl fullWidth>
                  <InputLabel>Occupation</InputLabel>
                  <Select
                    label="Occupation"
                    value={occupationSelectValue}
                    onChange={(e) => setField('guardian_occupation', e.target.value === 'Other' ? '' : e.target.value)}
                  >
                    <MenuItem value="">Select occupation</MenuItem>
                    {GUARDIAN_OCCUPATIONS.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                  </Select>
                </FormControl>
              </F>
              {relationSelectValue === 'Other' && (
                <F sm={3}><TextField label="Other relation" value={form.guardian_relation} onChange={(e) => setField('guardian_relation', e.target.value)} fullWidth placeholder="e.g. Grandmother" /></F>
              )}
              {occupationSelectValue === 'Other' && (
                <F sm={3}><TextField label="Other occupation" value={form.guardian_occupation} onChange={(e) => setField('guardian_occupation', e.target.value)} fullWidth placeholder="e.g. Driver" /></F>
              )}
              <F sm={6}>
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <TextField
                    label="Guardian phone (WhatsApp)"
                    value={form.guardian_phone}
                    onChange={(e) => {
                      setField('guardian_phone', e.target.value)
                      if (verifiedPhone && e.target.value.trim() !== verifiedPhone) {
                        setVerifiedPhone(null)
                        setOtpSent(false)
                        setOtpCode('')
                      }
                    }}
                    fullWidth
                    disabled={phoneLocked}
                    error={Boolean(errors.guardian_phone)}
                    helperText={phoneLocked ? 'Verified — locked' : errors.guardian_phone || 'WhatsApp number for OTP verification (optional)'}
                  />
                  {phoneLocked ? (
                    <>
                      <Chip icon={<CheckCircle2 size={14} />} label="Verified" color="success" sx={{ mt: 0.75, whiteSpace: 'nowrap' }} />
                      <Button
                        size="small"
                        variant="text"
                        sx={{ mt: 0.5, whiteSpace: 'nowrap' }}
                        onClick={() => { setVerifiedPhone(null); setOtpSent(false); setOtpCode('') }}
                      >
                        Change
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="outlined"
                      sx={{ whiteSpace: 'nowrap', mt: 0.25 }}
                      disabled={!form.guardian_phone.trim() || sendOtp.isPending || resendIn > 0}
                      onClick={() => void handleSendOtp()}
                    >
                      {sendOtp.isPending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : otpSent ? 'Resend OTP' : 'Get OTP'}
                    </Button>
                  )}
                </Stack>
              </F>
              {otpSent && !phoneLocked && (
                <F sm={6}>
                  <Stack direction="row" spacing={1} alignItems="flex-start">
                    <TextField
                      label="WhatsApp code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      fullWidth
                      placeholder="Enter 6-digit code"
                      helperText="Sent to the guardian phone on WhatsApp"
                    />
                    <Button
                      variant="contained"
                      sx={{ whiteSpace: 'nowrap', mt: 0.25 }}
                      disabled={otpCode.trim().length < 6 || verifyOtp.isPending}
                      onClick={() => void handleVerifyOtp()}
                    >
                      {verifyOtp.isPending ? 'Verifying…' : 'Verify'}
                    </Button>
                  </Stack>
                </F>
              )}
              <F sm={3}><TextField label="Email" value={form.guardian_email} onChange={(e) => setField('guardian_email', e.target.value)} fullWidth error={Boolean(errors.guardian_email)} helperText={errors.guardian_email} /></F>
              <F sm={12}><TextField label="Address" value={form.address} onChange={(e) => setField('address', e.target.value)} fullWidth multiline minRows={2} /></F>
              <F sm={4}><TextField label="City" value={form.city} onChange={(e) => setField('city', e.target.value)} fullWidth /></F>
              <F sm={4}><TextField label="State" value={form.state_name} onChange={(e) => setField('state_name', e.target.value)} fullWidth /></F>
              <F sm={4}><TextField label="Pincode" value={form.pincode} onChange={(e) => setField('pincode', e.target.value)} fullWidth error={Boolean(errors.pincode)} helperText={errors.pincode} /></F>
              <F sm={4}><TextField label="Emergency contact name" value={form.emergency_name} onChange={(e) => setField('emergency_name', e.target.value)} fullWidth /></F>
              <F sm={4}><TextField label="Emergency phone" value={form.emergency_phone} onChange={(e) => setField('emergency_phone', e.target.value)} fullWidth /></F>
              <F sm={4}><TextField label="Emergency email" value={form.emergency_email} onChange={(e) => setField('emergency_email', e.target.value)} fullWidth /></F>
              <F sm={4}><TextField label="Performance contact name" value={form.performance_name} onChange={(e) => setField('performance_name', e.target.value)} fullWidth /></F>
              <F sm={4}><TextField label="Performance phone" value={form.performance_phone} onChange={(e) => setField('performance_phone', e.target.value)} fullWidth /></F>
            </FieldRow>
          )}

          {STEPS[activeStep].key === 'academic' && (
            <Stack spacing={3}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Admission placement</Typography>
                <FieldRow>
                  <F sm={3}><TextField label="Admission type" value={form.admission_type} onChange={(e) => setField('admission_type', e.target.value)} fullWidth placeholder="Regular / Lateral / ..." /></F>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Campus</InputLabel>
                      <Select label="Campus" value={form.campus_id || ''} onChange={(e) => setField('campus_id', e.target.value)}>
                        <MenuItem value="">Not assigned</MenuItem>
                        {campuses.map((c) => <MenuItem key={c.id} value={c.id}>{c.name || c.code || c.id}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <Select label={`${t.program} ID`} value={form.programme_id || ''} onChange={(e) => {
                      const programmeId = e.target.value
                      setField('programme_id', programmeId)
                      if (form.section_id && !sections.some((s) => s.id === form.section_id && (!programmeId || s.program_id === programmeId))) {
                        setField('section_id', '')
                      }
                    }} fullWidth size="small">
                      <MenuItem value="">Not assigned</MenuItem>
                      {programs.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                    </Select>
                  </F>
                  <F sm={3}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Section</InputLabel>
                      <Select label="Section" value={form.section_id || ''} onChange={(e) => setField('section_id', e.target.value)}>
                        <MenuItem value="">Not assigned</MenuItem>
                        {sections.filter((s) => !form.programme_id || s.program_id === form.programme_id).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                      </Select>
                    </FormControl>
                  </F>
                  <F sm={3}>
                    <Select label="Intake batch" value={form.batch_id || ''} onChange={(e) => setField('batch_id', e.target.value)} fullWidth size="small">
                      <MenuItem value="">Not assigned</MenuItem>
                      {batches.map((b) => <MenuItem key={b.id} value={String(b.id)}>{b.code} · {b.name}</MenuItem>)}
                    </Select>
                  </F>
                  <F sm={3}><TextField label="Batch year" type="number" value={form.batch_year} onChange={(e) => setField('batch_year', e.target.value)} fullWidth /></F>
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
                  <F sm={4}><TextField label="Allergies" value={form.allergies} onChange={(e) => setField('allergies', e.target.value)} fullWidth /></F>
                  <F sm={4}><TextField label="Chronic conditions" value={form.chronic_conditions} onChange={(e) => setField('chronic_conditions', e.target.value)} fullWidth /></F>
                  <F sm={4}><TextField label="Medication" value={form.medication} onChange={(e) => setField('medication', e.target.value)} fullWidth /></F>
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
              <Alert severity={canCreate && !setupIncomplete ? 'success' : 'warning'} variant="outlined">
                {setupIncomplete
                  ? 'Institution setup is incomplete — add the missing campus, course or section above before saving.'
                  : canCreate
                    ? 'Required information is present. You can save this admission draft now.'
                    : 'Student name is required before the draft can be created.'}
              </Alert>
              <Grid container spacing={2}>
                {[
                  ['Student', form.student_name || '—'],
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
                <Button variant="contained" onClick={handleNext} endIcon={<ArrowRight size={16} />}>
                  Next
                </Button>
              ) : (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleCreate}
                  disabled={!canCreate || createAdmission.isPending || updateAdmission.isPending || setupIncomplete}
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
