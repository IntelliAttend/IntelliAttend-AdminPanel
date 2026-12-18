/**
 * Enroll Employee wizard — same UI/process as New Admission (AdmissionWizard):
 * stepped capture, local draft autosave with a "Draft saved" chip, step
 * validation gating Next, optional-step skip, review, then create.
 *
 * The employee record is created as soon as the mobile is WhatsApp-verified
 * in step 1, so the employee immediately appears in Manage Employees with
 * onboarding progress. Leaving and returning resumes the same record from
 * the saved draft — verification is never re-asked. The Review step saves
 * the remaining details onto that record (or creates it for assisted/no-OTP
 * enrollments) and generates the onboarding link to share.
 */

import { useEffect, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  Grid,
  MenuItem,
  Snackbar,
  Stack,
  Step,
  StepButton,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material'
import {
  AlertTriangle,
    ArrowLeft,
  ArrowRight,
  CheckCircle2, Copy, ExternalLink, MessageCircle,
  Save,
  SkipForward,
  UserPlus,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Permission } from '@shared/lib/rbac'
import { useCan } from '@shared/hooks/useCan'
import { useDepartments } from '@hooks/useApi'
import { useCampuses } from '@features/structure/api/useStructure'
import { Reveal } from '@shared/components/Reveal'
import DateField from '@shared/components/DateField'
import { EMPLOYEE_CATEGORIES, EMPLOYMENT_TYPES, maskMobile } from '../constants'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import apiClient from '@config/apiClient'
import { useCreateEmployee, useCreateOnboardingLink, useMasterOptions, useUpdateEmployee, type Employee } from '../api'
import EmployeePhoneOtpVerification from '../components/EmployeePhoneOtpVerification'
import { onboardingDeliveryNotice } from '../workflow'

type StepKey = 'employee' | 'employment' | 'review'

interface WizardForm {
  first_name: string
  middle_name: string
  last_name: string
  mobile_number: string
  personal_email: string
  dob: string
  gender: string
  aadhaar_number: string
  date_of_joining: string
  department_id: string
  designation: string
  hierarchy: string
  branch: string
  employee_category: string
  system_role: string
  employment_type: string
}

const EMPTY_FORM: WizardForm = {
  first_name: '',
  middle_name: '',
  last_name: '',
  mobile_number: '',
  personal_email: '',
  dob: '',
  gender: '',
  aadhaar_number: '',
  date_of_joining: '',
  department_id: '',
  designation: '',
  hierarchy: '',
  branch: '',
  employee_category: 'faculty',
  system_role: 'faculty',
  employment_type: 'permanent',
}

const STEPS: { key: StepKey; label: string; description: string; optional?: boolean }[] = [
  { key: 'employee', label: 'Employee', description: 'Identity and contact details' },
  { key: 'employment', label: 'Employment & Organization', description: 'Department, designation and placement', optional: true },
  { key: 'review', label: 'Review', description: 'Confirm and enroll the employee' },
]

const DRAFT_KEY = 'employees:wizard:draft:new'

interface DraftState {
  form: WizardForm
  activeStep: number
  employeeId?: string | null
  employeeCode?: string | null
  verifiedPhone?: string | null
  mobileVerifiedAt?: string | null
}

function loadDraft(): (DraftState & { savedAt?: string }) | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { form?: Partial<WizardForm>; activeStep?: number; savedAt?: string; employeeId?: string | null; employeeCode?: string | null; verifiedPhone?: string | null; mobileVerifiedAt?: string | null }
    if (!parsed.form) return null
    return {
      form: { ...EMPTY_FORM, ...parsed.form },
      activeStep: typeof parsed.activeStep === 'number' ? parsed.activeStep : 0,
      savedAt: parsed.savedAt,
      employeeId: parsed.employeeId ?? null,
      employeeCode: parsed.employeeCode ?? null,
      verifiedPhone: parsed.verifiedPhone ?? null,
      mobileVerifiedAt: parsed.mobileVerifiedAt ?? null,
    }
  } catch {
    return null
  }
}

function saveDraft(payload: DraftState) {
  // Never persist sensitive PII in browser storage (Aadhaar/mobile). The
  // server-side employee record is the resume source of truth once created.
  const redacted: DraftState = {
    ...payload,
    verifiedPhone: null,
    form: {
      ...payload.form,
      aadhaar_number: '',
      mobile_number: payload.form.mobile_number ? maskMobile(payload.form.mobile_number) : '',
    },
  }
  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify({ ...redacted, savedAt: new Date().toISOString() }),
  )
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY)
}

function FieldRow({ children }: { children: React.ReactNode }) {
  return <Grid container spacing={2}>{children}</Grid>
}

function F({ children, sm = 6 }: { children: React.ReactNode; sm?: number }) {
  return <Grid size={{ xs: 12, sm }}>{children}</Grid>
}

const sectionCardSx = {
  p: { xs: 2, md: 3 },
  borderRadius: 3,
  border: '1px solid',
  borderColor: 'divider',
  boxShadow: 'none',
} as const

function normalizeMobile(raw: string): string {
  let digits = raw.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  return digits
}

export default function EnrollEmployeePage() {
  const navigate = useNavigate()
  const createEmployee = useCreateEmployee()
  const updateEmployee = useUpdateEmployee()
  const createLink = useCreateOnboardingLink()
  const departmentsQuery = useDepartments() as any
  const departments: any[] = Array.isArray(departmentsQuery?.data) ? departmentsQuery.data : []
  const campuses: any[] = ((useCampuses() as any)?.data as any[]) || []
  const { data: categoryMasters = [] } = useMasterOptions('category')
  const { data: typeMasters = [] } = useMasterOptions('employment_type')
  const { data: designationMasters = [] } = useMasterOptions('designation')
  const categoryValues = categoryMasters.length > 0
    ? categoryMasters.map((o) => ({ value: o.value, label: o.value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
    : EMPLOYEE_CATEGORIES.map((c) => ({ value: c.toLowerCase().replace(/ /g, '_'), label: c }))
  const typeValues = typeMasters.length > 0
    ? typeMasters.map((o) => ({ value: o.value, label: o.value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
    : EMPLOYMENT_TYPES.map((t) => ({ value: t.toLowerCase(), label: t }))
  const departmentsSettled = !departmentsQuery?.isLoading

  const [initial] = useState(() => loadDraft())
  const [form, setForm] = useState<WizardForm>(() => {
    const base = initial?.form ?? EMPTY_FORM
    // If a previous draft stored a masked mobile (PII-redacted), don't
    // treat it as an editable number.
    if (base.mobile_number && base.mobile_number.includes('*')) {
      return { ...base, mobile_number: '' }
    }
    return base
  })
  const [activeStep, setActiveStep] = useState(initial?.activeStep ?? 0)
  const [savedAt, setSavedAt] = useState<string | undefined>(initial?.savedAt)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  // Mobile OTP verification (same process as New Admission guardian OTP):
  // once verified, the mobile field locks until the operator changes number.
  // Verification + the created employee record persist in the local draft,
  // so leaving and returning resumes without re-asking for OTP.
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(initial?.verifiedPhone ?? null)
  const [mobileVerifiedAt, setMobileVerifiedAt] = useState<string | null>(initial?.mobileVerifiedAt ?? null)
  const [createdEmployee, setCreatedEmployee] = useState<{ id: string; employee_code: string; display_name?: string | null; mobile_verified_at?: string | null; date_of_joining?: string | null } | null>(
    initial?.employeeId ? { id: initial.employeeId, employee_code: initial.employeeCode ?? '', mobile_verified_at: initial.mobileVerifiedAt ?? null } : null,
  )
  const creatingRef = useRef<Promise<Employee | null> | null>(null)
  // After enrollment the page shows the generated onboarding link to share.
  const [linkResult, setLinkResult] = useState<{ employee: Employee; url: string | null; whatsappStatus?: string | null; whatsappMaskedPhone?: string | null; whatsappOpenUrl?: string | null } | null>(null)
  const phoneLocked = Boolean(verifiedPhone && normalizeMobile(form.mobile_number) === normalizeMobile(verifiedPhone))
  const canCreate = useCan(Permission.EMPLOYEE_CREATE)

  const setField = (key: keyof WizardForm, value: string) =>
    setForm((f) => ({ ...f, [key]: value }))

  // Autosave local draft (same contract as the admission wizard) — including
  // the created employee id and OTP verification, so returning resumes the
  // same enrollment instead of starting verification over.
  useEffect(() => {
    saveDraft({
      form,
      activeStep,
      employeeId: createdEmployee?.id ?? null,
      employeeCode: createdEmployee?.employee_code ?? null,
      verifiedPhone,
      mobileVerifiedAt,
    })
    setSavedAt(new Date().toISOString())
  }, [form, activeStep, createdEmployee, verifiedPhone, mobileVerifiedAt])

  const errors = {
    first_name: form.first_name.trim() ? '' : 'First name is required.',
    mobile_number: (() => {
      const m = normalizeMobile(form.mobile_number)
      if (!m) return 'Mobile number is required.'
      return /^[6-9]\d{9}$/.test(m) ? '' : 'Enter a valid 10-digit Indian mobile number.'
    })(),
    personal_email: form.personal_email.trim() && !/^\S+@\S+\.\S+$/.test(form.personal_email.trim())
      ? 'Enter a valid email address.'
      : '',
    aadhaar_number: form.aadhaar_number.trim() && !/^\d{12}$/.test(form.aadhaar_number.replace(/\D/g, ''))
      ? 'Aadhaar must be 12 digits.'
      : '',
  }

  const stepValid = (key: StepKey) => {
    if (key === 'employee') return !errors.first_name && !errors.mobile_number && !errors.personal_email && !errors.aadhaar_number
    return true
  }

  const stepHasIssue = (key: StepKey) => {
    if (key === 'employee') return Boolean(errors.first_name && (form.first_name || savedAt) || errors.mobile_number || errors.personal_email || errors.aadhaar_number)
    return false
  }

  const firstInvalidStep = STEPS.findIndex((s) => !stepValid(s.key))
  const reachableStep = firstInvalidStep === -1 ? STEPS.length - 1 : firstInvalidStep

  useEffect(() => {
    if (activeStep > reachableStep) {
      setActiveStep(reachableStep)
    }
  }, [activeStep, reachableStep])

  const handleNext = async () => {
    if (!stepValid(STEPS[activeStep].key)) {
      setSnack({ message: 'Complete this step before continuing.', severity: 'error' })
      return
    }
    setActiveStep((s) => Math.min(s + 1, STEPS.length - 1))
  }
  const handleBack = () => setActiveStep((s) => Math.max(s - 1, 0))

  const handleSaveDraft = () => {
    saveDraft({
      form,
      activeStep,
      employeeId: createdEmployee?.id ?? null,
      employeeCode: createdEmployee?.employee_code ?? null,
      verifiedPhone,
      mobileVerifiedAt,
    })
    setSavedAt(new Date().toISOString())
    setSnack({ message: 'Draft saved on this device.', severity: 'success' })
  }

  const toPayload = () => {
    const trim = (v: string) => {
      const t = v.trim()
      return t === '' ? null : t
    }
    return {
      first_name: form.first_name.trim(),
      middle_name: trim(form.middle_name),
      last_name: trim(form.last_name),
      mobile_number: normalizeMobile(form.mobile_number),
      personal_email: trim(form.personal_email),
      dob: trim(form.dob),
      gender: trim(form.gender),
      aadhaar_number: trim(form.aadhaar_number),
      date_of_joining: trim(form.date_of_joining),
      department_id: trim(form.department_id),
      designation: trim(form.designation),
      hierarchy: trim(form.hierarchy),
      branch: trim(form.branch),
      employee_category: form.employee_category,
      system_role: form.system_role,
      employment_type: form.employment_type,
    }
  }

  /**
   * Create the employee record now (consuming the verified OTP stamp), or
   * resume the existing record for this mobile if one was already created
   * in an earlier, abandoned attempt. Returns the employee or null.
   */
  const ensureEmployeeCreated = async (): Promise<Employee | null> => {
    if (createdEmployee) {
      return createdEmployee as Employee
    }
    if (creatingRef.current) return creatingRef.current
    if (errors.first_name || errors.mobile_number) return null
    const run = async (): Promise<Employee | null> => {
      try {
        const created: Employee = await createEmployee.mutateAsync(toPayload())
        setCreatedEmployee(created)
        if (created.mobile_verified_at) setMobileVerifiedAt(created.mobile_verified_at)
        setSnack({
          message: `Employee created: ${created.display_name} (${created.employee_code}) — visible in Manage Employees with onboarding progress. You can leave and return anytime; verification will not be asked again.`,
          severity: 'success',
        })
        return created
      } catch (e: unknown) {
        const status = (e as any)?.response?.status
        if (status === 409) {
          try {
            const res = await apiClient.get('/api/v1/employees', { params: { q: normalizeMobile(form.mobile_number), page: 1, page_size: 5 } })
            const existing = (res.data?.items || [])[0] as Employee | undefined
            if (existing) {
              setCreatedEmployee(existing)
              if (existing.mobile_verified_at) setMobileVerifiedAt(existing.mobile_verified_at)
              setForm((f) => ({
                ...f,
                first_name: existing.first_name || f.first_name,
                middle_name: existing.middle_name || f.middle_name,
                last_name: existing.last_name || f.last_name,
                personal_email: existing.personal_email || f.personal_email,
                dob: existing.dob || f.dob,
                gender: (existing.gender as string) || f.gender,
              }))
              setSnack({
                message: `Resuming existing employee ${existing.display_name} (${existing.employee_code}) for this mobile — verification saved, no need to verify again.`,
                severity: 'success',
              })
              return existing
            }
          } catch {
            // fall through to the error message below
          }
        }
        setSnack({ message: apiErrorDetail(e, 'Could not create the employee record. Please try again.'), severity: 'error' })
        return null
      }
    }
    creatingRef.current = run()
    try {
      return await creatingRef.current
    } finally {
      creatingRef.current = null
    }
  }

  const handleEnroll = async () => {
    if (errors.first_name || errors.mobile_number) {
      setActiveStep(0)
      setSnack({
        message: errors.first_name || errors.mobile_number,
        severity: 'error',
      })
      return
    }
    try {
      // The record was already created at mobile verification; this final
      // step saves the remaining details onto that same record.
      const created: any = createdEmployee
        ? await updateEmployee.mutateAsync({ id: createdEmployee.id, payload: toPayload() })
        : await createEmployee.mutateAsync(toPayload())
      clearDraft()
      setCreatedEmployee(created)
      setSnack({
        message: `Employee enrolled: ${created.display_name} (${created.employee_code}).`,
        severity: 'success',
      })
      // Enrollment ends here. Onboarding happens through the secure public
      // link (employee's own device + OTP) - generate and show it now.
      try {
        const link: any = await createLink.mutateAsync(created.id)
        setLinkResult({ employee: created, url: link?.onboarding_url || null, whatsappStatus: link?.whatsapp_status ?? null, whatsappMaskedPhone: link?.whatsapp_masked_phone ?? null, whatsappOpenUrl: link?.whatsapp_open_url ?? null })
      } catch {
        setLinkResult({ employee: created, url: null })
      }
    } catch (e: unknown) {
      setSnack({ message: apiErrorDetail(e, 'Could not enroll the employee.'), severity: 'error' })
    }
  }

  const departmentName = form.department_id
    ? (departments.find((d: any) => d.id === form.department_id)?.name ?? form.department_id)
    : '—'

  const reviewRows: [string, string][] = [
    ['Employee name', [form.first_name, form.middle_name, form.last_name].filter(Boolean).join(' ') || '—'],
    ['Mobile number', form.mobile_number.trim() || '-'],
    ['Mobile verified (WhatsApp OTP)', phoneLocked ? 'Yes' : 'Not verified'],
    ['Personal email', form.personal_email.trim() || '—'],
    ['Date of birth', form.dob || '—'],
    ['Gender', form.gender || '—'],
    ['Date of joining (auto)', createdEmployee?.date_of_joining ? String(createdEmployee.date_of_joining).slice(0, 10) : new Date().toISOString().slice(0, 10)],
    ['Department', departmentName],
    ['Designation', form.designation.trim() || '—'],
    ['Branch', form.branch.trim() || '—'],
    ['Employee category', form.employee_category],
    ['System role', form.system_role],
    ['Employment type', form.employment_type],
  ]

  const deliveryNotice = linkResult?.url ? onboardingDeliveryNotice(linkResult.whatsappStatus, linkResult.whatsappMaskedPhone) : null

  if (!canCreate) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1240, mx: 'auto' }}>
        <Alert severity="warning" sx={{ mb: 2 }}>
          You do not have permission to enroll employees (employee:create). Ask an administrator if you need access.
        </Alert>
        <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/academic/employees')}>
          Back to employees
        </Button>
      </Box>
    )
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1240, mx: 'auto' }}>
      <Reveal>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2} sx={{ mb: 2 }}>
          <Box>
            <Button
              startIcon={<ArrowLeft size={16} />}
              onClick={() => navigate('/dashboard/academic/employees')}
              sx={{ mb: 1, px: 0 }}
            >
              Back to employees
            </Button>
            <Typography variant="h5" fontWeight={700}>
              Enroll Employee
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
            {createdEmployee && (
              <Chip
                size="small"
                color="success"
                variant="outlined"
                icon={<CheckCircle2 size={14} />}
                label={`Employee ${createdEmployee.employee_code} created — in Manage Employees`}
                onClick={() => navigate('/dashboard/academic/employees/manage')}
                sx={{ cursor: 'pointer' }}
              />
            )}
          </Stack>
        </Stack>
      </Reveal>

      {departmentsSettled && departments.length === 0 && (
        <Reveal delay={0.02}>
          <Card sx={{ ...sectionCardSx, mb: 2 }}>
            <Stack spacing={1.5}>
              <Box>
                <Typography variant="subtitle1" fontWeight={700}>Departments</Typography>
                <Typography variant="body2" color="text.secondary">
                  No departments are configured for this institution yet. Enrollment can continue — a department can be assigned later — or set departments up first in Structure.
                </Typography>
              </Box>
              <Stack direction="row" alignItems="center" spacing={1.5}>
                <Box sx={{ width: 26, height: 26, flexShrink: 0, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'warning.light', color: 'warning.contrastText' }}>
                  <AlertTriangle size={15} />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="body2" fontWeight={600}>Department</Typography>
                  <Typography variant="caption" color="text.secondary">Shown in the Employment step dropdown once configured.</Typography>
                </Box>
                <Button size="small" variant="outlined" color="warning" onClick={() => navigate('/dashboard/academic/structure')}>Set up</Button>
              </Stack>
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
          <Box sx={{ mb: 3 }}>
            <Typography variant="h6" fontWeight={700}>{STEPS[activeStep].label}</Typography>
            <Typography variant="body2" color="text.secondary">{STEPS[activeStep].description}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
              {activeStep === 0 && 'Enter the employee’s name and contact details. Verify the mobile on WhatsApp below — same verification as New Admission. As soon as the mobile is verified, the employee record is created and appears in Manage Employees with onboarding progress; you can leave and return anytime without verifying again.'}
              {activeStep === 1 && 'Set department, designation and placement. Date of joining is recorded automatically when the employee record is created. This step is optional — use "Next" or "Skip step".'}
              {activeStep === 2 && 'Review the summary and click "Enroll employee" to save. Employee code and official email are generated by the system, then an onboarding link is generated on this screen for you to share with the employee.'}
            </Typography>
          </Box>

          {STEPS[activeStep].key === 'employee' && (
            <FieldRow>
              <F sm={4}>
                <TextField label="First name" required fullWidth disabled={Boolean(verifiedPhone)} value={form.first_name} onChange={(e) => setField('first_name', e.target.value)} error={Boolean(errors.first_name && form.first_name === '' && savedAt)} helperText={verifiedPhone ? 'Verified — locked' : errors.first_name && savedAt ? errors.first_name : undefined} />
              </F>
              <F sm={4}>
                <TextField label="Middle name" fullWidth disabled={Boolean(verifiedPhone)} value={form.middle_name} onChange={(e) => setField('middle_name', e.target.value)} />
              </F>
              <F sm={4}>
                <TextField label="Last name" fullWidth disabled={Boolean(verifiedPhone)} value={form.last_name} onChange={(e) => setField('last_name', e.target.value)} />
              </F>
              <F sm={4}>
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <TextField
                    label="Mobile number (WhatsApp)"
                    required
                    fullWidth
                    value={phoneLocked ? maskMobile(form.mobile_number) : form.mobile_number}
                    onChange={(e) => {
                      setField('mobile_number', e.target.value)
                      if (verifiedPhone && normalizeMobile(e.target.value) !== normalizeMobile(verifiedPhone)) {
                        setVerifiedPhone(null)
                      }
                    }}
                    disabled={phoneLocked}
                    error={Boolean(errors.mobile_number && form.mobile_number)}
                    helperText={phoneLocked ? `Verified ${maskMobile(form.mobile_number)} — locked` : form.mobile_number ? errors.mobile_number : '10-digit Indian mobile number used for OTP verification'}
                  />
                  {phoneLocked && (
                    <Chip icon={<CheckCircle2 size={14} />} label="Verified" color="success" sx={{ mt: 0.75, whiteSpace: 'nowrap' }} />
                  )}
                </Stack>
              </F>
              <F sm={12}>
                <EmployeePhoneOtpVerification
                  phone={form.mobile_number}
                  employeeName={[form.first_name, form.middle_name, form.last_name].filter(Boolean).join(' ') || undefined}
                  verifiedAt={createdEmployee?.mobile_verified_at ?? mobileVerifiedAt ?? undefined}
                  notify={(message, severity) => setSnack({ message, severity })}
                  onVerified={(verifiedAt) => {
                    setVerifiedPhone(form.mobile_number.trim())
                    setMobileVerifiedAt(verifiedAt || null)
                    void ensureEmployeeCreated()
                  }}
                  onVerifiedChange={(verified) => { if (!verified) { setVerifiedPhone(null); setMobileVerifiedAt(null) } }}
                  onReset={createdEmployee ? undefined : () => { setVerifiedPhone(null); setMobileVerifiedAt(null) }}
                />
              </F>
              <F sm={4}>
                <TextField label="Personal email" fullWidth value={form.personal_email} onChange={(e) => setField('personal_email', e.target.value)} error={Boolean(errors.personal_email)} helperText={errors.personal_email || undefined} />
              </F>
              <F sm={4}>
                <TextField label="Aadhaar number" fullWidth value={form.aadhaar_number} onChange={(e) => setField('aadhaar_number', e.target.value.replace(/\D/g, '').slice(0, 12))} error={Boolean(errors.aadhaar_number)} helperText={errors.aadhaar_number || 'Optional — stored masked/encrypted, never shown in full'} />
              </F>
              <F sm={4}><DateField label="Date of birth" value={form.dob} onChange={(v) => setField('dob', v)} /></F>
              <F sm={4}>
                <TextField select label="Gender" fullWidth value={form.gender} onChange={(e) => setField('gender', e.target.value)}>
                  <MenuItem value="">Select</MenuItem>
                  <MenuItem value="Male">Male</MenuItem>
                  <MenuItem value="Female">Female</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </TextField>
              </F>
            </FieldRow>
          )}

          {STEPS[activeStep].key === 'employment' && (
            <FieldRow>
              <F sm={4}>
                <TextField
                  label="Date of joining (auto)"
                  fullWidth
                  disabled
                  value={new Date().toISOString().slice(0, 10)}
                  helperText="Recorded automatically at enrollment — locked"
                />
              </F>
              <F sm={4}>
                <TextField select label="Department" fullWidth value={form.department_id} onChange={(e) => setField('department_id', e.target.value)} helperText={departments.length === 0 ? 'No departments configured yet' : undefined}>
                  <MenuItem value="">No department</MenuItem>
                  {departments.map((d: any) => (
                    <MenuItem key={d.id} value={d.id}>{d.name || d.code}</MenuItem>
                  ))}
                </TextField>
              </F>
              <F sm={4}>
                {designationMasters.length > 0 ? (
                  <TextField select label="Designation" fullWidth value={form.designation} onChange={(e) => setField('designation', e.target.value)} helperText="From Employee Setup designations">
                    <MenuItem value="">No designation</MenuItem>
                    {designationMasters.map((o) => <MenuItem key={o.id} value={o.value}>{o.value}</MenuItem>)}
                  </TextField>
                ) : (
                  <TextField label="Designation" fullWidth value={form.designation} onChange={(e) => setField('designation', e.target.value)} helperText="Professional position (configure designations in Employee Setup for a dropdown)" />
                )}
              </F>
              <F sm={4}>
                <TextField label="Branch" select fullWidth value={form.branch} onChange={(e) => setField('branch', e.target.value)} helperText={campuses.length === 0 ? 'No campuses configured in Structure yet' : 'From Structure campuses'}>
                  <MenuItem value="">No branch</MenuItem>
                  {campuses.map((c: any) => <MenuItem key={c.id} value={c.name || c.code}>{c.name || c.code}</MenuItem>)}
                </TextField>
              </F>
              <F sm={4}>
                <TextField select label="Employee category" fullWidth value={form.employee_category} onChange={(e) => setField('employee_category', e.target.value)}>
                  {categoryValues.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
                </TextField>
              </F>
              <F sm={4}>
                <TextField select label="Employment type" fullWidth value={form.employment_type} onChange={(e) => setField('employment_type', e.target.value)}>
                  {typeValues.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
                </TextField>
              </F>
            </FieldRow>
          )}

          {STEPS[activeStep].key === 'review' && (
            <Stack spacing={2}>
              <Stack spacing={1}>
                {reviewRows.map(([label, value]) => (
                  <Stack key={label} direction="row" spacing={2} sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}>
                    <Typography variant="body2" color="text.secondary" sx={{ width: 220, flexShrink: 0 }}>{label}</Typography>
                    <Typography variant="body2" fontWeight={600}>{value}</Typography>
                  </Stack>
                ))}
              </Stack>
              <Alert severity="info" variant="outlined">
                {createdEmployee
                  ? <>Employee <b>{createdEmployee.employee_code}</b> is already created and visible in Manage Employees with onboarding progress. Clicking “Enroll employee” saves these final details onto that record and generates a secure onboarding link on this screen for you to share with the employee (WhatsApp, email, print or in person).</>
                  : 'Enrolling creates the employee record with a system-generated employee code and official email, then generates a secure onboarding link on this screen for you to share with the employee (WhatsApp, email, print or in person). The employee completes onboarding on their own device after OTP verification.'}
              </Alert>
            </Stack>
          )}

          {linkResult && (
            <Stack spacing={2}>
              <Alert severity="success" icon={<CheckCircle2 size={18} />}>
                Employee enrolled: <b>{linkResult.employee.display_name} ({linkResult.employee.employee_code})</b>. The secure onboarding link below is for the employee to open on their own device, verify their mobile by OTP, and complete Personal, Professional, Emergency, Skills and Review steps.
              </Alert>
              {deliveryNotice && <Alert severity={deliveryNotice.severity}>{deliveryNotice.text}</Alert>}
              {linkResult.url ? (
                <>
                  <TextField label="Onboarding link (single-use · expires in 7 days)" fullWidth value={linkResult.url} InputProps={{ readOnly: true }} />
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    <Button
                      variant="contained"
                      startIcon={<Copy size={16} />}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(linkResult.url as string)
                          setSnack({ message: 'Onboarding link copied.', severity: 'success' })
                        } catch {
                          setSnack({ message: 'Could not copy automatically — select the link and copy manually.', severity: 'error' })
                        }
                      }}
                    >
                      Copy link
                    </Button>
                    <Button variant="outlined" startIcon={<ExternalLink size={16} />} href={linkResult.url} target="_blank" rel="noreferrer">
                      Open link
                    </Button>
                    {linkResult.whatsappOpenUrl && (
                      <Button variant="outlined" color="success" startIcon={<MessageCircle size={16} />} href={linkResult.whatsappOpenUrl} target="_blank" rel="noreferrer">
                        Open in WhatsApp
                      </Button>
                    )}
                    <Button variant="text" onClick={() => navigate('/dashboard/academic/employees/manage')}>
                      Go to Manage Employees
                    </Button>
                    <Button variant="text" onClick={() => { setLinkResult(null); setForm(EMPTY_FORM); setVerifiedPhone(null); setMobileVerifiedAt(null); setCreatedEmployee(null); setActiveStep(0) }}>
                      Enroll another employee
                    </Button>
                  </Stack>
                </>
              ) : (
                <Stack spacing={1.5}>
                  <Alert severity="warning">The onboarding link could not be generated right now — the employee record is saved. Create the link anytime from Manage Employees → Onboarding link.</Alert>
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    <Button variant="contained" onClick={() => navigate('/dashboard/academic/employees/manage')}>
                      Go to Manage Employees
                    </Button>
                    <Button variant="text" onClick={() => { setLinkResult(null); setForm(EMPTY_FORM); setVerifiedPhone(null); setMobileVerifiedAt(null); setCreatedEmployee(null); setActiveStep(0) }}>
                      Enroll another employee
                    </Button>
                  </Stack>
                </Stack>
              )}
            </Stack>
          )}

          <Divider sx={{ my: 3 }} />

          {!linkResult && (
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
              <Button variant="outlined" startIcon={<Save size={16} />} onClick={handleSaveDraft} disabled={createEmployee.isPending}>
                Save draft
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
              {STEPS[activeStep].key === 'review' ? (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => void handleEnroll()}
                  disabled={createEmployee.isPending || updateEmployee.isPending || !stepValid('employee')}
                  startIcon={<UserPlus size={16} />}
                >
                  {createEmployee.isPending || updateEmployee.isPending ? 'Enrolling…' : 'Enroll employee'}
                </Button>
              ) : (
                <Button variant="contained" onClick={handleNext} disabled={!stepValid(STEPS[activeStep].key)} endIcon={<ArrowRight size={16} />}>
                  Next
                </Button>
              )}
            </Stack>
          </Stack>
          )}
        </Card>
      </Reveal>

      <Snackbar open={Boolean(snack)} autoHideDuration={4000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)} variant="filled">{snack.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}
