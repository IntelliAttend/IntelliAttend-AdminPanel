import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  InputAdornment,
  MenuItem,
  Radio,
  RadioGroup,
  Stack,
  Step,
  StepButton,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Save } from 'lucide-react'
import { employeesApi } from '../api'
import { BLOOD_GROUPS, COUNTRIES, INDIAN_STATES, MARITAL_STATUSES, citiesForState, requiredDocumentsForRole } from '../constants'

type OnbQuestion = { key: string; label: string; category: string; response_type: string; options?: string[] | null; required: boolean }
type Row = Record<string, string>

const STEPS = [
  { key: 'personal', label: 'Personal', description: 'Profile photo, date of birth, gender and address' },
  { key: 'professional', label: 'Professional', description: 'Highest qualification and previous experience' },
  { key: 'emergency', label: 'Emergency', description: 'Emergency contact details' },
  { key: 'skills', label: 'Skills & Capabilities', description: 'Additional skills and capabilities questionnaire' },
  { key: 'review', label: 'Review & Submit', description: 'Preview, declaration and submission' },
] as const

type StepKey = (typeof STEPS)[number]['key']

const emptyQual = (): Row => ({ qualification: '', institution: '', year: '' })
const emptyExp = (): Row => ({ role: '', organization: '', years: '' })
const emptyEmergency = (): Row => ({ name: '', relationship: '', phone: '', address: '' })

export default function OnboardingWizardForm({
  token,
  data,
  questions,
  onSubmitted,
  onError,
  controlledStep,
  onStepChange,
  hideOwnStepper = false,
  submitOverride,
  uploadOverride,
}: {
  token: string
  data: any
  questions: OnbQuestion[]
  onSubmitted: () => void
  onError: (msg: string | null) => void
  /** When set, the parent wizard owns the stepper (merged single-wizard flow). */
  controlledStep?: number
  onStepChange?: (step: number) => void
  hideOwnStepper?: boolean
  /** Assisted mode (Enroll wizard): submit/upload via admin endpoints instead of public token endpoints. */
  submitOverride?: (payload: Record<string, unknown>) => Promise<void>
  uploadOverride?: (file: File, kind: 'photo' | 'document') => Promise<{ storage_key: string; name: string; kind: string; size?: number }>
}) {
  const draftKey = `employees:onboard:draft:${data.employee_id || token.slice(0, 16)}`
  // Draft is applied synchronously as initial state (not in an effect), so
  // autosave can never clobber it before restore — reload-safe in dev+prod.
  const [initialDraft] = useState(() => {
    try {
      const raw = localStorage.getItem(draftKey)
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  })
  const hydrated = useRef(true)

  const [internalStep, setInternalStep] = useState(() => (typeof initialDraft?.activeStep === 'number' ? Math.min(initialDraft.activeStep, STEPS.length - 1) : 0))
  const activeStep = controlledStep ?? internalStep
  const setActiveStep = (updater: number | ((s: number) => number)) => {
    const next = typeof updater === 'function' ? (updater as (s: number) => number)(activeStep) : updater
    setInternalStep(next)
    onStepChange?.(next)
  }
  const [savedAt, setSavedAt] = useState<string | undefined>(() => initialDraft?.savedAt)
  const [saving, setSaving] = useState(false)
  const [declaration, setDeclaration] = useState(false)

  const [personal, setPersonal] = useState<Row>(() => ({
    dob: data.dob || '', gender: data.gender || '', blood_group: data.blood_group || '',
    marital_status: data.marital_status || '', photo_url: data.photo_url || '',
    personal_email: data.personal_email || '', address_line1: data.address_line1 || '',
    address_line2: data.address_line2 || '', city: data.city || '', state_name: data.state_name || '',
    postal_code: data.postal_code || '', country: data.country || 'India', notes: data.notes || '',
    ...(initialDraft?.personal || {}),
  }))
  const [quals, setQuals] = useState<Row[]>(() => (Array.isArray(initialDraft?.quals) && initialDraft.quals.length ? initialDraft.quals : (data.qualifications as Row[])?.length ? (data.qualifications as Row[]) : [emptyQual()]))
  const [exps, setExps] = useState<Row[]>(() => (Array.isArray(initialDraft?.exps) && initialDraft.exps.length ? initialDraft.exps : (data.experience as Row[])?.length ? (data.experience as Row[]) : [emptyExp()]))
  const [emergs, setEmergs] = useState<Row[]>(() => (Array.isArray(initialDraft?.emergs) && initialDraft.emergs.length ? initialDraft.emergs : (data.emergency_contacts as Row[])?.length ? (data.emergency_contacts as Row[]) : [emptyEmergency()]))
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => {
    if (initialDraft?.answers) return initialDraft.answers
    const s = { ...(data.skills || {}) }
    delete s.declaration
    return s
  })
  const [docs, setDocs] = useState<Array<{ name: string; storage_key: string; kind: string; size?: number; doc_type?: string }>>(
    () => (Array.isArray(initialDraft?.docs) ? initialDraft.docs : Array.isArray(data.documents) ? data.documents.filter((d: any) => d && typeof d === 'object' && d.storage_key) : []),
  )
  // Role-wise required documents (server enforces the identical list).
  const roleLabel = data.employee_category || data.system_role || 'your role'
  const requiredDocs = requiredDocumentsForRole(roleLabel)
  const docMatchesType = (entry: { name?: string; doc_type?: string }, req: { key: string; keywords: string[] }) =>
    entry.doc_type === req.key || req.keywords.some((kw) => (entry.name || '').toLowerCase().includes(kw))
  const missingRequiredDocs = requiredDocs.filter((req) => !docs.some((d) => docMatchesType(d, req)))
  const [docTypeSelection, setDocTypeSelection] = useState('')
  const effectiveDocType = docTypeSelection || missingRequiredDocs[0]?.key || requiredDocs[0]?.key
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  const uploadFile = async (file: File | undefined, kind: 'photo' | 'document') => {
    if (!file) return
    const setBusy = kind === 'photo' ? setUploadingPhoto : setUploadingDoc
    setBusy(true)
    onError(null)
    try {
      const r = uploadOverride ? await uploadOverride(file, kind) : await employeesApi.publicUpload(token, file, kind)
      if (kind === 'photo') {
        setP('photo_url', r.storage_key)
      } else {
        setDocs((d) => [...d, { name: r.name, storage_key: r.storage_key, kind: r.kind, size: r.size, doc_type: effectiveDocType }])
      }
    } catch (e: any) {
      onError(e?.response?.data?.detail || e?.response?.data?.message || 'Upload failed.')
    } finally {
      setBusy(false)
    }
  }

  // Autosave declared BEFORE the restore effect: on mount it runs first
  // while hydrated is still false and skips, so it can never clobber the
  // saved draft before restore reads it (StrictMode double-invoke safe).
  useEffect(() => {
    if (!hydrated.current) return
    try {
      // Redact PII from browser-stored draft (same-device convenience only).
      // Sensitive identity/contact fields are re-entered from memory/server.
      const safePersonal = {
        ...personal,
        dob: '',
        personal_email: '',
        address_line1: '',
        address_line2: '',
        city: '',
        state_name: '',
        postal_code: '',
        notes: '',
      }
      const safeEmergs = emergs.map((r) => ({ ...r, name: '', phone: '', address: '' }))
      localStorage.setItem(draftKey, JSON.stringify({ personal: safePersonal, quals, exps, emergs: safeEmergs, answers, docs, activeStep, savedAt: new Date().toISOString() }))
      setSavedAt(new Date().toISOString())
    } catch { /* storage full/unavailable — form still works in-memory */ }
  }, [personal, quals, exps, emergs, answers, docs, activeStep, draftKey])

  // (Draft was applied synchronously as initial state above.)

  const setP = (k: string, v: string) => setPersonal((p) => ({ ...p, [k]: v }))
  const setRow = (setter: React.Dispatch<React.SetStateAction<Row[]>>, i: number, k: string, v: string) =>
    setter((rows) => rows.map((r, idx) => (idx === i ? { ...r, [k]: v } : r)))
  const addRow = (setter: React.Dispatch<React.SetStateAction<Row[]>>, empty: () => Row) =>
    setter((rows) => [...rows, empty()])
  const removeRow = (setter: React.Dispatch<React.SetStateAction<Row[]>>, i: number) =>
    setter((rows) => (rows.length <= 1 ? rows : rows.filter((_, idx) => idx !== i)))

  const emailInvalid = Boolean(personal.personal_email && !/^\S+@\S+\.\S+$/.test(personal.personal_email))
  const emergencyInvalid = emergs.some((r) => {
    const digits = (r.phone || '').replace(/\D/g, '')
    return digits.length > 0 && digits.length !== 10 && !(digits.length === 12 && digits.startsWith('91'))
  })
  const missingRequiredSkills = useMemo(
    () => questions.filter((q) => q.required && (answers[q.key] === undefined || answers[q.key] === '')),
    [questions, answers],
  )

  // Every role-required supporting document is mandatory — the wizard
  // cannot be submitted while any is missing (server enforces the same).
  const hasRequiredDocument = missingRequiredDocs.length === 0

  // Per-page completion gates — Next (and submit) stay disabled until the
  // details on the current page are actually filled, mirroring the server.
  const personalComplete = Boolean(personal.dob && personal.gender && personal.address_line1.trim() && personal.city && personal.state_name && !emailInvalid)
  const filledQuals = quals.filter((r) => Object.values(r).some((v) => (v || '').trim() !== ''))
  const professionalComplete = filledQuals.length > 0 && filledQuals.every((r) => r.qualification.trim() && r.institution.trim() && /^\d{4}$/.test(r.year.trim()))
  const normalizeEmergencyPhone = (v: string): string => {
    let d = v.replace(/\D/g, '')
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
    if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
    return d.slice(0, 10)
  }
  const filledEmergs = emergs.filter((r) => Object.values(r).some((v) => (v || '').trim() !== ''))
  const emergencyComplete = filledEmergs.length > 0 && filledEmergs.every((r) => r.name.trim() && r.relationship && normalizeEmergencyPhone(r.phone).length === 10)

  const stepValid = (key: StepKey) => {
    if (key === 'personal') return personalComplete
    if (key === 'professional') return professionalComplete
    if (key === 'emergency') return emergencyComplete
    if (key === 'skills') return missingRequiredSkills.length === 0
    if (key === 'review') return hasRequiredDocument
    return true
  }
  const firstInvalid = STEPS.findIndex((s) => !stepValid(s.key))
  const reachable = firstInvalid === -1 ? STEPS.length - 1 : firstInvalid

  useEffect(() => {
    if (activeStep > reachable) setActiveStep(reachable)
  }, [activeStep, reachable])

  const nonEmpty = (rows: Row[]) => rows.filter((r) => Object.values(r).some((v) => (v || '').trim() !== ''))

  const submit = async () => {
    onError(null)
    if (!stepValid('personal') || !stepValid('professional') || !stepValid('emergency') || !stepValid('skills')) {
      onError('Please complete all required details in every step before submitting.')
      setActiveStep(firstInvalid === -1 ? 0 : firstInvalid)
      return
    }
    if (!hasRequiredDocument) {
      onError(`Please upload the required supporting document(s) before submitting: ${missingRequiredDocs.map((d) => d.label).join(', ')}.`)
      return
    }
    setSaving(true)
    try {
            const payload = {
        ...personal,
        date_of_joining: undefined,
        qualifications: nonEmpty(quals),
        experience: nonEmpty(exps),
        emergency_contacts: nonEmpty(emergs),
        skills: answers,
        documents: docs,
        declaration_accepted: declaration,
      }
if (submitOverride) {
        await submitOverride({
          ...payload,
        })
      } else {
        await employeesApi.publicSubmit(token, payload)
      }
      try { localStorage.removeItem(draftKey) } catch { /* ignore */ }
      onSubmitted()
    } catch (e: any) {
      onError(e?.response?.data?.detail || e?.response?.data?.message || 'Could not submit onboarding details.')
    } finally {
      setSaving(false)
    }
  }

  const groupedQuestions = useMemo(() => {
    const groups = new Map<string, OnbQuestion[]>()
    for (const q of questions) {
      const arr = groups.get(q.category) || []
      arr.push(q)
      groups.set(q.category, arr)
    }
    return [...groups.entries()]
  }, [questions])

  const current = STEPS[activeStep]

  return (
    <Box sx={{ mt: 3 }}>
      <Alert severity="success" icon={<CheckCircle2 size={18} />} sx={{ mb: 2 }}>
        Mobile verified. Complete the wizard below — your progress saves on this device automatically.
      </Alert>

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Step {activeStep + 1} of {STEPS.length}
        </Typography>
        <Chip size="small" variant="outlined" label={savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString()}` : 'Not saved yet'} />
      </Stack>

      {!hideOwnStepper && (
        <Stepper nonLinear activeStep={activeStep} alternativeLabel sx={{ mb: 3 }}>
          {STEPS.map((step, index) => (
            <Step key={step.key} completed={index < activeStep}>
              <StepButton color="inherit" disabled={index > reachable} onClick={() => setActiveStep(index)}>
                <StepLabel error={index <= activeStep && !stepValid(step.key) && (step.key === 'personal' ? !personalComplete : step.key === 'professional' ? !professionalComplete : step.key === 'emergency' ? !emergencyComplete : step.key === 'skills' ? missingRequiredSkills.length > 0 : step.key === 'review' ? !hasRequiredDocument : false)}>
                  {step.label}
                </StepLabel>
              </StepButton>
            </Step>
          ))}
        </Stepper>
      )}

      <Box sx={{ mb: 3 }}>
        <Typography variant="h6" fontWeight={700}>{current.label}</Typography>
        <Typography variant="body2" color="text.secondary">{current.description}</Typography>
      </Box>

      {current.key === 'personal' && (
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
            <TextField label="Profile photograph" fullWidth value={personal.photo_url} onChange={(e) => setP('photo_url', e.target.value)} helperText="Upload a photo (JPG/PNG/WebP, max 5MB) or paste an existing URL." />
            <Button component="label" variant="outlined" disabled={uploadingPhoto} sx={{ whiteSpace: 'nowrap', mt: 0.5 }}>
              {uploadingPhoto ? 'Uploading…' : 'Upload photo'}
              <input
                type="file"
                hidden
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => { void uploadFile(e.target.files?.[0], 'photo'); e.target.value = '' }}
              />
            </Button>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Date of Birth" required type="date" fullWidth InputLabelProps={{ shrink: true }} value={personal.dob} onChange={(e) => setP('dob', e.target.value)} />
            <TextField select label="Gender" required fullWidth value={personal.gender} onChange={(e) => setP('gender', e.target.value)}>
              <MenuItem value="">Select</MenuItem><MenuItem value="Male">Male</MenuItem><MenuItem value="Female">Female</MenuItem><MenuItem value="Other">Other</MenuItem>
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField select label="Blood Group" fullWidth value={personal.blood_group} onChange={(e) => setP('blood_group', e.target.value)}>
                <MenuItem value="">Select blood group</MenuItem>
                {BLOOD_GROUPS.map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}
              </TextField>
            <TextField select label="Marital Status" fullWidth value={personal.marital_status} onChange={(e) => setP('marital_status', e.target.value)}>
                <MenuItem value="">Select</MenuItem>
                {MARITAL_STATUSES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
              </TextField>
          </Stack>
          <TextField label="Personal Email" type="email" fullWidth value={personal.personal_email} onChange={(e) => setP('personal_email', e.target.value)} error={emailInvalid} helperText={emailInvalid ? 'Enter a valid email address.' : undefined} />
          <TextField label="Address Line 1" required fullWidth value={personal.address_line1} onChange={(e) => setP('address_line1', e.target.value)} />
          <TextField label="Address Line 2" fullWidth value={personal.address_line2} onChange={(e) => setP('address_line2', e.target.value)} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField select label="City" required fullWidth disabled={!personal.state_name} value={personal.city} onChange={(e) => setP('city', e.target.value)} helperText={personal.state_name ? `Cities in ${personal.state_name}` : 'Select a state first' }>
              <MenuItem value="">Select city</MenuItem>
              {citiesForState(personal.state_name).map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
            <TextField select label="State" required fullWidth value={personal.state_name} onChange={(e) => { setP('state_name', e.target.value); setP('city', '') }}>
              <MenuItem value="">Select state</MenuItem>
              {INDIAN_STATES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Postal Code" fullWidth value={personal.postal_code} onChange={(e) => setP('postal_code', e.target.value)} />
            <TextField select label="Country" fullWidth value={personal.country} onChange={(e) => setP('country', e.target.value)}>
              {COUNTRIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
          </Stack>
        </Stack>
      )}

      {current.key === 'professional' && (
        <Stack spacing={3}>
          <Box>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Educational qualifications</Typography>
            {quals.map((r, i) => (
              <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1 }} alignItems="flex-start">
                <TextField label="Qualification" required fullWidth value={r.qualification} onChange={(e) => setRow(setQuals, i, 'qualification', e.target.value)} />
                <TextField label="Institution" required fullWidth value={r.institution} onChange={(e) => setRow(setQuals, i, 'institution', e.target.value)} />
                <TextField
                  label="Year"
                  required
                  fullWidth
                  value={r.year}
                  onChange={(e) => setRow(setQuals, i, 'year', e.target.value.replace(/\D/g, '').slice(0, 4))}
                  inputProps={{ inputMode: 'numeric', maxLength: 4 }}
                  error={Boolean(r.year && !/^\d{4}$/.test(r.year))}
                  helperText={r.year && !/^\d{4}$/.test(r.year) ? 'Enter a 4-digit year (numbers only).' : undefined}
                />
                <Button size="small" variant="text" color="error" disabled={quals.length <= 1} onClick={() => removeRow(setQuals, i)}>Remove</Button>
              </Stack>
            ))}
            <Button size="small" variant="outlined" onClick={() => addRow(setQuals, emptyQual)}>Add qualification</Button>
          </Box>
          <Box>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Previous experience</Typography>
            {exps.map((r, i) => (
              <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1 }} alignItems="flex-start">
                <TextField label="Role" fullWidth value={r.role} onChange={(e) => setRow(setExps, i, 'role', e.target.value)} />
                <TextField label="Organization" fullWidth value={r.organization} onChange={(e) => setRow(setExps, i, 'organization', e.target.value)} />
                <TextField label="Years" fullWidth value={r.years} onChange={(e) => setRow(setExps, i, 'years', e.target.value.replace(/\D/g, '').slice(0, 3))} inputProps={{ inputMode: 'numeric' }} helperText="Numbers only" />
                <Button size="small" variant="text" color="error" disabled={exps.length <= 1} onClick={() => removeRow(setExps, i)}>Remove</Button>
              </Stack>
            ))}
            <Button size="small" variant="outlined" onClick={() => addRow(setExps, emptyExp)}>Add experience</Button>
          </Box>
        </Stack>
      )}

      {current.key === 'emergency' && (
        <Stack spacing={2}>
          {emergencyInvalid && <Alert severity="warning">One emergency phone number looks incomplete — enter a 10-digit number or clear it.</Alert>}
          {emergs.map((r, i) => (
            <Box key={i} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField label="Contact name" required fullWidth value={r.name} onChange={(e) => setRow(setEmergs, i, 'name', e.target.value)} />
                  <TextField select label="Relationship" required fullWidth value={r.relationship} onChange={(e) => setRow(setEmergs, i, 'relationship', e.target.value)}>
                      <MenuItem value="">Select relationship</MenuItem>
                      {['Spouse', 'Parent', 'Sibling', 'Child', 'Friend', 'Guardian', 'Relative', 'Other'].map((rel) => <MenuItem key={rel} value={rel}>{rel}</MenuItem>)}
                    </TextField>
                </Stack>
                <TextField
                  label="Emergency mobile number"
                  required
                  fullWidth
                  value={r.phone}
                  onChange={(e) => setRow(setEmergs, i, 'phone', normalizeEmergencyPhone(e.target.value))}
                  InputProps={{ startAdornment: <InputAdornment position="start">+91</InputAdornment> }}
                  inputProps={{ inputMode: 'tel', maxLength: 10 }}
                  error={Boolean(r.phone && normalizeEmergencyPhone(r.phone).length !== 10)}
                  helperText={r.phone && normalizeEmergencyPhone(r.phone).length !== 10 ? 'Enter a 10-digit mobile number.' : '10-digit mobile number.'}
                />
                <TextField label="Emergency contact address" fullWidth value={r.address} onChange={(e) => setRow(setEmergs, i, 'address', e.target.value)} />
                <Box><Button size="small" variant="text" color="error" disabled={emergs.length <= 1} onClick={() => removeRow(setEmergs, i)}>Remove contact</Button></Box>
              </Stack>
            </Box>
          ))}
          <Box><Button size="small" variant="outlined" onClick={() => addRow(setEmergs, emptyEmergency)}>Add emergency contact</Button></Box>
        </Stack>
      )}

      {current.key === 'skills' && (
        <Stack spacing={3}>
          {questions.length === 0 && (
            <Alert severity="info">Your institution has not configured skills questions yet. You can continue to review.</Alert>
          )}
          {missingRequiredSkills.length > 0 && (
            <Alert severity="warning">{missingRequiredSkills.length} required question(s) still need an answer.</Alert>
          )}
          {groupedQuestions.map(([category, qs]) => (
            <Box key={category}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1, textTransform: 'capitalize' }}>{category.replace(/_/g, ' ')}</Typography>
              {qs.map((q) => (
                <Box key={q.key} sx={{ mb: 2 }}>
                  <Typography variant="body2" sx={{ mb: 0.5 }}>{q.label}{q.required ? ' *' : ''}</Typography>
                  {q.response_type === 'bool' && (
                    <RadioGroup row value={answers[q.key] === undefined ? '' : String(answers[q.key])} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value === 'true' }))}>
                      <FormControlLabel value="true" control={<Radio size="small" />} label="Yes" />
                      <FormControlLabel value="false" control={<Radio size="small" />} label="No" />
                    </RadioGroup>
                  )}
                  {q.response_type === 'text' && (
                    <TextField fullWidth size="small" value={String(answers[q.key] ?? '')} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))} />
                  )}
                  {q.response_type === 'choice' && (
                    <TextField select fullWidth size="small" value={String(answers[q.key] ?? '')} onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}>
                      <MenuItem value="">Select</MenuItem>
                      {(q.options || []).map((o) => <MenuItem key={String(o)} value={String(o)}>{String(o)}</MenuItem>)}
                    </TextField>
                  )}
                </Box>
              ))}
            </Box>
          ))}
        </Stack>
      )}

      {current.key === 'review' && (
        <Stack spacing={2}>
          <Stack spacing={0.75}>
            {Object.entries(personal).filter(([, v]) => v).map(([k, v]) => (
              <Typography key={k} variant="body2"><b>{k.replace(/_/g, ' ')}:</b> {v}</Typography>
            ))}
            {nonEmpty(quals).map((r, i) => <Typography key={`q${i}`} variant="body2"><b>Qualification:</b> {[r.qualification, r.institution, r.year].filter(Boolean).join(' · ')}</Typography>)}
            {nonEmpty(exps).map((r, i) => <Typography key={`e${i}`} variant="body2"><b>Experience:</b> {[r.role, r.organization, r.years ? `${r.years} yrs` : ''].filter(Boolean).join(' · ')}</Typography>)}
            {nonEmpty(emergs).map((r, i) => <Typography key={`c${i}`} variant="body2"><b>Emergency:</b> {[r.name, r.relationship, r.phone].filter(Boolean).join(' · ')}</Typography>)}
            {Object.entries(answers).map(([k, v]) => <Typography key={k} variant="body2"><b>{k.replace(/_/g, ' ')}:</b> {String(v)}</Typography>)}
          </Stack>
          <TextField label="Notes" fullWidth multiline minRows={2} value={personal.notes} onChange={(e) => setP('notes', e.target.value)} />
          <Box>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>Documents *</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Required documents for {String(roleLabel).replace(/_/g, ' ')} — upload each one below. You cannot submit until every required document is uploaded.
            </Typography>
            <Stack spacing={0.5} sx={{ mb: 1.5 }}>
              {requiredDocs.map((req) => {
                const present = docs.some((d) => docMatchesType(d, req))
                return (
                  <Stack key={req.key} direction="row" spacing={1} alignItems="center">
                    {present ? <CheckCircle2 size={16} color="#10b981" style={{ flexShrink: 0 }} /> : <Clock size={15} style={{ flexShrink: 0, opacity: 0.55 }} />}
                    <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 0 }}>{req.label}</Typography>
                    <Chip size="small" variant="outlined" color={present ? 'success' : 'default'} label={present ? 'Uploaded' : 'Missing'} sx={{ height: 22, fontSize: 11, fontWeight: 600, flexShrink: 0 }} />
                  </Stack>
                )
              })}
            </Stack>
            {!hasRequiredDocument && (
              <Alert severity="warning" sx={{ mb: 1.5 }}>
                Missing required document(s): {missingRequiredDocs.map((d) => d.label).join(', ')}. Please upload them below — you cannot submit onboarding without them.
              </Alert>
            )}
            {docs.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>No documents uploaded yet.</Typography>
            ) : (
              <Stack spacing={0.5} sx={{ mb: 1 }}>
                {docs.map((d, i) => (
                  <Stack key={d.storage_key + i} direction="row" spacing={1} alignItems="center">
                    <Typography variant="body2">{d.name}</Typography>
                    <Chip size="small" variant="outlined" label={`${requiredDocs.find((r) => r.key === d.doc_type)?.label || d.kind}${d.size ? ` · ${(d.size / 1024).toFixed(0)}KB` : ''}`} />
                    <Button size="small" variant="text" color="error" onClick={() => setDocs((all) => all.filter((_, idx) => idx !== i))}>Remove</Button>
                  </Stack>
                ))}
              </Stack>
            )}
            <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap" sx={{ rowGap: 1 }}>
              <TextField select size="small" label="Document type" value={effectiveDocType} onChange={(e) => setDocTypeSelection(e.target.value)} sx={{ minWidth: 260 }}>
                {requiredDocs.map((r) => <MenuItem key={r.key} value={r.key}>{r.label}</MenuItem>)}
              </TextField>
              <Button component="label" variant="outlined" size="small" disabled={uploadingDoc} sx={{ mt: 0.5 }}>
                {uploadingDoc ? 'Uploading…' : 'Upload document'}
                <input
                  type="file"
                  hidden
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => { void uploadFile(e.target.files?.[0], 'document'); e.target.value = '' }}
                />
              </Button>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              PDF or images, max 10MB per file. Files are stored securely under your institution.
            </Typography>
          </Box>
          <FormControlLabel
            control={<input type="checkbox" checked={declaration} onChange={(e) => setDeclaration(e.target.checked)} style={{ width: 18, height: 18 }} />}
            label="I declare that the information provided is correct, and I consent to institution use of these details for employment onboarding."
          />
        </Stack>
      )}

      <Stack direction="row" spacing={1} justifyContent="space-between" alignItems="center" sx={{ mt: 3, position: 'sticky', bottom: 0, bgcolor: 'background.paper', py: 1.5 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Button variant="outlined" startIcon={<Save size={16} />} onClick={() => setSavedAt(new Date().toISOString())}>
            Save draft
          </Button>
          <Typography variant="caption" color="text.secondary">Autosaves on this device as you type.</Typography>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="text" disabled={activeStep === 0} startIcon={<ArrowLeft size={16} />} onClick={() => setActiveStep((s) => Math.max(0, s - 1))}>
            Back
          </Button>
          {activeStep < STEPS.length - 1 ? (
            <Button variant="contained" disabled={!stepValid(current.key)} endIcon={<ArrowRight size={16} />} onClick={() => setActiveStep((s) => Math.min(STEPS.length - 1, s + 1))}>
              Next
            </Button>
          ) : (
            <Button variant="contained" color="primary" disabled={!declaration || !hasRequiredDocument || saving} onClick={() => void submit()}>
              {saving ? 'Submitting…' : data?.onboarding_status === 'submitted' ? 'Resubmit onboarding' : 'Submit onboarding'}
            </Button>
          )}
        </Stack>
      </Stack>
    </Box>
  )
}
