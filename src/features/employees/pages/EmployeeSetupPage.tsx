/**
 * Employee Setup — masters hub for Employees (like Setup/Structure for academics).
 * UI standard (docs/DASHBOARD_DESIGN_GUIDELINES.md): PageHeader + Reveal +
 * Panel from @features/platform/ui; same vocabulary as every other module.
 * Departments and campuses/branches reuse the existing Structure masters
 * (managed in Structure). Employment types, categories and designations are
 * institution-configurable masters (CRUD below) used by Enroll/Edit dropdowns,
 * falling back to built-in values when none are configured.
 */
import { useState } from 'react'
import { Alert, Box, Button, Checkbox, Chip, Divider, FormControlLabel, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { Permission } from '@shared/lib/rbac'
import { useCan } from '@shared/hooks/useCan'
import { useDepartments } from '@hooks/useApi'
import { useCampuses } from '@features/structure/api/useStructure'
import { Reveal } from '@shared/components/Reveal'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { PageHeader, Panel } from '@features/platform/ui'
import {
  useCreateMasterOption, useCreateOnboardingQuestion, useLoadStarterOnboardingQuestions, useMasterOptions,
  useOnboardingQuestions, useSeedMasterDefaults, useSetMasterOptionActive, useSetOnboardingQuestionActive,
  useStatutoryConfigs, useUpsertStatutoryConfig, type MasterKind,
} from '../api'

function MasterList({ items, emptyMessage }: { items: any[]; emptyMessage: string }) {
  if (items.length === 0) {
    return <Typography variant="body2" color="text.secondary">{emptyMessage}</Typography>
  }
  return (
    <Stack spacing={0}>
      {items.map((item: any, i: number) => (
        <Box key={item.id}>
          {i > 0 && <Divider />}
          <Stack direction="row" justifyContent="space-between" sx={{ py: 1 }}>
            <Typography variant="body2">{item.name || item.code}</Typography>
            <Typography variant="caption" color="text.secondary">{item.code || ''}</Typography>
          </Stack>
        </Box>
      ))}
    </Stack>
  )
}

function SkillsQuestionsPanel() {
  const canUpdate = useCan(Permission.EMPLOYEE_UPDATE)
  const { data: questions = [], isLoading } = useOnboardingQuestions()
  const createQuestion = useCreateOnboardingQuestion()
  const loadStarter = useLoadStarterOnboardingQuestions()
  const setActive = useSetOnboardingQuestionActive()
  const [label, setLabel] = useState('')
  const [category, setCategory] = useState('general')
  const [responseType, setResponseType] = useState('bool')
  const [optionsText, setOptionsText] = useState('')
  const [required, setRequired] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setError(null); setNotice(null)
    try { await fn(); setNotice(ok) } catch (e: any) { setError(apiErrorDetail(e, 'Action failed')) }
  }

  const submit = async () => {
    const options = responseType === 'choice' ? optionsText.split(',').map((s) => s.trim()).filter(Boolean) : null
    await run(async () => {
      await createQuestion.mutateAsync({ label: label.trim(), category: category.trim() || 'general', response_type: responseType, options, required })
      setLabel(''); setOptionsText(''); setRequired(true)
    }, 'Question added to the onboarding wizard.')
  }

  return (
    <Panel
      title="Onboarding skills questions"
      subtitle="Asked in Step 4 of the public onboarding wizard. Answers are stored per employee."
      actions={canUpdate && questions.length === 0 ? (
        <Button size="small" variant="outlined" disabled={loadStarter.isPending} onClick={() => void run(async () => { await loadStarter.mutateAsync() }, 'Starter questions loaded — edit or deactivate any below.')}>
          {loadStarter.isPending ? 'Loading…' : 'Load starter questions'}
        </Button>
      ) : undefined}
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}
      {isLoading ? (
        <Typography variant="body2" color="text.secondary">Loading questions…</Typography>
      ) : questions.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No questions configured yet. Load the starter set or add your own below — Step 4 of onboarding will be empty until then.</Typography>
      ) : (
        <Stack spacing={0} sx={{ mb: 2 }}>
          {questions.map((q, i) => (
            <Box key={q.id}>
              {i > 0 && <Divider />}
              <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ py: 1 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <Typography variant="body2">{q.label}</Typography>
                  <Chip size="small" variant="outlined" label={q.category} sx={{ height: 22, fontSize: 10 }} />
                  <Chip size="small" variant="outlined" label={q.response_type} sx={{ height: 22, fontSize: 10 }} />
                  {q.required && <Chip size="small" color="warning" variant="outlined" label="required" sx={{ height: 22, fontSize: 10 }} />}
                  {!q.is_active && <Chip size="small" variant="outlined" label="inactive" sx={{ height: 22, fontSize: 10 }} />}
                </Stack>
                {canUpdate && (
                <Button size="small" variant="text" onClick={() => void run(async () => { await setActive.mutateAsync({ id: q.id, is_active: !q.is_active }) }, q.is_active ? 'Question deactivated.' : 'Question activated.')}>
                  {q.is_active ? 'Deactivate' : 'Activate'}
                </Button>
                )}
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
      {canUpdate && (<>
      <Divider sx={{ my: 2 }} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 5 }}>
          <TextField label="Question" fullWidth value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Can you drive a vehicle?" />
        </Grid>
        <Grid size={{ xs: 6, md: 2 }}>
          <TextField label="Category" fullWidth value={category} onChange={(e) => setCategory(e.target.value)} />
        </Grid>
        <Grid size={{ xs: 6, md: 2 }}>
          <TextField select label="Response type" fullWidth value={responseType} onChange={(e) => setResponseType(e.target.value)}>
            <MenuItem value="bool">Yes / No</MenuItem>
            <MenuItem value="text">Text</MenuItem>
            <MenuItem value="choice">Choice</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, md: 3 }}>
          {responseType === 'choice' ? (
            <TextField label="Options (comma separated)" fullWidth value={optionsText} onChange={(e) => setOptionsText(e.target.value)} />
          ) : (
            <FormControlLabel control={<Checkbox checked={required} onChange={(e) => setRequired(e.target.checked)} />} label="Required" />
          )}
        </Grid>
      </Grid>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button variant="contained" disabled={!label.trim() || createQuestion.isPending} onClick={() => void submit()}>
          {createQuestion.isPending ? 'Adding…' : 'Add question'}
        </Button>
      </Box>
      </>)}
    </Panel>
  )
}

function MastersKindPanel({ kind, label, hint }: { kind: MasterKind; label: string; hint: string }) {
  const canUpdate = useCan(Permission.EMPLOYEE_UPDATE)
  const { data: options = [] } = useMasterOptions(kind, false)
  const create = useCreateMasterOption()
  const setActive = useSetMasterOptionActive()
  const seed = useSeedMasterDefaults()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setError(null); setNotice(null)
    try { await fn(); setNotice(ok) } catch (e: any) { setError(apiErrorDetail(e, 'Action failed')) }
  }
  return (
    <Panel
      title={label}
      subtitle={hint}
      actions={canUpdate && kind !== 'designation' && options.length === 0 ? (
        <Button size="small" variant="outlined" disabled={seed.isPending} onClick={() => void run(async () => { const r: any = await seed.mutateAsync(); if (r?.created === 0) setNotice('Defaults already exist for this institution.') }, 'Default values loaded.')}>
          {seed.isPending ? 'Loading…' : 'Load defaults'}
        </Button>
      ) : undefined}
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}
      {options.length === 0 ? (
        <Typography variant="body2" color="text.secondary">None configured yet — Enroll falls back to built-in values until you add your own here.</Typography>
      ) : (
        <Stack spacing={0} sx={{ mb: 2 }}>
          {options.map((o, i) => (
            <Box key={o.id}>
              {i > 0 && <Divider />}
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1 }}>
                <Typography variant="body2" sx={!o.is_active ? { color: 'text.disabled', textDecoration: 'line-through' } : undefined}>{o.value}</Typography>
                {canUpdate && (
                <Button size="small" variant="text" onClick={() => void run(async () => { await setActive.mutateAsync({ id: o.id, is_active: !o.is_active }) }, o.is_active ? 'Value deactivated — no longer offered in Enroll.' : 'Value activated.')}>
                  {o.is_active ? 'Deactivate' : 'Activate'}
                </Button>
                )}
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
      {canUpdate && (
      <Stack direction="row" spacing={1}>
        <TextField size="small" label={`New ${label.replace(/s$/, '').toLowerCase()}`} value={value} onChange={(e) => setValue(e.target.value)} sx={{ flex: 1 }} />
        <Button variant="contained" disabled={!value.trim() || create.isPending} onClick={() => void run(async () => { await create.mutateAsync({ kind, value: value.trim() }); setValue('') }, 'Value added.')}>
          {create.isPending ? 'Adding…' : 'Add'}
        </Button>
      </Stack>
      )}
    </Panel>
  )
}

function StatutoryPanel() {
  const canSalaryView = useCan(Permission.EMPLOYEE_SALARY_VIEW)
  const canSalaryManage = useCan(Permission.EMPLOYEE_SALARY_MANAGE)
  const { data: configs = [] } = useStatutoryConfigs()
  const upsert = useUpsertStatutoryConfig()
  const [form, setForm] = useState<Record<string, string>>({
    effective_from: new Date().toISOString().slice(0, 10), pf_rate_percent: '', pf_employer_rate_percent: '', pf_wage_ceiling: '',
    pf_basis: 'basic', esi_wage_ceiling: '', esi_employee_rate_percent: '', esi_employer_rate_percent: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // All hooks above must run in the same order on every render; the gate is
  // applied only after the component's hook order is fixed.
  if (!canSalaryView) return null
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const save = async () => {
    setError(null); setNotice(null)
    try {
      const payload: Record<string, unknown> = { ...form }
      for (const k of ['pf_rate_percent', 'pf_employer_rate_percent', 'pf_wage_ceiling', 'esi_wage_ceiling', 'esi_employee_rate_percent', 'esi_employer_rate_percent']) {
        payload[k] = form[k].trim() === '' ? null : Number(form[k])
      }
      await upsert.mutateAsync(payload)
      setNotice(`Statutory config saved from ${form.effective_from}. Salary tabs now show PF/ESI estimates from it.`)
    } catch (e: any) { setError(apiErrorDetail(e, 'Could not save statutory config')) }
  }
  return (
    <Panel title="PF / ESI statutory config" subtitle="Effective-dated rates & ceilings entered by your institution — nothing is hardcoded. Blank = not configured for that head.">
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}
      {configs.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>No statutory config yet — salary screens will honestly show “not configured” and produce no PF/ESI estimates.</Typography>
      ) : (
        <Stack spacing={0} sx={{ mb: 2 }}>
          {configs.map((c, i) => (
            <Box key={c.id}>
              {i > 0 && <Divider />}
              <Typography variant="body2" sx={{ py: 1 }}>
                From <b>{c.effective_from}</b> · PF employee {c.pf_rate_percent !== null ? `${c.pf_rate_percent}%` : '—'}, employer {c.pf_employer_rate_percent !== null ? `${c.pf_employer_rate_percent}%` : '(same as employee)'} (ceiling {c.pf_wage_ceiling ?? '—'}, basis {c.pf_basis}) · ESI ceiling {c.esi_wage_ceiling ?? '—'}, employee {c.esi_employee_rate_percent ?? '—'}%, employer {c.esi_employer_rate_percent ?? '—'}%
              </Typography>
            </Box>
          ))}
        </Stack>
      )}
      {canSalaryManage && (<>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><TextField label="Effective from" type="date" fullWidth value={form.effective_from} onChange={(e) => set('effective_from', e.target.value)} InputLabelProps={{ shrink: true }} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><TextField label="PF employee %" type="number" inputProps={{ min: 0, step: 'any' }} fullWidth value={form.pf_rate_percent} onChange={(e) => set('pf_rate_percent', e.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><TextField label="PF employer % (blank=same)" type="number" inputProps={{ min: 0, step: 'any' }} fullWidth value={form.pf_employer_rate_percent} onChange={(e) => set('pf_employer_rate_percent', e.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}><TextField label="PF wage ceiling" type="number" inputProps={{ min: 0, step: 'any' }} fullWidth value={form.pf_wage_ceiling} onChange={(e) => set('pf_wage_ceiling', e.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField select label="PF basis" fullWidth value={form.pf_basis} onChange={(e) => set('pf_basis', e.target.value)}>
            <MenuItem value="basic">Basic</MenuItem>
            <MenuItem value="basic_da">Basic + DA</MenuItem>
            <MenuItem value="gross">Gross</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField label="ESI wage ceiling" type="number" inputProps={{ min: 0, step: 'any' }} fullWidth value={form.esi_wage_ceiling} onChange={(e) => set('esi_wage_ceiling', e.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField label="ESI employee rate %" type="number" inputProps={{ min: 0, step: 'any' }} fullWidth value={form.esi_employee_rate_percent} onChange={(e) => set('esi_employee_rate_percent', e.target.value)} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField label="ESI employer rate %" type="number" inputProps={{ min: 0, step: 'any' }} fullWidth value={form.esi_employer_rate_percent} onChange={(e) => set('esi_employer_rate_percent', e.target.value)} /></Grid>
      </Grid>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button variant="contained" disabled={!form.effective_from || upsert.isPending} onClick={() => void save()}>{upsert.isPending ? 'Saving…' : 'Save config for this date'}</Button>
      </Box>
      </>)}
    </Panel>
  )
}

export default function EmployeeSetupPage() {
  const navigate = useNavigate()
  const departments: any[] = ((useDepartments() as any)?.data as any[]) || []
  const campuses: any[] = ((useCampuses() as any)?.data as any[]) || []

  return (
    <Box>
      <Reveal>
        <PageHeader
          title="Employee Setup"
          subtitle="Institution masters used by Employees: Enroll Employee and Manage Employees."
          breadcrumb="Academic / Employees / Setup"
          actions={
            <Button variant="outlined" onClick={() => navigate('/dashboard/academic/employees')}>
              Back to employees
            </Button>
          }
        />
      </Reveal>

      <Reveal delay={0.02}>
        <Stack spacing={2}>
          <Panel
            title="Departments"
            subtitle="Managed in Structure — shown here and in the Enroll Employee dropdown"
            actions={<Button size="small" variant="outlined" onClick={() => navigate('/dashboard/academic/structure')}>Manage in Structure</Button>}
          >
            <MasterList items={departments} emptyMessage="No departments configured for this institution yet. Add them in Structure." />
          </Panel>

          <Panel
            title="Branches / campuses"
            subtitle="Managed in Structure"
            actions={<Button size="small" variant="outlined" onClick={() => navigate('/dashboard/academic/structure')}>Manage in Structure</Button>}
          >
            <MasterList items={campuses} emptyMessage="No campuses/branches configured yet. Add them in Structure." />
          </Panel>

          <SkillsQuestionsPanel />

          <MastersKindPanel kind="employment_type" label="Employment types" hint="Offered in Enroll Employee and Edit. Built-in values are used until you configure your own." />
          <MastersKindPanel kind="category" label="Employee categories" hint="Offered in Enroll Employee, Edit and Manage filters." />
          <MastersKindPanel kind="designation" label="Designations" hint="When configured, Designation becomes a dropdown in Enroll/Edit; otherwise it stays free text." />

          <Panel title="System roles" subtitle="Determines application permissions (managed with user roles)">
            <Typography variant="body2">faculty · admin · hod · principal — assigned per employee at enrollment; permission changes go through role management, not this page.</Typography>
          </Panel>

          <StatutoryPanel />
        </Stack>
      </Reveal>
    </Box>
  )
}
