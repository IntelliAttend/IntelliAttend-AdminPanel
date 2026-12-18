/**
 * Employee profile — tabbed sections backed by real employee data.
 * Design system: identity header card + Reveal + Panel from @features/platform/ui.
 * Sections without implemented backing data are shown as honest empty states.
 */
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  alpha,
  Avatar,
  Autocomplete,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  LinearProgress,
  MenuItem,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Clock, Download, FileText, Link2, UserCheck, UserX } from 'lucide-react'
import { useDepartments } from '@hooks/useApi'
import { useCampuses } from '@features/structure/api/useStructure'
import { Permission } from '@shared/lib/rbac'
import { useCan } from '@shared/hooks/useCan'
import { Can } from '@shared/components/Can'
import { Reveal } from '@shared/components/Reveal'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { ErrorState, LoadingRows, Panel } from '@features/platform/ui'
import {
  useApproveEmployeeOnboarding,
  useDeactivateEmployee,
  useEmployee,
  useEmployeeAttendance,
  useEmployeeHistory,
  useEmployeeSalary,
  useLinkableUsers,
  useLinkEmployeeUser,
  useMasterOptions,
  useReactivateEmployee,
  useUnlinkEmployeeUser,
  useRejectEmployeeOnboarding,
  useSetEmployeeSalary,
  useUpdateEmployee,
  SALARY_CURRENCIES,
  type Employee,
  type LinkableUser,
} from '../api'
import { BLOOD_GROUPS, EMPLOYEE_CATEGORIES, EMPLOYMENT_TYPES, MARITAL_STATUSES } from '../constants'
import OnboardingLinkDialog from '../components/OnboardingLinkDialog'
import { ONBOARDING_LINK_STATUSES } from '../constants'
import { ONBOARDING_TABS, WORKFLOW_STEPS, approvalReadiness, enrollmentIncomplete, progressOf, progressTierColor, progressTierLabel, workflowStageIndex } from '../workflow'
import EmployeeStateChip from '../components/EmployeeStateChip'

const TABS = ['Overview', 'Personal', 'Employment', 'Organization', 'Qualifications', 'Skills', 'Emergency', 'Documents', 'Salary', 'Attendance', 'History'] as const

/** Initials avatar text — same helper style as Admissions/Manage rows. */
const getInitials = (name?: string | null): string =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.25, sm: 2 }} sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1, alignItems: { sm: 'baseline' } }}>
      <Typography variant="body2" color="text.secondary" sx={{ minWidth: { sm: 210 }, flexShrink: 0 }}>{label}</Typography>
      <Typography variant="body2" fontWeight={600} sx={{ wordBreak: 'break-word', fontVariantNumeric: 'tabular-nums' }}>{value || '—'}</Typography>
    </Stack>
  )
}

const EDIT_FIELD_LABELS: Record<string, string> = {
  first_name: 'First name',
  middle_name: 'Middle name',
  last_name: 'Last name',
  personal_email: 'Personal email',
  designation: 'Designation',
  city: 'City',
  state_name: 'State',
  postal_code: 'Postal code',
  notes: 'Notes',
}

function capitalize(v: string | null | undefined): string {
  if (!v) return ''
  return v.charAt(0).toUpperCase() + v.slice(1)
}

function formatAnswerValue(v: unknown): string {
  if (v === true) return 'Yes'
  if (v === false) return 'No'
  return String(v)
}

function formatOrgChange(before: Record<string, unknown> | null | undefined, after: Record<string, unknown> | null | undefined): string[] {
  if (!before || !after) return []
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
  return keys
    .filter((k) => String(before[k] ?? '') !== String(after[k] ?? ''))
    .map((k) => `${k.replace(/_/g, ' ')}: ${String(before[k] ?? '—')} → ${String(after[k] ?? '—')}`)
}

function EditDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const update = useUpdateEmployee()
  const departments: any[] = ((useDepartments() as any)?.data as any[]) || []
  const campuses: any[] = ((useCampuses() as any)?.data as any[]) || []
  const { data: categoryMasters = [] } = useMasterOptions('category')
  const { data: typeMasters = [] } = useMasterOptions('employment_type')
  const categoryValues = categoryMasters.length > 0
    ? categoryMasters.map((o) => ({ value: o.value, label: o.value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
    : EMPLOYEE_CATEGORIES.map((c) => ({ value: c.toLowerCase().replace(/ /g, '_'), label: c }))
  const typeValues = typeMasters.length > 0
    ? typeMasters.map((o) => ({ value: o.value, label: o.value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
    : EMPLOYMENT_TYPES.map((t) => ({ value: t.toLowerCase(), label: t }))
  const initialForm = {
    first_name: employee.first_name || '',
    middle_name: employee.middle_name || '',
    last_name: employee.last_name || '',
    personal_email: employee.personal_email || '',
    designation: employee.designation || '',
    department_id: employee.department_id || '',
    branch: employee.branch || '',
    employee_category: employee.employee_category || 'faculty',
    employment_type: employee.employment_type || 'permanent',
    blood_group: employee.blood_group || '',
    marital_status: employee.marital_status || '',
    city: employee.city || '',
    state_name: employee.state_name || '',
    postal_code: employee.postal_code || '',
    notes: employee.notes || '',
  }
  const [form, setForm] = useState<Record<string, string>>(initialForm)
  const [error, setError] = useState<string | null>(null)
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm)
  const handleClose = () => {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    onClose()
  }

  const save = async () => {
    setError(null)
    try {
      const payload: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(form)) payload[k] = v.trim() ? v.trim() : null
      await update.mutateAsync({ id: employee.id, payload })
      onClose()
    } catch (e: unknown) {
      setError(apiErrorDetail(e, 'Could not update employee'))
    }
  }

  return (
    <Dialog open onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Edit Employee — {employee.display_name}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          {(['first_name', 'middle_name', 'last_name', 'personal_email', 'designation', 'city', 'state_name', 'postal_code', 'notes'] as const).map((k) => (
            <Grid key={k} size={{ xs: 12, sm: 6 }}>
              <TextField label={EDIT_FIELD_LABELS[k] || k.replace(/_/g, ' ')} fullWidth value={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
            </Grid>
          ))}
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Branch" fullWidth value={form.branch} onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value }))}>
              <MenuItem value="">No branch</MenuItem>
              {campuses.map((c: any) => <MenuItem key={c.id} value={c.name || c.code}>{c.name || c.code}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Department" fullWidth value={form.department_id} onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}>
              <MenuItem value="">No department</MenuItem>
              {departments.map((d: any) => <MenuItem key={d.id} value={d.id}>{d.name || d.code}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Category" fullWidth value={form.employee_category} onChange={(e) => setForm((f) => ({ ...f, employee_category: e.target.value }))}>
              {categoryValues.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Employment type" fullWidth value={form.employment_type} onChange={(e) => setForm((f) => ({ ...f, employment_type: e.target.value }))}>
              {typeValues.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Blood group" fullWidth value={form.blood_group} onChange={(e) => setForm((f) => ({ ...f, blood_group: e.target.value }))}>
              <MenuItem value="">Select</MenuItem>
              {BLOOD_GROUPS.map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Marital status" fullWidth value={form.marital_status} onChange={(e) => setForm((f) => ({ ...f, marital_status: e.target.value }))}>
              <MenuItem value="">Select</MenuItem>
              {MARITAL_STATUSES.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
          </Grid>
        </Grid>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
          Employment status, onboarding status and official email are managed by controlled workflows and cannot be edited here. Organizational changes are recorded in History.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button variant="contained" disabled={update.isPending} onClick={() => void save()}>{update.isPending ? 'Saving…' : 'Save changes'}</Button>
      </DialogActions>
    </Dialog>
  )
}

const EARNING_COMPONENTS: Array<{ key: string; label: string; hint?: string }> = [
  { key: 'basic', label: 'Basic Pay', hint: 'Anchor for PF & gratuity — required, greater than 0' },
  { key: 'da', label: 'DA (Dearness Allowance)' },
  { key: 'hra', label: 'HRA (House Rent Allowance)' },
  { key: 'conveyance', label: 'Conveyance Allowance' },
  { key: 'special_allowance', label: 'Special Allowance' },
  { key: 'bonus', label: 'Bonus / Incentive (monthly provision)' },
  { key: 'overtime', label: 'Overtime' },
  { key: 'other_earnings', label: 'Other Earnings' },
]

const FIXED_DEDUCTIONS: Array<{ key: string; label: string }> = [
  { key: 'professional_tax', label: 'Professional Tax' },
  { key: 'tds_fixed', label: 'TDS (fixed amount, if any)' },
  { key: 'other_deductions', label: 'Other Deductions' },
]

const COMPONENT_LABELS: Record<string, string> = Object.fromEntries(
  [...EARNING_COMPONENTS, ...FIXED_DEDUCTIONS, { key: 'special', label: 'Special Allowance' }].map((c) => [c.key, c.label]),
)

function componentLabel(key: string): string {
  return COMPONENT_LABELS[key] || key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' ')
}

function orderedComponentEntries(components: Record<string, number>): Array<[string, number]> {
  const rank = (k: string) => {
    const i = EARNING_COMPONENTS.findIndex((c) => c.key === k)
    return i === -1 ? 99 : i
  }
  return Object.entries(components).sort(([a], [b]) => rank(a) - rank(b))
}

/** Section key → profile tab that contains it (Institution Settings-style tile jumps). */
const SECTION_TAB_TARGET: Record<string, string> = {
  identity: 'Overview',
  personal: 'Personal',
  address: 'Personal',
  qualifications: 'Qualifications',
  emergency: 'Emergency',
  skills: 'Skills',
  documents: 'Documents',
  photo: 'Personal',
}

function WorkflowProgressPanel({ employee, onOpenTab }: { employee: Employee; onOpenTab?: (tab: string) => void }) {
  const { pct, tabs } = progressOf(employee)
  const doneCount = ONBOARDING_TABS.filter((t) => tabs[t.key]).length
  const stage = workflowStageIndex(employee)
  const rejected = employee.onboarding_status === 'rejected'
  const readiness = approvalReadiness(employee)
  return (
    <Panel
      title={`Onboarding progress — ${doneCount} of ${ONBOARDING_TABS.length} sections · ${pct}%`}
      subtitle="Profile completeness and lifecycle stage"
      actions={(
        <Chip
          size="small"
          label={progressTierLabel(pct)}
          sx={{ height: 24, fontSize: 11, fontWeight: 700, bgcolor: alpha(progressTierColor(pct), 0.12), color: progressTierColor(pct), border: 'none' }}
        />
      )}
    >
      <Stack spacing={2}>
        <LinearProgress
          variant="determinate"
          value={pct}
          sx={{
            height: 10, borderRadius: 5,
            bgcolor: (theme) => (theme.palette.mode === 'dark' ? alpha('#fff', 0.06) : alpha('#000', 0.06)),
            '& .MuiLinearProgress-bar': { borderRadius: 5, bgcolor: progressTierColor(pct) },
          }}
        />
        <Grid container spacing={1}>
          {ONBOARDING_TABS.map((t, i) => {
            const done = Boolean(tabs[t.key])
            const targetTab = SECTION_TAB_TARGET[t.key]
            return (
              <Grid key={t.key} size={{ xs: 12, sm: 6, md: 3 }}>
                <Stack
                  spacing={0.75}
                  sx={{
                    p: 1, borderRadius: 2, border: '1px solid', height: '100%',
                    borderColor: done ? alpha('#10b981', 0.35) : 'divider',
                    bgcolor: done ? alpha('#10b981', 0.05) : 'transparent',
                  }}
                >
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Box sx={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: done ? 'success.light' : 'warning.light', color: done ? 'success.contrastText' : 'text.secondary' }}>
                      {done ? (
                        <CheckCircle2 size={14} />
                      ) : (
                        <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>
                      )}
                    </Box>
                    <Typography variant="body2" fontWeight={600} noWrap title={t.label} sx={{ flexGrow: 1, minWidth: 0, lineHeight: 1.25, fontSize: '0.82rem' }}>{t.label}</Typography>
                  </Stack>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                    <Typography variant="caption" color="text.secondary">
                      {done ? 'Complete' : 'Pending'}
                    </Typography>
                    {targetTab && onOpenTab && (
                      <Button size="small" variant="text" sx={{ flexShrink: 0, px: 0.75 }} onClick={() => onOpenTab(targetTab)}>{done ? 'Review' : 'Open'}</Button>
                    )}
                  </Stack>
                </Stack>
              </Grid>
            )
          })}
        </Grid>
        <Divider />
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 7 }}>
            <Box>
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1.5} flexWrap="wrap">
                <Typography variant="subtitle2" fontWeight={700}>
                  Lifecycle
                </Typography>
                <Chip
                  size="small"
                  color={stage >= WORKFLOW_STEPS.length ? 'success' : 'default'}
                  variant="outlined"
                  label={stage >= WORKFLOW_STEPS.length ? 'Completed' : `Current: ${WORKFLOW_STEPS[stage]}`}
                  sx={{ height: 22, fontSize: 11, fontWeight: 600 }}
                />
              </Stack>
          <Stepper activeStep={stage} alternativeLabel nonLinear sx={{ pt: 1.5 }}>
            {WORKFLOW_STEPS.map((label, i) => (
              <Step key={label} completed={i < stage}>
                <StepLabel error={rejected && i === 3}>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
          {rejected && (
            <Typography variant="caption" color="error">
              Submission was rejected — share a new onboarding link so the employee can correct and resubmit.
            </Typography>
          )}
            </Box>
          </Grid>
          <Grid size={{ xs: 12, lg: 5 }}>
            <Stack spacing={1.25}>
              <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
                <Typography variant="subtitle2" fontWeight={700}>Ready to approve</Typography>
                <Chip
                  size="small"
                  color={employee.onboarding_status === 'approved' ? 'success' : readiness.canApprove ? (readiness.blocking.length > 0 ? 'warning' : 'success') : 'default'}
                  label={employee.onboarding_status === 'approved' ? 'Approved' : readiness.canApprove ? (readiness.blocking.length > 0 ? `${readiness.blocking.length} blocking item(s)` : 'All checks passed') : 'Not submitted yet'}
                />
              </Stack>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 0.75 }}>
                {readiness.checks.map((c) => (
                  <Box
                    key={c.key}
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 1, minWidth: 0, borderRadius: '12px', border: '1px solid',
                      borderColor: c.ok ? alpha('#10b981', 0.3) : 'divider',
                      bgcolor: c.ok ? alpha('#10b981', 0.05) : 'transparent',
                    }}
                  >
                    <Box sx={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: c.ok ? alpha('#10b981', 0.14) : c.required ? alpha('#ef4444', 0.1) : alpha('#000', 0.05) }}>
                      {c.ok ? (
                        <CheckCircle2 size={15} color="#10b981" />
                      ) : c.required ? (
                        <AlertCircle size={14} color="#ef4444" />
                      ) : (
                        <Clock size={14} style={{ opacity: 0.55 }} />
                      )}
                    </Box>
                    <Typography variant="body2" noWrap title={c.label} sx={{ flexGrow: 1, minWidth: 0, fontSize: '0.82rem' }}>
                      {c.label}{c.required ? '' : ' (optional)'}
                    </Typography>
                    <Box
                      component="span"
                      sx={{
                        flexShrink: 0, px: 0.9, py: 0.3, borderRadius: '999px', fontSize: '0.68rem', fontWeight: 700,
                        color: c.ok ? 'success.main' : c.required ? 'error.main' : 'text.disabled',
                        bgcolor: c.ok ? alpha('#10b981', 0.12) : c.required ? alpha('#ef4444', 0.08) : alpha('#000', 0.05),
                      }}
                    >
                      {c.ok ? 'OK' : 'Pending'}
                    </Box>
                  </Box>
                ))}
              </Box>
              {readiness.blocking.length > 0 && (
                <Alert severity="warning" variant="outlined" sx={{ py: 0.5 }}>
                  Complete first: {readiness.blocking.join(', ')}
                </Alert>
              )}
            </Stack>
          </Grid>
        </Grid>
      </Stack>
    </Panel>
  )
}

function SalaryTab({ employee, onMsg }: { employee: Employee; onMsg: (m: string) => void }) {
  const { data: salary, isLoading } = useEmployeeSalary(employee.id)
  const setSalary = useSetEmployeeSalary()
  const canManageSalary = useCan(Permission.EMPLOYEE_SALARY_MANAGE)
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const [currency, setCurrency] = useState<string>('INR')
  const [notes, setNotes] = useState('')
  const [earnings, setEarnings] = useState<Record<string, string>>({})
  const [deductions, setDeductions] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  const numOf = (v: string | undefined) => {
    const n = Number(v ?? '')
    return Number.isFinite(n) ? n : 0
  }
  const basic = numOf(earnings.basic)
  const grossPreview = EARNING_COMPONENTS.reduce((s, c) => s + numOf(earnings[c.key]), 0)
  const fixedDedPreview = FIXED_DEDUCTIONS.reduce((s, c) => s + numOf(deductions[c.key]), 0)
  const config = salary?.statutory_config || null
  const pfBasisWage = !config ? basic : config.pf_basis === 'gross' ? grossPreview : config.pf_basis === 'basic_da' ? basic + numOf(earnings.da) : basic
  const pfCapped = config?.pf_wage_ceiling !== null && config?.pf_wage_ceiling !== undefined ? Math.min(pfBasisWage, config.pf_wage_ceiling) : pfBasisWage
  const pfEmployeePreview = config?.pf_rate_percent !== null && config?.pf_rate_percent !== undefined ? (pfCapped * config.pf_rate_percent) / 100 : null
  const pfEmployerRate = config ? (config.pf_employer_rate_percent ?? config.pf_rate_percent) : null
  const pfEmployerPreview = pfEmployerRate !== null && pfEmployerRate !== undefined ? (pfCapped * pfEmployerRate) / 100 : null
  const esiEligiblePreview = config ? (config.esi_wage_ceiling !== null && config.esi_wage_ceiling !== undefined ? grossPreview <= config.esi_wage_ceiling : true) : null
  const esiEmployeePreview = !config?.esi_employee_rate_percent && config?.esi_employee_rate_percent !== 0 ? (esiEligiblePreview === false ? 0 : null) : (grossPreview * config.esi_employee_rate_percent) / 100
  const esiEmployerPreview = !config?.esi_employer_rate_percent && config?.esi_employer_rate_percent !== 0 ? (esiEligiblePreview === false ? 0 : null) : (grossPreview * config.esi_employer_rate_percent) / 100
  const netPreview = pfEmployeePreview !== null && esiEmployeePreview !== null ? grossPreview - pfEmployeePreview - esiEmployeePreview - fixedDedPreview : null
  const ctcPreview = pfEmployerPreview !== null && esiEmployerPreview !== null ? grossPreview + pfEmployerPreview + esiEmployerPreview : null

  const money = (v: number | null | undefined) => (v === null || v === undefined ? 'Not configured' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }))

  const validateAmounts = (values: Record<string, string>, keys: Array<{ key: string; label: string }>) => {
    for (const { key, label } of keys) {
      const raw = (values[key] ?? '').trim()
      if (raw === '') continue
      const n = Number(raw)
      if (!Number.isFinite(n)) return `${label} must be a number.`
      if (n < 0) return `${label} cannot be negative — salary amounts start from 0.`
    }
    return null
  }

  const save = async () => {
    setFormError(null)
    const earnErr = validateAmounts(earnings, EARNING_COMPONENTS)
    if (earnErr) { setFormError(earnErr); return }
    const dedErr = validateAmounts(deductions, FIXED_DEDUCTIONS)
    if (dedErr) { setFormError(dedErr); return }
    if (!(basic > 0)) { setFormError('Basic Pay is required and must be greater than 0 — it is the anchor for PF and gratuity.'); return }
    try {
      const components: Record<string, number> = {}
      for (const c of EARNING_COMPONENTS) {
        const raw = (earnings[c.key] ?? '').trim()
        if (raw !== '') components[c.key] = Number(raw)
      }
      const deds: Record<string, number> = {}
      for (const c of FIXED_DEDUCTIONS) {
        const raw = (deductions[c.key] ?? '').trim()
        if (raw !== '') deds[c.key] = Number(raw)
      }
      await setSalary.mutateAsync({
        id: employee.id,
        payload: { effective_from: effectiveFrom, currency, notes: notes.trim() || undefined, components, deductions: deds },
      })
      onMsg(`Salary structure saved from ${effectiveFrom} (${currency}).`)
    } catch (e: unknown) {
      onMsg(apiErrorDetail(e, 'Could not save salary structure'))
    }
  }

  if (isLoading) return <Panel title="Salary" subtitle="Loading…"><Typography variant="body2" color="text.secondary">Loading salary…</Typography></Panel>
  const current = salary?.current || null
  const estimate = salary?.estimate || null
  const cur = current?.currency || 'INR'

  return (
    <Stack spacing={2}>
      <Panel title="Current salary structure" subtitle="What the employee is entitled to: Earnings form the Gross, statutory + fixed deductions give the Net take-home, and employer PF/ESI on top give the CTC (cost to company).">
        {!current && <Alert severity="info" sx={{ mb: 2 }}>No salary structure configured for this employee yet. Set one below — Basic Pay is the anchor for PF and gratuity.</Alert>}
        {current && (
          <>
            <Row label="Effective from" value={current.effective_from} />
            <Row label="Currency" value={cur} />
            {current.notes && <Row label="Reason / notes" value={current.notes} />}
            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 0.5 }}>Earnings (monthly)</Typography>
            {orderedComponentEntries(current.components).map(([k, v]) => (
              <Row key={k} label={componentLabel(k)} value={`${cur} ${money(v)}`} />
            ))}
            <Row label="Gross salary (monthly)" value={`${cur} ${money(current.gross)}`} />
            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 0.5 }}>Deductions (monthly — estimates)</Typography>
            <Row label="Employee PF" value={estimate ? money(estimate.pf_employee) : 'Not configured'} />
            <Row label="Employee ESI" value={estimate ? (estimate.esi_eligible ? money(estimate.esi_employee) : `Not eligible — gross above ceiling (${money(estimate.esi_employee)})`) : 'Not configured'} />
            {orderedComponentEntries(current.deductions || {}).map(([k, v]) => (
              <Row key={k} label={componentLabel(k)} value={`${cur} ${money(v)}`} />
            ))}
            <Row label="Net take-home estimate (monthly)" value={estimate?.net_estimate !== null && estimate?.net_estimate !== undefined ? `${cur} ${money(estimate.net_estimate)}` : 'Not configured — set statutory config in Employee Setup'} />
            <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 0.5 }}>Employer contributions & CTC (monthly)</Typography>
            <Row label="Employer PF" value={estimate ? money(estimate.pf_employer) : 'Not configured'} />
            <Row label="Employer ESI" value={estimate ? money(estimate.esi_employer) : 'Not configured'} />
            <Row label="CTC (monthly)" value={estimate?.ctc_monthly !== null && estimate?.ctc_monthly !== undefined ? `${cur} ${money(estimate.ctc_monthly)}` : 'Not configured — set statutory config in Employee Setup'} />
            <Row label="CTC (annual)" value={estimate?.ctc_annual !== null && estimate?.ctc_annual !== undefined ? `${cur} ${money(estimate.ctc_annual)}` : '—'} />
            {salary?.estimate_note && <Alert severity="info" sx={{ mt: 1 }}>{salary.estimate_note}</Alert>}
          </>
        )}
      </Panel>

      {canManageSalary && (
      <Panel title="Set / revise salary structure" subtitle="A revision takes effect from its date — earlier structures stay in history for past months. All amounts are 0 or more; salary cannot be negative.">
        {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField label="Effective from" type="date" fullWidth value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} InputLabelProps={{ shrink: true }} /></Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField select label="Currency" fullWidth value={currency} onChange={(e) => setCurrency(e.target.value)} helperText="Select the currency this salary is paid in">
              {SALARY_CURRENCIES.map((c) => <MenuItem key={c.code} value={c.code}>{c.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField label="Reason / notes" fullWidth value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Joining / Annual increment / Promotion" /></Grid>
        </Grid>

        <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>Monthly earnings (0 or more)</Typography>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          {EARNING_COMPONENTS.map((c) => (
            <Grid key={c.key} size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                label={c.label}
                type="number"
                fullWidth
                value={earnings[c.key] ?? ''}
                onChange={(e) => setEarnings((f) => ({ ...f, [c.key]: e.target.value }))}
                inputProps={{ min: 0, step: 'any' }}
                helperText={c.hint}
              />
            </Grid>
          ))}
        </Grid>

        <Typography variant="subtitle2" sx={{ mt: 3, mb: 1 }}>Fixed monthly deductions (0 or more)</Typography>
        <Typography variant="caption" color="text.secondary">Employee PF & ESI are calculated automatically from the statutory config in Employee Setup — do not enter them here.</Typography>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          {FIXED_DEDUCTIONS.map((c) => (
            <Grid key={c.key} size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                label={c.label}
                type="number"
                fullWidth
                value={deductions[c.key] ?? ''}
                onChange={(e) => setDeductions((f) => ({ ...f, [c.key]: e.target.value }))}
                inputProps={{ min: 0, step: 'any' }}
              />
            </Grid>
          ))}
        </Grid>

        <Alert severity="info" sx={{ mt: 3 }}>
          Live preview ({currency}): Gross {money(grossPreview)} · Employee PF {money(pfEmployeePreview)} · Employee ESI {money(esiEmployeePreview)} · Fixed deductions {money(fixedDedPreview)} · Net take-home {money(netPreview)} · CTC {money(ctcPreview)}
          {!config && ' — set PF/ESI config in Employee Setup to estimate statutory rows.'}
        </Alert>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
          <Button variant="contained" disabled={setSalary.isPending} onClick={() => void save()}>{setSalary.isPending ? 'Saving…' : 'Save salary structure'}</Button>
        </Box>
      </Panel>
      )}

      {salary && salary.history.length > 0 && (
        <Panel title="Structure history" subtitle="All effective-dated revisions — past months keep the structure that was in force then">
          {salary.history.map((h) => (
            <Row key={h.id} label={`From ${h.effective_from}${h.notes ? ` · ${h.notes}` : ''}`} value={`${h.currency} ${money(h.gross)} gross / month`} />
          ))}
        </Panel>
      )}
    </Stack>
  )
}

function UserLinkControl({ employee, onMsg }: { employee: Employee; onMsg?: (m: string) => void }) {
  const canUpdate = useCan(Permission.EMPLOYEE_UPDATE)
  const linkUser = useLinkEmployeeUser()
  const unlinkUser = useUnlinkEmployeeUser()
  const [input, setInput] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [selected, setSelected] = useState<LinkableUser | null>(null)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(input.trim()), 300)
    return () => clearTimeout(t)
  }, [input])
  const { data: options = [] } = useLinkableUsers(debouncedQ || undefined)

  if (!canUpdate) return null

  if (employee.user_id) {
    return (
      <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" flexWrap="wrap">
        <Typography variant="body2">
          Linked login account: <b>{employee.user_id}</b>
        </Typography>
        <Button
          size="small"
          variant="outlined"
          color="error"
          disabled={unlinkUser.isPending}
          onClick={async () => {
            try {
              await unlinkUser.mutateAsync(employee.id)
              onMsg?.('Login account unlinked. Derived attendance is no longer attached to this employee.')
            } catch (e: unknown) {
              onMsg?.(apiErrorDetail(e, 'Could not unlink login account'))
            }
          }}
        >
          {unlinkUser.isPending ? 'Unlinking…' : 'Unlink'}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        No login account linked. Link an existing institution user so attendance and leave records are derived for this employee.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-start' }}>
        <Autocomplete
          sx={{ flex: 1, minWidth: 240 }}
          options={options}
          getOptionLabel={(o: LinkableUser) => `${o.name} — ${o.email}`}
          filterOptions={(x) => x}
          value={selected}
          onChange={(_e, v) => setSelected(v)}
          onInputChange={(_e, v) => setInput(v)}
          renderInput={(params) => <TextField {...params} label="Search unlinked institution users" placeholder="Name or email…" size="small" />}
          noOptionsText={debouncedQ ? 'No unlinked users match' : 'No unlinked users available'}
        />
        <Button
          variant="contained"
          disabled={!selected || linkUser.isPending}
          onClick={async () => {
            if (!selected) return
            try {
              await linkUser.mutateAsync({ id: employee.id, user_id: selected.id })
              setSelected(null)
              setInput('')
              onMsg?.(`Linked login account ${selected.email}. Attendance summary refreshed.`)
            } catch (e: unknown) {
              onMsg?.(apiErrorDetail(e, 'Could not link login account'))
            }
          }}
        >
          {linkUser.isPending ? 'Linking…' : 'Link account'}
        </Button>
      </Stack>
    </Stack>
  )
}

function AttendanceTab({ employee, onMsg }: { employee: Employee; onMsg?: (m: string) => void }) {
  const { data: att, isLoading } = useEmployeeAttendance(employee.id)
  if (isLoading) return <Panel title="Attendance" subtitle="Loading…"><Typography variant="body2" color="text.secondary">Loading attendance summary…</Typography></Panel>
  if (!att || !att.linked) {
    return (
      <Stack spacing={2}>
        <Panel title="Login account link" subtitle="Linking attaches this employee to an existing login so derived attendance populates below">
          <UserLinkControl employee={employee} onMsg={onMsg} />
        </Panel>
        <Panel title="Attendance" subtitle="Derived from existing IntelliAttend attendance and leave records">
          <Alert severity="info">{att?.message || 'No linked login user — attendance cannot be derived for this employee yet.'}</Alert>
        </Panel>
      </Stack>
    )
  }
  const byStatus = (m: Record<string, number>) => Object.entries(m).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'
  return (
    <Stack spacing={2}>
      <Panel title="Login account link" subtitle="Derived attendance below follows this login account">
        <UserLinkControl employee={employee} onMsg={onMsg} />
      </Panel>
    <Panel title="Attendance" subtitle="Derived from existing sessions conducted and leave requests for the linked login user">
      <Row label="Linked user" value={att.linked_user_id} />
      <Row label="Sessions conducted" value={String(att.sessions_conducted_total)} />
      <Row label="Sessions by status" value={byStatus(att.sessions_by_status)} />
      <Row label="Leave requests" value={String(att.leaves_total)} />
      <Row label="Leaves by status" value={byStatus(att.leaves_by_status)} />
      <Row label="Leave days by status" value={byStatus(att.leave_days_by_status)} />
      {att.recent_leaves.length > 0 && (
        <>
          {att.recent_leaves.map((lv) => (
            <Row key={lv.id} label={`Leave ${lv.from_date} to ${lv.to_date}`} value={`${lv.leave_type} · ${lv.days}d · ${lv.status} · ${lv.reason}`} />
          ))}
        </>
      )}
    </Panel>
    </Stack>
  )
}

export default function EmployeeProfilePage() {
  const { employeeId = '' } = useParams()
  const navigate = useNavigate()
  const { data: employee, isLoading, error, refetch } = useEmployee(employeeId)
  const { data: history = [] } = useEmployeeHistory(employeeId)
  const departments: any[] = ((useDepartments() as any)?.data as any[]) || []
  const [tab, setTab] = useState(0)
  const [editing, setEditing] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [reviewKind, setReviewKind] = useState<'approve' | 'reject' | null>(null)
  const [reviewReason, setReviewReason] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const approve = useApproveEmployeeOnboarding()
  const reject = useRejectEmployeeOnboarding()
  const deactivate = useDeactivateEmployee()
  const reactivate = useReactivateEmployee()
  const canSalaryView = useCan(Permission.EMPLOYEE_SALARY_VIEW)
  const canAttendanceView = useCan(Permission.EMPLOYEE_ATTENDANCE_VIEW)
  const visibleTabs = TABS.filter((t) => (t === 'Salary' ? canSalaryView : t === 'Attendance' ? canAttendanceView : true))

  if (isLoading) return <Box sx={{ p: 3 }}><LoadingRows rows={6} columns={3} /></Box>
  if (error || !employee) return <Box sx={{ p: 3 }}><ErrorState message="Could not load employee profile." onRetry={() => void refetch()} /></Box>

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setMsg(ok); await refetch() } catch (e: unknown) { setMsg(apiErrorDetail(e, 'Action failed')) }
  }

  const download = async (key: string) => {
    try {
      const res = await fetch(`/api/v1/employees/${employee.id}/documents/${encodeURI(key)}`, {
        credentials: 'include',
        headers: { 'X-IA-Session': '1' },
      })
      if (!res.ok) throw new Error('Download failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = key.split('/').pop() || 'document'
      a.click()
      URL.revokeObjectURL(url)
    } catch (e: unknown) {
      setMsg(apiErrorDetail(e, 'Could not download document'))
    }
  }

  const current = visibleTabs[Math.min(tab, visibleTabs.length - 1)]
  const departmentName = departments.find((d: any) => d.id === employee.department_id)?.name || employee.department_id || 'no department'
  const headerSubtitle = `${employee.employee_code} · ${employee.official_email || 'no official email'} · ${departmentName}`
  const incomplete = enrollmentIncomplete(employee)

  return (
    <Box>
      <Reveal>
        <Stack spacing={1} sx={{ mb: 2.5 }}>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ letterSpacing: 0.4, display: 'block' }}>
            Academic / Employees / Profile
          </Typography>
          <Card variant="outlined" sx={{ borderRadius: '16px', p: { xs: 2, md: 2.5 } }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ xs: 'stretch', md: 'center' }}>
              <Avatar
                sx={{
                  width: 56, height: 56, fontSize: '1.15rem', fontWeight: 800, letterSpacing: '0.02em', flexShrink: 0,
                  bgcolor: (theme) => alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.18 : 0.1),
                  color: 'primary.main',
                  border: '1px solid', borderColor: (theme) => alpha(theme.palette.primary.main, 0.3),
                }}
              >
                {getInitials(employee.display_name)}
              </Avatar>
              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="h5" noWrap title={employee.display_name} sx={{ fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                  {employee.display_name}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap title={headerSubtitle}>
                  {headerSubtitle}
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mt: 1 }}>
                  <Chip size="small" variant="outlined" color={incomplete ? 'warning' : employee.is_active ? 'success' : 'default'} label={incomplete ? 'Enrollment pending' : employee.is_active ? 'Active' : 'Inactive'} sx={{ height: 24, fontSize: 11, fontWeight: 600 }} />
                  <EmployeeStateChip status={employee.onboarding_status} />
                  <Chip
                    size="small"
                    variant="outlined"
                    icon={employee.mobile_verified_at ? <CheckCircle2 size={13} /> : undefined}
                    label={employee.mobile_verified_at ? 'Mobile verified' : 'Mobile not verified'}
                    color={employee.mobile_verified_at ? 'success' : 'default'}
                    sx={{ height: 24, fontSize: 11, fontWeight: 600 }}
                  />
                </Stack>
              </Box>
              <Stack spacing={1} sx={{ flexShrink: 0 }}>
                <Stack direction="row" spacing={1} justifyContent={{ xs: 'flex-start', md: 'flex-end' }} flexWrap="wrap">
                  {employee.onboarding_status === 'submitted' && (
                    <Can permission={Permission.EMPLOYEE_ONBOARDING_APPROVE}>
                      <Button size="small" variant="contained" color="success" startIcon={<UserCheck size={15} />} onClick={() => setReviewKind('approve')}>Approve</Button>
                    </Can>
                  )}
                  {incomplete && (
                    <Can permission={Permission.EMPLOYEE_CREATE}>
                      <Button size="small" variant="contained" endIcon={<ArrowRight size={15} />} onClick={() => navigate('/dashboard/academic/employees/new')}>Continue enrollment</Button>
                    </Can>
                  )}
                  {!employee.is_active && (
                    <Can permission={Permission.EMPLOYEE_REACTIVATE}>
                      <Button size="small" variant="contained" color="success" onClick={() => void run(async () => await reactivate.mutateAsync(employee.id), 'Employee reactivated')}>Reactivate</Button>
                    </Can>
                  )}
                  <Can permission={Permission.EMPLOYEE_UPDATE}>
                    <Button size="small" variant="outlined" color="primary" onClick={() => setEditing(true)}>Edit</Button>
                  </Can>
                </Stack>
                <Stack direction="row" spacing={1} justifyContent={{ xs: 'flex-start', md: 'flex-end' }} flexWrap="wrap">
                  <Button size="small" variant="outlined" startIcon={<ArrowLeft size={15} />} onClick={() => navigate('/dashboard/academic/employees/manage')}>Back to directory</Button>
                  {employee.onboarding_status === 'submitted' && (
                    <Can permission={Permission.EMPLOYEE_ONBOARDING_REVIEW}>
                      <Button size="small" variant="outlined" color="error" onClick={() => { setReviewReason(''); setReviewKind('reject') }}>Reject</Button>
                    </Can>
                  )}
                  {employee.is_active && !incomplete && ONBOARDING_LINK_STATUSES.includes(employee.onboarding_status) && (
                    <Can permission={Permission.EMPLOYEE_ONBOARDING_INVITE}>
                      <Button size="small" variant="outlined" startIcon={<Link2 size={15} />} onClick={() => setLinkOpen(true)}>Onboarding link</Button>
                    </Can>
                  )}
                  {employee.is_active && (
                    <Can permission={Permission.EMPLOYEE_DEACTIVATE}>
                      <Button size="small" variant="text" color="warning" startIcon={<UserX size={15} />} onClick={() => void run(async () => await deactivate.mutateAsync({ id: employee.id, reason: 'Deactivated from profile' }), 'Employee deactivated')}>Deactivate</Button>
                    </Can>
                  )}
                </Stack>
              </Stack>
            </Stack>
          </Card>
        </Stack>
      </Reveal>

      {msg && <Reveal delay={0.01}><Alert severity="info" sx={{ mb: 2 }} onClose={() => setMsg(null)}>{msg}</Alert></Reveal>}

      {enrollmentIncomplete(employee) && (
        <Reveal delay={0.015}>
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={(
              <Can permission={Permission.EMPLOYEE_CREATE}>
                <Button color="inherit" size="small" endIcon={<ArrowRight size={15} />} onClick={() => navigate('/dashboard/academic/employees/new')}>Continue enrollment</Button>
              </Can>
            )}
          >
            Enrollment is not finished yet — this record was created when the mobile was verified, but the remaining enroll steps and the onboarding link are still pending.
          </Alert>
        </Reveal>
      )}

      <Reveal delay={0.03} style={{ marginBottom: 16 }}>
        <WorkflowProgressPanel
          employee={employee}
          onOpenTab={(label) => {
            const idx = visibleTabs.indexOf(label as (typeof visibleTabs)[number])
            if (idx >= 0) setTab(idx)
            document.getElementById('employee-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }}
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Card id="employee-tabs" variant="outlined" sx={{ mb: 2, borderRadius: '16px' }}>
          <Tabs value={Math.min(tab, visibleTabs.length - 1)} onChange={(_e, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 46 } }}>
            {visibleTabs.map((t) => <Tab key={t} label={t} />)}
          </Tabs>
        </Card>
      </Reveal>

      <Reveal delay={0.06}>
        {current === 'Overview' && (
          <Panel title="Overview" subtitle="Identity and current state">
            <Grid container spacing={{ xs: 0, md: 4 }}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Row label="Employee code" value={employee.employee_code} />
                <Row label="Official email" value={employee.official_email} />
                <Row label="Mobile" value={employee.mobile_masked} />
                <Row label="Date of joining (system)" value={employee.date_of_joining} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Row label="Employment status" value={capitalize(employee.status)} />
                <Row label="Onboarding status" value={employee.onboarding_status} />
                <Row label="Mobile verified" value={employee.mobile_verified_at ? 'Yes' : 'No'} />
                <Row label="System role" value={employee.system_role} />
              </Grid>
            </Grid>
          </Panel>
        )}
        {current === 'Personal' && (
          <Panel title="Personal information" subtitle="Aadhaar is deliberately never shown in full">
            <Row label="Full name" value={[employee.first_name, employee.middle_name, employee.last_name].filter(Boolean).join(' ')} />
            <Row label="Date of birth" value={employee.dob} />
            <Row label="Gender" value={employee.gender} />
            <Row label="Blood group" value={employee.blood_group} />
            <Row label="Marital status" value={employee.marital_status} />
            <Row label="Personal email" value={employee.personal_email} />
            <Row label="Address" value={[employee.address_line1, employee.city, employee.state_name, employee.postal_code, employee.country].filter(Boolean).join(', ')} />
            <Row label="Aadhaar" value={employee.aadhaar_last4 ? `**** **** ${employee.aadhaar_last4}` : 'Not recorded'} />
          </Panel>
        )}
        {current === 'Employment' && (
          <Panel title="Employment information" subtitle="Joining date is system-generated at enrollment">
            <Row label="Date of joining" value={employee.date_of_joining} />
            <Row label="Employment type" value={capitalize(employee.employment_type)} />
            <Row label="Category" value={capitalize(employee.employee_category)} />
            <Row label="Designation" value={employee.designation} />
            <Row label="Employment status" value={capitalize(employee.status)} />
          </Panel>
        )}
        {current === 'Organization' && (
          <Panel title="Organization" subtitle="Changes are recorded in History">
            <Row label="Department" value={departments.find((d: any) => d.id === employee.department_id)?.name || employee.department_id} />
            <Row label="Branch" value={employee.branch} />
            <Row label="Reporting manager" value={employee.reporting_manager_name || employee.reporting_manager_user_id} />
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Linked login account</Typography>
            <UserLinkControl employee={employee} onMsg={setMsg} />
          </Panel>
        )}
        {current === 'Qualifications' && (
          <Panel title="Professional qualifications" subtitle="From self-onboarding">
            {(employee.qualifications?.length || 0) === 0 && (employee.experience?.length || 0) === 0 ? (
              <Typography variant="body2" color="text.secondary">No qualifications or experience submitted yet.</Typography>
            ) : (
              <>
                {(employee.qualifications || []).map((q: any, i) => (
                  <Stack key={`q${i}`} spacing={0.25} sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1 }}>
                    <Typography variant="body2" fontWeight={700}>{q.qualification || 'Qualification'}</Typography>
                    <Typography variant="body2" color="text.secondary">{[q.institution, q.year].filter(Boolean).join(' · ') || '—'}</Typography>
                  </Stack>
                ))}
                {(employee.experience || []).map((e: any, i) => (
                  <Stack key={`e${i}`} spacing={0.25} sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1 }}>
                    <Typography variant="body2" fontWeight={700}>{e.role || 'Experience'}</Typography>
                    <Typography variant="body2" color="text.secondary">{[e.organization, e.years ? `${e.years} yrs` : ''].filter(Boolean).join(' · ') || '—'}</Typography>
                  </Stack>
                ))}
              </>
            )}
          </Panel>
        )}
        {current === 'Skills' && (
          <Panel title="Skills and expertise" subtitle="Institution-configured questionnaire answers">
            {!employee.skills || Object.keys(employee.skills).filter((k) => k !== 'declaration').length === 0 ? (
              <Typography variant="body2" color="text.secondary">No skills questionnaire answers submitted yet.</Typography>
            ) : (
              Object.entries(employee.skills).filter(([k]) => k !== 'declaration').map(([k, v]) => (
                <Stack key={k} direction="row" spacing={2} alignItems="baseline" sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: 1, minWidth: 0 }}>{k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())}</Typography>
                  <Typography variant="body2" fontWeight={600} sx={{ minWidth: 140, flexShrink: 0 }}>{formatAnswerValue(v)}</Typography>
                </Stack>
              ))
            )}
          </Panel>
        )}
        {current === 'Emergency' && (
          <Panel title="Emergency contacts" subtitle="From self-onboarding">
            {(employee.emergency_contacts?.length || 0) === 0 ? (
              <Typography variant="body2" color="text.secondary">No emergency contact submitted yet.</Typography>
            ) : (
              (employee.emergency_contacts || []).map((c: any, i) => (
                <Stack key={`c${i}`} direction="row" spacing={2} alignItems="center" justifyContent="space-between" sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1 }}>
                  <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>{c.name || `Contact ${i + 1}`}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{[c.phone, c.address].filter(Boolean).join(' · ') || '—'}</Typography>
                  </Stack>
                  {c.relationship && <Chip size="small" variant="outlined" label={c.relationship} sx={{ height: 24, fontSize: 11, flexShrink: 0 }} />}
                </Stack>
              ))
            )}
          </Panel>
        )}
        {current === 'Documents' && (
          <Panel title="Documents" subtitle="Uploaded during self-onboarding">
            {(employee.documents?.length || 0) === 0 ? (
              <Typography variant="body2" color="text.secondary">No documents uploaded yet.</Typography>
            ) : (
              <Stack spacing={1}>
                {(employee.documents || []).filter((d) => d?.storage_key).map((d, i) => (
                  <Stack key={d.storage_key || i} direction="row" spacing={1.5} alignItems="center" sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1 }}>
                    <FileText size={18} style={{ flexShrink: 0, opacity: 0.65 }} />
                    <Stack spacing={0} sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>{d.name || d.kind || 'Document'}</Typography>
                      <Typography variant="caption" color="text.secondary">{[d.kind, d.size ? `${Math.round(d.size / 1024)} KB` : ''].filter(Boolean).join(' · ')}</Typography>
                    </Stack>
                    <Button size="small" variant="outlined" startIcon={<Download size={14} />} sx={{ flexShrink: 0 }} onClick={() => void download(d.storage_key!)}>Download</Button>
                  </Stack>
                ))}
              </Stack>
            )}
          </Panel>
        )}
        {current === 'Salary' && <SalaryTab employee={employee} onMsg={setMsg} />}
        {current === 'Attendance' && <AttendanceTab employee={employee} onMsg={setMsg} />}
        {current === 'History' && (
          <Panel title="Employment history" subtitle="Append-only lifecycle events">
            {history.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No events recorded yet.</Typography>
            ) : (
              <Stack spacing={0}>
                {history.map((e) => (
                  <Box key={e.id} sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                      <Chip size="small" variant="outlined" label={e.event_type} />
                      <Typography variant="caption" color="text.secondary">{e.effective_at ? new Date(e.effective_at).toLocaleString() : ''}</Typography>
                      {e.actor_id && <Typography variant="caption" color="text.secondary">by {e.actor_id}</Typography>}
                    </Stack>
                    {e.reason && <Typography variant="body2" sx={{ mt: 0.5 }}>{e.reason}</Typography>}
                    {e.event_type === 'ORG_CHANGED' && formatOrgChange(e.before_state, e.after_state).map((line) => (
                      <Typography key={line} variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                        {line}
                      </Typography>
                    ))}
                  </Box>
                ))}
              </Stack>
            )}
          </Panel>
        )}
      </Reveal>

      {editing && <EditDialog employee={employee} onClose={() => setEditing(false)} />}
      <OnboardingLinkDialog employee={linkOpen ? employee : null} onClose={() => setLinkOpen(false)} />

      <Dialog open={Boolean(reviewKind)} onClose={() => setReviewKind(null)} maxWidth="sm" fullWidth>
        <DialogTitle>{reviewKind === 'approve' ? 'Approve onboarding' : 'Reject onboarding'} — {employee.display_name}</DialogTitle>
        <DialogContent>
          {reviewKind === 'approve' ? (
            <Stack spacing={1}>
              <Typography variant="body2" color="text.secondary">
                Approve this onboarding? The employee becomes active with the decision recorded in History.
              </Typography>
              <Typography variant="body2">Onboarding progress: <b>{progressOf(employee).pct}%</b> · Mobile verified: <b>{employee.mobile_verified_at ? 'Yes' : 'No'}</b></Typography>
              {approvalReadiness(employee).blocking.length > 0 && (
                <Alert severity="warning">Still pending: {approvalReadiness(employee).blocking.join(', ')} — you can still approve if you are satisfied.</Alert>
              )}
            </Stack>
          ) : (
            <TextField label="Reason for rejection (optional)" fullWidth multiline minRows={2} value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} placeholder="Tell the employee what to correct" />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReviewKind(null)}>Cancel</Button>
          {reviewKind === 'approve' ? (
            <Button
              variant="contained"
              color="success"
              disabled={approve.isPending}
              onClick={async () => { setReviewKind(null); await run(async () => await approve.mutateAsync(employee.id), 'Onboarding approved') }}
            >
              {approve.isPending ? 'Approving…' : 'Approve'}
            </Button>
          ) : (
            <Button
              variant="contained"
              color="error"
              disabled={reject.isPending}
              onClick={async () => { setReviewKind(null); await run(async () => await reject.mutateAsync({ id: employee.id, reason: reviewReason.trim() || 'Rejected from profile' }), 'Onboarding rejected') }}
            >
              {reject.isPending ? 'Rejecting…' : 'Reject onboarding'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  )
}
