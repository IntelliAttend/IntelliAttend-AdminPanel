/**
 * Plan editor — every commercial decision is live data.
 *
 * For each canonical plan the operator can change the module set, resource
 * quotas and feature flags. Saving writes a plan_definition row; the quota
 * and feature gates read it on the next request, with no redeploy.
 */
import { useState } from 'react'
import {
  Box, Button, Checkbox, Chip, Divider, FormControlLabel,
  Stack, Switch, TextField, Typography,
} from '@mui/material'
import { usePlatformCatalog, usePlatformPlans, useSavePlan } from '../api/usePlatform'
import { MODULE_GROUPS, groupBy } from '../catalogGroups'
import { EmptyState, ErrorState, InlineLoader, LoadingRows, Panel, SectionLabel, StatusChip } from '../ui'

const FLAGS = [
  { code: 'multi_campus', label: 'Multi-campus hierarchy' },
  { code: 'exam_automation', label: 'Examination automation' },
  { code: 'custom_roles', label: 'Custom role builder' },
]

const QUOTAS = [
  { code: 'staff_seats', label: 'Staff seats' },
  { code: 'student_records', label: 'Student records' },
  { code: 'branches', label: 'Branches' },
  { code: 'whatsapp_messages', label: 'WhatsApp messages / month' },
  { code: 'sms_messages', label: 'SMS messages / month' },
  { code: 'email_messages', label: 'Email messages / month' },
]

function PlanCard({
  plan, modules, onSaved, notify, fail,
}: {
  plan: any
  modules: any[]
  onSaved: () => void
  notify: (m: string) => void
  fail: (e: any) => void
}) {
  const save = useSavePlan()
  const [name, setName] = useState(plan.name ?? '')
  const [description, setDescription] = useState(plan.description ?? '')
  const [codes, setCodes] = useState<string[]>(plan.modules ?? [])
  const [quotas, setQuotas] = useState<Record<string, string>>(
    Object.fromEntries(QUOTAS.map((q) => [q.code, String(plan.quotas?.[q.code] ?? '')])),
  )
  const [flags, setFlags] = useState<Record<string, boolean>>(plan.feature_flags ?? {})
  const [active, setActive] = useState(plan.is_active ?? true)

  const groups = groupBy(
    modules.map((m) => ({
      code: m.module_code,
      status: m.status,
      requires: m.requires ?? [],
      summary: m.summary ?? '',
    })),
    (m: any) => m.code,
    MODULE_GROUPS,
  )

  const dirty = JSON.stringify({ name, description, codes, quotas, flags, active }) !== JSON.stringify({
    name: plan.name ?? '', description: plan.description ?? '', codes: plan.modules ?? [],
    quotas: Object.fromEntries(QUOTAS.map((q) => [q.code, String(plan.quotas?.[q.code] ?? '')])),
    flags: plan.feature_flags ?? {}, active: plan.is_active ?? true,
  })

  const submit = () => {
    const parsed: Record<string, number | null> = {}
    for (const q of QUOTAS) {
      const raw = String(quotas[q.code] ?? '').trim()
      parsed[q.code] = raw === '' ? null : Number(raw)
    }
    save.mutate(
      {
        code: plan.code, name, description, modules: codes,
        quotas: parsed, feature_flags: flags, is_active: active,
      },
      {
        onSuccess: () => { notify(`${name} saved — gates updated immediately.`); onSaved() },
        onError: fail,
      },
    )
  }

  return (
    <Panel
      title={name || plan.code}
      subtitle={`${plan.code} · ${codes.length} modules · source: ${plan.source ?? 'builtin'}`}
      actions={
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="caption" color="text.secondary">Active</Typography>
          <Switch size="small" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <Chip size="small" label={active ? 'enabled' : 'paused'} color={active ? 'success' : 'default'} />
        </Stack>
      }
    >
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField label="Plan name" size="small" value={name} onChange={(e) => setName(e.target.value)} sx={{ flex: 1 }} />
          <TextField label="Description" size="small" value={description} onChange={(e) => setDescription(e.target.value)} sx={{ flex: 1.6 }} />
        </Stack>

        <Box>
          <SectionLabel note="modules the plan permits">Modules</SectionLabel>
          <Box sx={{ maxHeight: 250, overflowY: 'auto', pr: 0.5 }}>
            {groups.map((g) => (
              <Box key={g.id} sx={{ mb: 1 }}>
                <Typography variant="caption" color="text.secondary">{g.label}</Typography>
                <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.3}>
                  {g.items.map((m: any) => (
                    <FormControlLabel
                      key={m.code}
                      sx={{ m: 0, mr: 1 }}
                      control={
                        <Checkbox
                          size="small"
                          checked={codes.includes(m.code)}
                          onChange={(e) => setCodes(e.target.checked
                            ? [...codes, m.code]
                            : codes.filter((c) => c !== m.code))}
                        />
                      }
                      label={
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography variant="caption">{m.code}</Typography>
                          <StatusChip status={m.status} />
                        </Stack>
                      }
                    />
                  ))}
                </Stack>
              </Box>
            ))}
          </Box>
        </Box>

        <Divider />

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <Box sx={{ flex: 1 }}>
            <SectionLabel note="blank = unlimited">Resource quotas</SectionLabel>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={2}>
              {QUOTAS.map((q) => (
                <TextField
                  key={q.code}
                  label={q.label}
                  size="small"
                  type="number"
                  value={quotas[q.code] ?? ''}
                  onChange={(e) => setQuotas({ ...quotas, [q.code]: e.target.value })}
                  sx={{ width: 160 }}
                />
              ))}
            </Stack>
          </Box>
          <Box sx={{ flex: 1 }}>
            <SectionLabel note="commercial feature switches">Feature flags</SectionLabel>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={2}>
              {FLAGS.map((f) => (
                <FormControlLabel
                  key={f.code}
                  sx={{ m: 0 }}
                  control={
                    <Switch
                      size="small"
                      checked={!!flags[f.code]}
                      onChange={(e) => setFlags({ ...flags, [f.code]: e.target.checked })}
                    />
                  }
                  label={<Typography variant="caption">{f.label}</Typography>}
                />
              ))}
            </Stack>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1} alignItems="center">
          <Button variant="contained" size="small" disabled={!dirty || save.isPending} onClick={submit}>
            Save plan
          </Button>
          {dirty && <Typography variant="caption" color="text.secondary">Unsaved changes</Typography>}
        </Stack>
      </Stack>
    </Panel>
  )
}

export default function PlanEditorScreen({ notify, fail }: {
  notify: (m: string) => void
  fail: (e: any) => void
}) {
  const plans = usePlatformPlans()
  const catalog = usePlatformCatalog()
  const rows = plans.data?.plans ?? []

  if (plans.isLoading) return <LoadingRows rows={3} columns={5} />
  if (plans.error) return <ErrorState message="Could not load plan definitions." onRetry={() => plans.refetch()} />
  if (!rows.length) return <EmptyState title="No plans" message="The plan catalog is empty." icon="◈" />

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        Plan edits take effect on the next request. Module sets, quotas and feature flags are all
        stored in the database — no code change or redeploy is needed.
      </Typography>
      {catalog.isLoading ? <InlineLoader label="Loading module catalog…" /> : (
        rows.map((plan: any) => (
          <PlanCard
            key={plan.code}
            plan={plan}
            modules={catalog.data ?? []}
            onSaved={() => { void plans.refetch() }}
            notify={notify}
            fail={fail}
          />
        ))
      )}
    </Stack>
  )
}
