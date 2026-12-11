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
  Alert, Box, Button, Chip, FormControl, Grid, InputLabel, LinearProgress, MenuItem,
  Select, Stack, Switch, TextField, Typography,
} from '@mui/material'
import { CheckCircle2, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import { useSettings, useUpdateSettings } from '@hooks/useApi'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { ADMISSION_READY_STEPS, useInstitutionSetup } from '../api/useInstitutionSetup'
import NumberingAdmin from '../components/NumberingAdmin'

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
  const updateSettings = useUpdateSettings()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [draftReady, setDraftReady] = useState(false)
  const [services, setServices] = useState<string[]>(DEFAULT_SERVICES)
  const [newService, setNewService] = useState('')
  const [admissionTypes, setAdmissionTypes] = useState<string[]>(FALLBACK_ADMISSION_TYPES)
  const [newAdmissionType, setNewAdmissionType] = useState('')
  const [workingDays, setWorkingDays] = useState<string[]>(['mon', 'tue', 'wed', 'thu', 'fri'])
  const [customNotice, setCustomNotice] = useState<string | null>(null)
  const [customError, setCustomError] = useState<string | null>(null)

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
    const wd = Array.isArray(s.working_days)
      ? (s.working_days as unknown[]).filter((x): x is string => typeof x === 'string')
      : []
    if (wd.length) setWorkingDays(wd)
    setDraftReady(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [settingsData, draftReady])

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

  return (
    <Box>
      <PageHeader
        title="Institution setup"
        subtitle="Complete these steps in order — admissions, fees, classes and teaching all build on them. Each step opens the exact screen; come back here and this list updates."
        breadcrumb="Academic / Institution setup"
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
          {runReady && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Fully set up — subjects, batches, terms and faculty are in place, so the institution can run end-to-end (admissions → fees → timetable → attendance → exams).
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
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                    WORKING DAYS
                  </Typography>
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
                  working_days: workingDays,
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
