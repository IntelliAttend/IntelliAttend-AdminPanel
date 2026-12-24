/**
 * Institution setup — the dedicated first screen after sign-in.
 *
 * Walks the operator through the dependency-ordered setup chain (campus →
 * department → course → term → batch → section → subjects → fees →
 * faculty), deep-linking each step to the exact screen that completes it.
 * Admissions unlock once campus + course + section + fee structure exist;
 * the institution is fully ready to run when every step is done.
 */
import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Checkbox, Chip, Divider, FormControl, FormControlLabel, FormGroup, Grid, InputLabel, LinearProgress, MenuItem,
  Select, Stack, Switch, TextField, Typography,
} from '@mui/material'
import { CheckCircle2, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import { useOnboardingSummary, useSettings, useSetupFlow, useUpdateInstitutionIdentity, useUpdateSettings, type SetupFlowStep } from '@hooks/useApi'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { ADMISSION_READY_STEPS, useInstitutionSetup } from '../api/useInstitutionSetup'
import NumberingAdmin from '../components/NumberingAdmin'
import { useCampuses, usePrograms } from '../api/useStructure'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DEFAULT_SERVICES = ['DayScholar', 'Residential', 'Semi-Residential', 'Transport']
const STANDARD_ADMISSION_TYPES: { name: string; desc: string }[] = [
  { name: 'Regular', desc: 'First-time entry into Class 1 / the first year of a course' },
  { name: 'Lateral Entry', desc: 'Direct entry into the 2nd year on a diploma or prior credits' },
  { name: 'Transfer / Migration', desc: 'Student moving in from another school or institution' },
  { name: 'Re-admission', desc: 'Returning to this institution after a break in study' },
  { name: 'Spot Admission', desc: 'Leftover-seat admission, only where the competent authority permits it' },
]
const FALLBACK_ADMISSION_TYPES = ['Regular', 'Transfer / Migration', 'Re-admission']
const STANDARD_QUOTAS = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Convenor / Category A', 'Management / Category B', 'NRI / NRI Sponsored', 'Foreign / OCI / CIWG']
/** UDISE+ school categories (2025-26) and AISHE programme levels. */
const BAND_LABELS: Record<string, string> = {
  pre_primary_only: 'Pre-primary only (UDISE 12)',
  primary_1_5: 'Primary, classes 1–5 (UDISE 1)',
  upper_primary_1_8: 'Upper primary, classes 1–8 (UDISE 2)',
  upper_primary_6_8: 'Upper primary only, classes 6–8 (UDISE 4)',
  secondary_1_10: 'Secondary, classes 1–10 (UDISE 6)',
  secondary_6_10: 'Secondary, classes 6–10 (UDISE 7)',
  secondary_9_10: 'Secondary only, classes 9–10 (UDISE 8)',
  higher_secondary_1_12: 'Composite K–12, classes 1–12 (UDISE 3)',
  higher_secondary_6_12: 'Higher secondary, classes 6–12 (UDISE 5)',
  higher_secondary_9_12: 'Higher secondary, classes 9–12 (UDISE 10)',
  senior_secondary_11_12: 'Senior secondary / junior college, 11–12 (UDISE 11)',
  certificate: 'Certificate programme', diploma: 'Diploma programme',
  pg_diploma: 'PG diploma', undergraduate: 'Undergraduate',
  postgraduate: 'Postgraduate', integrated: 'Integrated degree', phd: 'Doctoral (PhD)',
  university_with_colleges: 'University with affiliated colleges',
  school_coaching: 'School-subject coaching', competitive_exam: 'Competitive exam training',
  professional_certification: 'Professional certification', skill_training: 'Skill / vocational training',
}
const SUBTYPE_LABELS: Record<string, string> = {
  government: 'Government', aided: 'Aided', private: 'Private', private_unaided: 'Private unaided',
  engineering: 'Engineering / technology (AICTE)', general_degree: 'General degree (UGC)',
  professional: 'Professional (medical / law / pharmacy)', polytechnic: 'Polytechnic / diploma',
  standalone_diploma: 'Standalone diploma institution',
  constituent_college: 'Constituent college of a university', affiliated_college: 'Affiliated college',
  central: 'Central university', state: 'State university', deemed: 'Deemed university', university_private: 'Private university',
  school_subject: 'School subjects', competitive_exam: 'Competitive exams',
  professional_exam: 'Professional exams', skill_training: 'Skill training',
}
const TYPE_LABELS: Record<string, string> = {
  k12: 'School', college: 'College', university: 'University', coaching: 'Coaching centre',
}
const ARCHETYPE_LABELS: Record<string, string> = {
  k12_school: 'School preset', engineering_college: 'Engineering college preset',
  university: 'University preset', coaching_center: 'Coaching preset',
}
/** The institution chooses which levels it actually serves — the super admin
 * only provisions the broad type. Same vocabulary as the backend band keys. */
const BAND_OPTIONS_BY_TYPE: Record<string, string[]> = {
  k12: ['pre_primary_only', 'primary_1_5', 'upper_primary_1_8', 'upper_primary_6_8', 'secondary_1_10', 'secondary_6_10', 'secondary_9_10', 'higher_secondary_1_12', 'higher_secondary_6_12', 'higher_secondary_9_12', 'senior_secondary_11_12'],
  college: ['certificate', 'diploma', 'pg_diploma', 'undergraduate', 'postgraduate', 'integrated'],
  university: ['undergraduate', 'postgraduate', 'integrated', 'phd', 'university_with_colleges'],
  coaching: ['school_coaching', 'competitive_exam', 'professional_certification', 'skill_training'],
}
const SUBTYPE_OPTIONS_BY_TYPE: Record<string, string[]> = {
  k12: ['government', 'aided', 'private', 'private_unaided'],
  college: ['engineering', 'general_degree', 'professional', 'polytechnic', 'standalone_diploma', 'constituent_college', 'affiliated_college'],
  university: ['central', 'state', 'deemed', 'university_private'],
  coaching: ['school_subject', 'competitive_exam', 'professional_exam', 'skill_training'],
}
const DEFAULTS_BY_TYPE: Record<string, { terms: string; levels: string; admission: string }> = {
  k12: { terms: 'Wing / Class–Grade / Section / Term', levels: 'UDISE school categories, annual-grade progression', admission: 'Regular, Transfer / Migration, Re-admission' },
  college: { terms: 'Department / Program–Branch / Section / Semester', levels: 'AISHE college programmes, credit-based progression', admission: 'Regular, Lateral Entry, Transfer / Migration, Re-admission' },
  university: { terms: 'Department / Program / Section / Semester', levels: 'UG / PG / doctoral, credit-based progression', admission: 'Regular, Lateral Entry, Transfer / Migration, Re-admission' },
  coaching: { terms: 'Wing / Batch–Class / Section / Term', levels: 'Batch-based coaching, annual-grade progression', admission: 'Regular, Re-admission' },
}
const WEEK_DAYS = [
  { code: 'mon', label: 'Mon' }, { code: 'tue', label: 'Tue' }, { code: 'wed', label: 'Wed' },
  { code: 'thu', label: 'Thu' }, { code: 'fri', label: 'Fri' }, { code: 'sat', label: 'Sat' }, { code: 'sun', label: 'Sun' },
]

export default function InstitutionSetup() {
  const navigate = useNavigate()
  const { steps, byKey, loading } = useInstitutionSetup()

  const doneCount = steps.filter((s) => s.count > 0).length
  const admissionReady = ADMISSION_READY_STEPS.every((k) => byKey[k].count > 0)
  const runReady = doneCount === steps.length

  // ── Customizations (typed institution settings, grouped by concern) ──
  const { data: settingsData } = useSettings()
  const { data: onboarding } = useOnboardingSummary()
  const { data: flow, isLoading: flowLoading, refetch: refetchFlow } = useSetupFlow()
  const updateSettings = useUpdateSettings()
  const updateIdentity = useUpdateInstitutionIdentity()
  const [chosenType, setChosenType] = useState('k12')
  const [chosenSubtype, setChosenSubtype] = useState('')
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [draftReady, setDraftReady] = useState(false)
  const [services, setServices] = useState<string[]>(DEFAULT_SERVICES)
  const [newService, setNewService] = useState('')
  const [admissionTypes, setAdmissionTypes] = useState<string[]>(FALLBACK_ADMISSION_TYPES)
  const [newAdmissionType, setNewAdmissionType] = useState('')
  const [quotas, setQuotas] = useState<string[]>(['General', 'OBC', 'SC', 'ST', 'EWS'])
  const [workingDays, setWorkingDays] = useState<string[]>(['mon', 'tue', 'wed', 'thu', 'fri'])
  const [workingDaysScope, setWorkingDaysScope] = useState('')
  const [wdScopeType, wdScopeId] = workingDaysScope.includes(':')
    ? [workingDaysScope.split(':')[0], workingDaysScope.split(':').slice(1).join(':')]
    : ['', '']
  const scopedWorkingDays = useSettings(
    wdScopeType ? { scope_type: wdScopeType, scope_id: wdScopeId } : undefined,
  )
  const [institutionBands, setInstitutionBands] = useState<string[]>([])
  const [classLevels, setClassLevels] = useState<string[]>([])
  const [newClassLevel, setNewClassLevel] = useState('')
  const [classLevelProgram, setClassLevelProgram] = useState('')
  const { data: programs = [] } = usePrograms()
  const { data: campuses = [] } = useCampuses()
  const scopedClassLevelSettings = useSettings(
    classLevelProgram ? { scope_type: 'program', scope_id: classLevelProgram } : undefined,
  )
  const [blocks, setBlocks] = useState<string[]>([])
  const [newBlock, setNewBlock] = useState('')
  const [guardianOtpRequired, setGuardianOtpRequired] = useState(false)
  const [customNotice, setCustomNotice] = useState<string | null>(null)
  const [customError, setCustomError] = useState<string | null>(null)

  const identity = (onboarding ?? {}) as Record<string, any>
  const archetype = typeof settingsData?.tenant_archetype === 'string' ? settingsData.tenant_archetype : ''
  const codes = (identity.govt_codes ?? {}) as Record<string, any>
  const pending = Array.isArray(identity.pending_exceptions) ? identity.pending_exceptions as Record<string, any>[] : []
  const statutoryPairs: [string, string | null][] =
    archetype === 'k12_school'
      ? [['UDISE+', codes.udise_plus], ['Board', codes.board_name], ['Board affiliation', codes.board_affiliation_no], ['School code', codes.school_code], ['State recognition', codes.state_recognition_no]]
      : archetype === 'engineering_college' || archetype === 'university'
        ? [['AISHE', codes.aishe_code], ['Regulator', codes.regulatory_body], ['Approval ID', codes.regulatory_approval_id], ['Affiliating university', codes.affiliating_university_code]]
        : archetype === 'coaching_center'
          ? [['Registration authority', identity.registration_authority], ['Registration no.', identity.registration_no]]
          : []

  useEffect(() => {
    if (!settingsData || draftReady) return
    /* eslint-disable react-hooks/set-state-in-effect -- one-time draft hydration from server settings */
    const s = settingsData as Record<string, unknown>
    const str = (k: string, fallback: string) => (typeof s[k] === 'string' && s[k] ? (s[k] as string) : fallback)
    setDraft({
      application_number_prefix: str('application_number_prefix', 'APP'),
      admission_number_prefix: str('admission_number_prefix', 'ADM'),
      receipt_number_prefix: str('receipt_number_prefix', 'RCPT'),
      certificate_number_prefix: str('certificate_number_prefix', 'CERT'),
      numbering_scope: str('numbering_scope', 'campus'),
      fiscal_year_start_month: String(typeof s.fiscal_year_start_month === 'number' ? s.fiscal_year_start_month : 7),
      academic_year_label: str('academic_year_label', ''),
      student_email_domain: str('student_email_domain', ''),
      tenant_archetype: str('tenant_archetype', ''),
      progression_rule: str('progression_rule', String(identity.progression_rule || 'annual_grade')),
      capability_template: str('capability_template', 'departmental'),
      tenant_exit_retention_days: String(typeof s.tenant_exit_retention_days === 'number' ? s.tenant_exit_retention_days : 90),
    })
    const svc = Array.isArray(s.admission_services)
      ? (s.admission_services as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    if (svc.length) setServices(svc)
    const at = Array.isArray(s.admission_types)
      ? (s.admission_types as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    if (at.length) setAdmissionTypes(at)
    if (Array.isArray(s.admission_quotas)) {
      setQuotas((s.admission_quotas as unknown[]).filter((x): x is string => typeof x === 'string'))
    }
    const bands = Array.isArray(s.institution_bands)
      ? (s.institution_bands as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    setInstitutionBands(bands)
    setGuardianOtpRequired(s.guardian_phone_otp_required === true)
    setChosenType(String(identity.institution_type || 'k12'))
    setChosenSubtype(typeof s.institution_subtype === 'string' ? s.institution_subtype : '')
    const bl = Array.isArray(s.infrastructure_blocks)
      ? (s.infrastructure_blocks as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    setBlocks(bl)
    setDraftReady(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [settingsData, draftReady])

  // Class levels are tenant vocabulary: one list for the whole institution,
  // or a specific list for a program/branch when one is selected.
  useEffect(() => {
    const source = classLevelProgram ? scopedClassLevelSettings.data : settingsData
    const levels = Array.isArray(source?.class_levels)
      ? (source.class_levels as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from typed settings when scope changes */
    setClassLevels(levels)
  }, [classLevelProgram, scopedClassLevelSettings.data, settingsData])

  useEffect(() => {
    const source = workingDaysScope ? scopedWorkingDays.data : settingsData
    const wd = Array.isArray(source?.working_days)
      ? (source.working_days as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate working days from typed settings when scope changes */
    setWorkingDays(wd.length ? wd : ['mon', 'tue', 'wed', 'thu', 'fri'])
  }, [workingDaysScope, scopedWorkingDays.data, settingsData])

  const setField = (k: string, v: string) => setDraft((d) => ({ ...d, [k]: v }))

  const saveGroup = async (patch: Record<string, unknown>, label: string) => {
    setCustomError(null)
    setCustomNotice(null)
    try {
      await updateSettings.mutateAsync(patch)
      setCustomNotice(`${label} saved.`)
    } catch (e: unknown) {
      setCustomError(apiErrorDetail(e, `Could not save ${label.toLowerCase()}.`))
    }
  }

  const toggleService = (name: string, on: boolean) =>
    setServices((prev) => (on ? (prev.includes(name) ? prev : [...prev, name]) : prev.filter((x) => x !== name)))

  const addService = () => {
    const name = newService.trim()
    if (!name || services.includes(name)) return
    setServices([...services, name])
    setNewService('')
  }

  // "Regular" (first-time entry) is always offered — it cannot be toggled
  // off, here or by the backend validator.
  const toggleAdmissionType = (name: string, on: boolean) => {
    if (name === 'Regular') return
    setAdmissionTypes((prev) => (on ? (prev.includes(name) ? prev : [...prev, name]) : prev.filter((x) => x !== name)))
  }

  const addAdmissionType = () => {
    const name = newAdmissionType.trim()
    if (!name || admissionTypes.includes(name)) return
    setAdmissionTypes([...admissionTypes, name])
    setNewAdmissionType('')
  }

  const orderedAdmissionTypes = () => {
    const standards = STANDARD_ADMISSION_TYPES.map((t) => t.name).filter((n) => admissionTypes.includes(n))
    const customs = admissionTypes.filter((n) => !STANDARD_ADMISSION_TYPES.some((t) => t.name === n))
    return [...standards, ...customs]
  }

  const toggleDay = (code: string) =>
    setWorkingDays((prev) => (prev.includes(code) ? prev.filter((x) => x !== code) : [...prev, code]))

  const toggleBand = (code: string, on: boolean) =>
    setInstitutionBands((prev) => (on ? (prev.includes(code) ? prev : [...prev, code]) : prev.filter((b) => b !== code)))

  const addBlock = () => {
    const name = newBlock.trim()
    if (!name || blocks.includes(name)) return
    setBlocks([...blocks, name])
    setNewBlock('')
  }

  const saveIdentity = async () => {
    setCustomError(null)
    setCustomNotice(null)
    try {
      await updateIdentity.mutateAsync({
        institution_type: chosenType,
        institution_subtype: chosenSubtype || null,
        institution_bands: institutionBands,
      })
      setCustomNotice('Institution identity and defaults saved.')
    } catch (e: unknown) {
      setCustomError(apiErrorDetail(e, 'Could not save institution identity.'))
    }
  }

  const jumpTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const openStep = (step: SetupFlowStep) => {
    const [path, hash] = step.href.split('#')
    if (hash && path === '/dashboard/academic/settings') {
      jumpTo(hash)
      return
    }
    navigate(path)
  }

  return (
    <Box>
      <PageHeader
        title="Institution Settings"
        subtitle="Everything this institution is and how it runs: identity, language, numbering, admissions and fee rules. Set by your super admin at onboarding, customised here where you are allowed."
        breadcrumb="Academic / Institution Settings"
        actions={
          <Button
            variant="contained"
            disabled={!admissionReady}
            onClick={() => navigate('/dashboard/academic/admissions')}
          >
            Go to admissions
          </Button>
        }
      />

      <Box sx={{ mt: 2 }} id="setup-step-1">
        <Panel
          title={`Your setup — ${flow?.total ?? 0} steps · ${flow?.completed ?? 0} done`}
          subtitle={`The steps below are generated from your saved institution type (${TYPE_LABELS[flow?.institution_type || ''] || flow?.institution_type || 'not set'}). Each one unlocks the next only when real data has been saved. Your super admin only provisioned the tenant.`}
          actions={<Button size="small" variant="outlined" onClick={() => void refetchFlow()}>Refresh steps</Button>}
        >
          {flowLoading && <InlineLoader label="Reading your setup progress…" />}
          <Grid container spacing={1}>
            {(flow?.steps ?? []).map((s, i) => (
              <Grid key={s.key} size={{ xs: 12, sm: 6, md: 3 }}>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ p: 1, borderRadius: 2, border: '1px solid', borderColor: 'divider', height: '100%', opacity: s.locked ? 0.6 : 1 }}>
                  <Box sx={{ width: 26, height: 26, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: s.done ? 'success.light' : s.locked ? 'action.disabledBackground' : 'warning.light', color: s.done ? 'success.contrastText' : 'text.secondary', flexShrink: 0 }}>
                    <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600}>{s.label}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block" noWrap>
                      {s.done ? (s.count != null ? `${s.count} set up` : 'Done') : s.locked ? 'Complete the previous step first' : s.detail}
                    </Typography>
                  </Box>
                  <Button size="small" variant="text" disabled={s.locked} title={s.detail} onClick={() => openStep(s)}>
                    {s.done ? 'Review' : s.locked ? 'Locked' : 'Set up'}
                  </Button>
                </Stack>
              </Grid>
            ))}
          </Grid>
          <Divider sx={{ my: 2 }} />
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
            Step 1 — which institution are you?
          </Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Institution type</InputLabel>
                <Select label="Institution type" value={chosenType} onChange={(e) => {
                  setChosenType(e.target.value)
                  setChosenSubtype('')
                  setInstitutionBands([])
                }}>
                  <MenuItem value="k12">School</MenuItem>
                  <MenuItem value="college">College</MenuItem>
                  <MenuItem value="university">University</MenuItem>
                  <MenuItem value="coaching">Coaching / training</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <FormControl fullWidth size="small">
                <InputLabel>What kind of {TYPE_LABELS[chosenType]?.toLowerCase() || 'institution'}?</InputLabel>
                <Select label={`What kind of ${TYPE_LABELS[chosenType]?.toLowerCase() || 'institution'}?`} value={chosenSubtype} onChange={(e) => setChosenSubtype(e.target.value)}>
                  {(SUBTYPE_OPTIONS_BY_TYPE[chosenType] || []).map((code) => (
                    <MenuItem key={code} value={code}>{SUBTYPE_LABELS[code] || code}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }} sx={{ display: 'flex', alignItems: 'center' }}>
              <Button size="small" variant="contained" disabled={updateIdentity.isPending || !chosenSubtype} onClick={() => void saveIdentity()}>
                Save my institution type
              </Button>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Alert severity="info" variant="outlined">
                Defaults adopted for a {TYPE_LABELS[chosenType]?.toLowerCase() || 'institution'}:{' '}
                <strong>{DEFAULTS_BY_TYPE[chosenType]?.terms}</strong> · {DEFAULTS_BY_TYPE[chosenType]?.levels} · admission types: {DEFAULTS_BY_TYPE[chosenType]?.admission}
              </Alert>
              <Typography variant="caption" color="text.secondary">
                Changing type here keeps type and preset in agreement automatically. Legal facts locked at onboarding stay read-only and need a new platform snapshot to change.
              </Typography>
            </Grid>
          </Grid>
        </Panel>
      </Box>

      <Box sx={{ mt: 2 }} id="identity-levels">
        <Panel
          title="Identity & levels you serve"
          subtitle="Your super admin provisioned the institution and locked the legal facts at onboarding. Everything here is yours to set for your own institution."
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                <Chip size="small" color="primary" variant="outlined" label={TYPE_LABELS[String(identity.institution_type ?? '')] || String(identity.institution_type ?? 'Not set')} />
                <Chip size="small" variant="outlined" label={ARCHETYPE_LABELS[archetype] || (archetype || 'No archetype — identity incomplete')} />
              </Stack>
              <Typography variant="body2" fontWeight={700}>{String(identity.display_name || identity.name || '—')}</Typography>
              <Typography variant="body2" color="text.secondary">
                Legal name: {String(identity.legal_name || '—')}
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                  <InputLabel>Progression rule</InputLabel>
                  <Select label="Progression rule" value={draft.progression_rule || 'annual_grade'} onChange={(e) => setField('progression_rule', e.target.value)}>
                    <MenuItem value="annual_grade">Annual grade (classes)</MenuItem>
                    <MenuItem value="credit_based">Credit / semester based</MenuItem>
                  </Select>
                </FormControl>
                <Button size="small" variant="outlined" disabled={updateSettings.isPending} onClick={() => void saveGroup({ progression_rule: draft.progression_rule }, 'Progression rule')}>Save</Button>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                Legal facts, statutory codes and contracts were locked at onboarding and are shown read-only below.
              </Typography>
              {statutoryPairs.length > 0 && (
                <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {statutoryPairs.filter(([, value]) => Boolean(value)).map(([label, value]) => (
                    <Chip key={label} size="small" variant="outlined" label={`${label}: ${value}`} />
                  ))}
                </Box>
              )}
              {pending.length > 0 && (
                <Alert severity="warning" variant="outlined" sx={{ mt: 1.5, py: 0 }}>
                  {pending.length} statutory code(s) still pending: {pending.map((p) => `${p.field} (expected by ${p.expected_by})`).join(', ')}
                </Alert>
              )}
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
                {chosenType === 'k12' ? 'School categories you serve' : chosenType === 'coaching' ? 'Programmes you run' : 'Programme levels you run'}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                {chosenType === 'k12'
                  ? 'UDISE+ categories define exact class ranges. A pre-primary-only school, a 6–10 school, an 11–12 school and a composite K–12 school are different institutions. Pick all that apply.'
                  : chosenType === 'coaching'
                    ? 'Pick the exam/course families this centre actually runs. Your batches, test series and fee plans are built from these.'
                    : 'AISHE levels define what this institution may offer. Pick the levels you actually run — Diploma, UG, PG, Integrated or doctoral — and the College/University structure follows.'}
              </Typography>
              <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                {(BAND_OPTIONS_BY_TYPE[String(identity.institution_type ?? '')] || []).map((code) => (
                  <FormControlLabel
                    key={code}
                    control={<Checkbox size="small" checked={institutionBands.includes(code)} onChange={(e) => toggleBand(code, e.target.checked)} />}
                    label={<Typography variant="body2">{BAND_LABELS[code] || code}</Typography>}
                  />
                ))}
              </FormGroup>
              <Button
                sx={{ mt: 1 }}
                size="small"
                variant="contained"
                disabled={updateSettings.isPending || institutionBands.length === 0}
                onClick={() => void saveGroup({ institution_bands: institutionBands }, 'Institution levels')}
              >
                Save levels
              </Button>
            </Grid>
          </Grid>

          <Box sx={{ mt: 2 }} id="class-levels">
            <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
              Class levels / years of study
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Name the levels your institution actually teaches — a school might use Class 9, Class 10,
              Inter I and Inter II; a college might use 1st Year through 4th Year. Sections and the
              timetable use these labels. This is your vocabulary, not an intake batch.
            </Typography>
            <FormControl size="small" sx={{ minWidth: 260, mb: 1 }}>
              <InputLabel>Apply to</InputLabel>
              <Select
                label="Apply to"
                value={classLevelProgram}
                onChange={(e) => { setClassLevelProgram(e.target.value); setNewClassLevel('') }}
              >
                <MenuItem value="">Whole institution (default)</MenuItem>
                {programs.map((p) => (
                  <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
              {classLevels.length === 0 && (
                <Typography variant="caption" color="text.secondary">
                  No saved list yet — the archetype default is shown until you save your own.
                </Typography>
              )}
              {classLevels.map((level, index) => (
                <Chip
                  key={level}
                  size="small"
                  color="primary"
                  variant="outlined"
                  label={`${index + 1}. ${level}`}
                  onDelete={() => setClassLevels(classLevels.filter((l) => l !== level))}
                />
              ))}
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField
                size="small"
                label="Add a class level"
                value={newClassLevel}
                onChange={(e) => setNewClassLevel(e.target.value)}
                helperText="Keep them in teaching order, e.g. Class 10, Inter I, Inter II."
              />
              <Button
                size="small"
                variant="outlined"
                disabled={!newClassLevel.trim() || classLevels.includes(newClassLevel.trim())}
                onClick={() => {
                  const label = newClassLevel.trim()
                  if (label) setClassLevels([...classLevels, label])
                  setNewClassLevel('')
                }}
              >
                Add
              </Button>
              <Button
                size="small"
                variant="contained"
                disabled={updateSettings.isPending || classLevels.length === 0}
                onClick={() => void saveGroup(
                  classLevelProgram
                    ? { values: { class_levels: classLevels }, scope_type: 'program', scope_id: classLevelProgram }
                    : { class_levels: classLevels },
                  'Class levels',
                )}
              >
                Save levels
              </Button>
            </Stack>
          </Box>
        </Panel>
      </Box>

      <Box sx={{ mt: 2 }} id="infra-blocks">
        <Panel
          title="Blocks & departments"
          subtitle="Your own infrastructure and the departments that own courses. Counts below come from what you have actually set up; name your blocks here and save them for your institution."
        >
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {blocks.map((name) => (
                <Chip key={name} size="small" color="primary" variant="outlined" label={name} onDelete={() => setBlocks(blocks.filter((b) => b !== name))} />
              ))}
            </Stack>
            <Stack direction="row" spacing={1} alignItems="flex-start">
              <TextField
                size="small"
                label="Block / building / hostel name"
                value={newBlock}
                onChange={(e) => setNewBlock(e.target.value)}
                placeholder="e.g. Main Block, Girls' Hostel"
                helperText="Local to your institution — no super-admin action needed"
                sx={{ maxWidth: 320 }}
              />
              <Button variant="outlined" startIcon={<Plus size={15} />} disabled={!newBlock.trim()} onClick={addBlock}>Add</Button>
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Button size="small" variant="contained" disabled={updateSettings.isPending} onClick={() => void saveGroup({ infrastructure_blocks: blocks }, 'Infrastructure blocks')}>
                Save blocks
              </Button>
              <Button size="small" variant="outlined" onClick={() => navigate(byKey.campus.href)}>Campuses: {byKey.campus.count}</Button>
              <Button size="small" variant="outlined" onClick={() => navigate(byKey.department.href)}>{byKey.department.label}s: {byKey.department.count}</Button>
              <Button size="small" variant="outlined" onClick={() => navigate(byKey.course.href)}>Courses: {byKey.course.count}</Button>
              <Button size="small" variant="outlined" onClick={() => navigate(byKey.section.href)}>Sections: {byKey.section.count}</Button>
            </Stack>
          </Stack>
        </Panel>
      </Box>

      {loading ? (
        <InlineLoader label="Checking your institution setup…" />
      ) : (
        <>
          <Panel
            title={`Progress — ${doneCount} of ${steps.length} complete`}
            subtitle="Steps are ordered: each one needs the one before it (a course needs a department, a section needs a course)."
          >
            <LinearProgress
              variant="determinate"
              value={(doneCount / steps.length) * 100}
              sx={{ mb: 2 }}
            />
            <Stack spacing={1.5}>
              {steps.map((step, i) => (
                <Stack key={step.key} direction="row" alignItems="center" spacing={1.5}>
                  <Box
                    sx={{
                      width: 28, height: 28, flexShrink: 0, borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      ...(step.count > 0
                        ? { bgcolor: 'success.light', color: 'success.contrastText' }
                        : { bgcolor: 'warning.light', color: 'warning.contrastText' }),
                    }}
                  >
                    {step.count > 0 ? <CheckCircle2 size={16} /> : <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>}
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {step.label}
                      {ADMISSION_READY_STEPS.includes(step.key) ? '' : ' (needed to run day-to-day)'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">{step.detail}</Typography>
                  </Box>
                  {step.count > 0 ? (
                    <Chip size="small" color="success" variant="outlined" label={`${step.count} set up`} />
                  ) : (
                    <Button size="small" variant="outlined" color="warning" onClick={() => navigate(step.href)}>Set up</Button>
                  )}
                </Stack>
              ))}
            </Stack>
          </Panel>

          {admissionReady && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Ready to take admissions — campus, course, section and fee structure are all configured.
              {' '}
              <Button size="small" onClick={() => navigate('/dashboard/academic/admissions/new')}>New admission</Button>
            </Alert>
          )}
          {runReady && !flow?.warnings?.length && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Fully set up — subjects, batches, terms and faculty are in place, so the institution can run end-to-end (admissions → fees → timetable → attendance → exams).
            </Alert>
          )}
          {Boolean(flow?.warnings?.length) && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
                Setup incomplete — {flow!.warnings!.length} financial setup item(s) still need attention:
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {(flow?.financial_checks ?? []).filter((c: any) => !c.done).map((c: any) => (
                  <Button key={c.label} size="small" variant="outlined" color="warning" onClick={() => navigate(c.href)}>
                    {c.label} ({c.count}/{c.minimum})
                  </Button>
                ))}
              </Stack>
            </Alert>
          )}
          {!admissionReady && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Admissions stay locked until campus, course, section and fee structure exist. Work down the list in order.
            </Alert>
          )}

          {customError && <Alert severity="error" sx={{ mt: 2 }}>{customError}</Alert>}
          {customNotice && <Alert severity="success" sx={{ mt: 2 }}>{customNotice}</Alert>}

          <Box sx={{ mt: 2 }}>
            <Panel
              title="Numbering & prefixes"
              subtitle="Default prefixes when a series is first created. Per-series formats and starting numbers are administered in Numbering series below."
            >
              <Grid container spacing={2}>
                {([
                  ['application_number_prefix', 'Application prefix'],
                  ['admission_number_prefix', 'Admission prefix'],
                  ['receipt_number_prefix', 'Receipt prefix'],
                  ['certificate_number_prefix', 'Certificate prefix'],
                ] as const).map(([k, label]) => (
                  <Grid key={k} size={{ xs: 12, sm: 6, md: 3 }}>
                    <TextField fullWidth size="small" label={label} value={draft[k] ?? ''} onChange={(e) => setField(k, e.target.value)} />
                  </Grid>
                ))}
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Numbering scope</InputLabel>
                    <Select label="Numbering scope" value={draft.numbering_scope ?? 'campus'} onChange={(e) => setField('numbering_scope', e.target.value)}>
                      <MenuItem value="institution">Whole institution</MenuItem>
                      <MenuItem value="campus">Per campus</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField select fullWidth size="small" label="Fiscal year starts" value={draft.fiscal_year_start_month ?? '7'} onChange={(e) => setField('fiscal_year_start_month', e.target.value)}>
                    {MONTHS.map((m, i) => <MenuItem key={m} value={String(i + 1)}>{m}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField fullWidth size="small" label="Academic year label (optional)" value={draft.academic_year_label ?? ''} onChange={(e) => setField('academic_year_label', e.target.value)} placeholder="e.g. 2026-27" />
                </Grid>
              </Grid>
              <Button
                sx={{ mt: 2 }}
                variant="contained"
                disabled={updateSettings.isPending}
                onClick={() => void saveGroup({
                  application_number_prefix: draft.application_number_prefix,
                  admission_number_prefix: draft.admission_number_prefix,
                  receipt_number_prefix: draft.receipt_number_prefix,
                  certificate_number_prefix: draft.certificate_number_prefix,
                  numbering_scope: draft.numbering_scope,
                  fiscal_year_start_month: Number(draft.fiscal_year_start_month || 7),
                  academic_year_label: (draft.academic_year_label || '').trim() || undefined,
                }, 'Numbering settings')}
              >
                Save numbering settings
              </Button>
            </Panel>
          </Box>

          <Box sx={{ mt: 2 }}>
            <Panel
              title="Admission guardian WhatsApp OTP"
              subtitle="When on, the Approve action stays disabled until the guardian phone recorded on the admission is verified with a WhatsApp OTP code. The code is sent through the OpenWA gateway session the office has paired; approval is enforced by the server, not just this screen."
            >
              <Stack direction="row" spacing={1.5} alignItems="flex-start">
                <Switch
                  checked={guardianOtpRequired}
                  onChange={(_, on) => setGuardianOtpRequired(on)}
                  size="small"
                />
                <Box>
                  <Typography variant="body2" fontWeight={600}>
                    Require guardian phone OTP verification before approval
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Off by default for institutions that do not use WhatsApp. Turn on only after the gateway session is paired and showing “ready”.
                  </Typography>
                </Box>
              </Stack>
              <Button
                sx={{ mt: 2 }}
                variant="contained"
                disabled={updateSettings.isPending}
                onClick={() => void saveGroup({ guardian_phone_otp_required: guardianOtpRequired }, 'Guardian OTP requirement')}
              >
                Save OTP requirement
              </Button>
            </Panel>
          </Box>

          <Box sx={{ mt: 2 }} id="setup-step-admissions">
            <Panel
              title="Admission types"
              subtitle="How students enter your institution. Only enabled types appear in the admission form — the list is seeded for your institution type (schools and colleges differ), and 'Regular' is always offered. Admission staff cannot pick or type a type you have not enabled here."
            >
              <Stack spacing={1.5}>
                {STANDARD_ADMISSION_TYPES.map((t) => (
                  <Stack key={t.name} direction="row" alignItems="center" spacing={1.5}>
                    <Switch
                      checked={admissionTypes.includes(t.name)}
                      disabled={t.name === 'Regular'}
                      onChange={(_, on) => toggleAdmissionType(t.name, on)}
                      size="small"
                    />
                    <Box>
                      <Typography variant="body2" fontWeight={600}>{t.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{t.desc}</Typography>
                    </Box>
                  </Stack>
                ))}
                {admissionTypes.filter((n) => !STANDARD_ADMISSION_TYPES.some((t) => t.name === n)).map((name) => (
                  <Box key={name}>
                    <Chip label={name} onDelete={() => toggleAdmissionType(name, false)} size="small" />
                  </Box>
                ))}
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <TextField
                    size="small"
                    label="Custom admission type"
                    value={newAdmissionType}
                    onChange={(e) => setNewAdmissionType(e.target.value)}
                    placeholder="e.g. Mid-session Admission"
                    helperText="Max 30 characters — appears in the admission form as-is"
                    sx={{ maxWidth: 320 }}
                  />
                  <Button variant="outlined" startIcon={<Plus size={15} />} disabled={!newAdmissionType.trim() || newAdmissionType.trim().length > 30} onClick={addAdmissionType}>
                    Add
                  </Button>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Removing a type does not change admissions already recorded with it.
                </Typography>
                <Box>
                  <Button
                    variant="contained"
                    disabled={updateSettings.isPending || admissionTypes.length === 0 || !admissionTypes.includes('Regular')}
                    onClick={() => void saveGroup({ admission_types: orderedAdmissionTypes() }, 'Admission types')}
                  >
                    Save admission types
                  </Button>
                </Box>
              </Stack>
            </Panel>
          </Box>

          <Box sx={{ mt: 2 }}>
            <Panel
              title="Admission quotas / categories"
              subtitle="Reservation or category basis, separate from admission type and service. Clear the whole list to hide this field in admissions; save an empty list to disable it."
            >
              <Stack spacing={1.5}>
                <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                  {STANDARD_QUOTAS.map((name) => (
                    <FormControlLabel
                      key={name}
                      control={
                        <Checkbox
                          size="small"
                          checked={quotas.includes(name)}
                          onChange={(e) => setQuotas((prev) => e.target.checked
                            ? (prev.includes(name) ? prev : [...prev, name])
                            : prev.filter((q) => q !== name))}
                        />
                      }
                      label={<Typography variant="body2">{name}</Typography>}
                    />
                  ))}
                </FormGroup>
                <Typography variant="caption" color="text.secondary">
                  {quotas.length === 0
                    ? 'Quota tracking is off — no quota field will appear in admissions.'
                    : `${quotas.length} quota option(s) will be offered in the admission form.`}
                </Typography>
                <Box>
                  <Button variant="contained" disabled={updateSettings.isPending} onClick={() => void saveGroup({ admission_quotas: quotas }, 'Admission quotas')}>
                    Save quotas
                  </Button>
                </Box>
              </Stack>
            </Panel>
          </Box>

          <Box sx={{ mt: 2 }}>
            <Panel
              title="Admission services"
              subtitle="Categories offered in admissions. Only enabled services appear in the admission forms — disable what your institution does not offer, add your own."
            >
              <Stack spacing={1.5}>
                {DEFAULT_SERVICES.map((name) => (
                  <Stack key={name} direction="row" alignItems="center" spacing={1.5}>
                    <Switch checked={services.includes(name)} onChange={(_, on) => toggleService(name, on)} size="small" />
                    <Typography variant="body2" fontWeight={600}>{name}</Typography>
                  </Stack>
                ))}
                {services.filter((s) => !DEFAULT_SERVICES.includes(s)).map((name) => (
                  <Box key={name}>
                    <Chip label={name} onDelete={() => toggleService(name, false)} size="small" />
                  </Box>
                ))}
                <Stack direction="row" spacing={1} alignItems="flex-start">
                  <TextField
                    size="small"
                    label="Custom service"
                    value={newService}
                    onChange={(e) => setNewService(e.target.value)}
                    placeholder="e.g. Semi-Residential"
                    helperText="Max 20 characters"
                    sx={{ maxWidth: 320 }}
                  />
                  <Button variant="outlined" startIcon={<Plus size={15} />} disabled={!newService.trim() || newService.trim().length > 20} onClick={addService}>
                    Add
                  </Button>
                </Stack>
                <Box>
                  <Button
                    variant="contained"
                    disabled={updateSettings.isPending || services.length === 0}
                    onClick={() => void saveGroup({ admission_services: services }, 'Admission services')}
                  >
                    Save services
                  </Button>
                </Box>
              </Stack>
            </Panel>
          </Box>

          <Box sx={{ mt: 2 }}>
            <Panel
              title="Identity & terminology"
              subtitle="How this institution is labelled and organised."
            >
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth size="small" label="Student email domain"
                    value={draft.student_email_domain ?? ''}
                    onChange={(e) => setField('student_email_domain', e.target.value)}
                    placeholder="school.edu"
                    helperText="Empty derives it from the institution domain"
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Institution type (archetype)</InputLabel>
                    <Select label="Institution type (archetype)" value={draft.tenant_archetype ?? ''} onChange={(e) => setField('tenant_archetype', e.target.value)}>
                      <MenuItem value="">Not chosen</MenuItem>
                      <MenuItem value="k12_school">School (K-12)</MenuItem>
                      <MenuItem value="engineering_college">Engineering College</MenuItem>
                      <MenuItem value="university">University</MenuItem>
                      <MenuItem value="coaching_center">Coaching Centre</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Capability template</InputLabel>
                    <Select label="Capability template" value={draft.capability_template ?? 'departmental'} onChange={(e) => setField('capability_template', e.target.value)}>
                      <MenuItem value="solo_operator">Solo operator</MenuItem>
                      <MenuItem value="departmental">Departmental</MenuItem>
                      <MenuItem value="committee">Committee (office split)</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                  <TextField
                    fullWidth size="small" type="number" label="Exit retention (days)"
                    value={draft.tenant_exit_retention_days ?? '90'}
                    onChange={(e) => setField('tenant_exit_retention_days', e.target.value)}
                    helperText="Data retained after archive"
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      WORKING DAYS — APPLY TO
                    </Typography>
                    <FormControl size="small" sx={{ minWidth: 220 }}>
                      <Select
                        value={workingDaysScope}
                        onChange={(e) => setWorkingDaysScope(e.target.value)}
                      >
                        <MenuItem value="">Whole institution</MenuItem>
                        {campuses.map((c) => <MenuItem key={c.id} value={`campus:${c.id}`}>{c.name}</MenuItem>)}
                        {programs.map((p) => <MenuItem key={p.id} value={`program:${p.id}`}>{p.name}</MenuItem>)}
                      </Select>
                    </FormControl>
                    <Button
                      size="small"
                      variant="outlined"
                      disabled={updateSettings.isPending}
                      onClick={() => void saveGroup(
                        wdScopeType
                          ? { values: { working_days: workingDays }, scope_type: wdScopeType, scope_id: wdScopeId }
                          : { working_days: workingDays },
                        'Working days',
                      )}
                    >
                      Save working days
                    </Button>
                  </Stack>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {WEEK_DAYS.map((d) => (
                      <Chip
                        key={d.code}
                        label={d.label}
                        size="small"
                        color={workingDays.includes(d.code) ? 'success' : 'default'}
                        variant={workingDays.includes(d.code) ? 'filled' : 'outlined'}
                        onClick={() => toggleDay(d.code)}
                      />
                    ))}
                  </Stack>
                </Grid>
              </Grid>
              <Button
                sx={{ mt: 2 }}
                variant="contained"
                disabled={updateSettings.isPending}
                onClick={() => void saveGroup({
                  student_email_domain: (draft.student_email_domain || '').trim() || undefined,
                  tenant_archetype: draft.tenant_archetype || undefined,
                  capability_template: draft.capability_template,
                  tenant_exit_retention_days: Number(draft.tenant_exit_retention_days || 90),
                }, 'Identity settings')}
              >
                Save identity settings
              </Button>
            </Panel>
          </Box>

          <Box sx={{ mt: 2 }}>
            <NumberingAdmin fiscalStartMonth={Number(draft.fiscal_year_start_month || 7)} />
          </Box>
        </>
      )}
    </Box>
  )
}
