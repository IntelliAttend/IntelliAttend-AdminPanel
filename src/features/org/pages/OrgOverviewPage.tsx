/** Group Executive "One View" — read-only rollups across the organization. */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Box, Button, Card, CardContent, Chip, Divider, FormControlLabel, MenuItem,
  Stack, Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import apiClient from '@config/apiClient'
import {
  useOrgAdmissions, useOrgCostAllocations, useOrgFinance, useOrgSettlements,
  useOrgSharedServices, useOrgSummary,
} from '@hooks/useOrgOverview'
import { clearActiveScope } from '@config/scope'
import { setActiveInstitution } from '@config/institution'

const money = (v: number | undefined) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v ?? 0)

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <Card variant="outlined" sx={{ minWidth: 160, flex: 1 }}>
      <CardContent sx={{ py: 1.5, px: 2 }}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography variant="h6" fontWeight={700}>{value}</Typography>
      </CardContent>
    </Card>
  )
}

export default function OrgOverviewPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: me } = useMeContext()
  const orgRole = me?.organization?.org_role ?? null
  const canOpenUnits = orgRole === 'org_owner' || orgRole === 'org_admin'
  const today = new Date().toISOString().slice(0, 10)
  const firstOfMonth = `${today.slice(0, 7)}-01`
  const [from, setFrom] = useState(firstOfMonth)
  const [to, setTo] = useState(today)
  const [tab, setTab] = useState(0)
  const [showCentral, setShowCentral] = useState(true)

  const summary = useOrgSummary(from, to)
  const finance = useOrgFinance(from, to)
  const admissions = useOrgAdmissions(from, to)
  const rules = useOrgCostAllocations()
  const shared = useOrgSharedServices()
  const settlements = useOrgSettlements(from, to)
  const [linkForm, setLinkForm] = useState({ provider: '', consumer: '', domain: 'transport', billing: 'wing_collected' })
  const [ruleForm, setRuleForm] = useState({ source: '', target: '', method: 'equal_split', weight: '' })
  const [transferForm, setTransferForm] = useState({ from_unit: '', to_unit: '', domain: 'hostel', amount: '' })
  const refreshAll = () => {
    void summary.refetch(); void finance.refetch(); void admissions.refetch()
    void rules.refetch(); void shared.refetch(); void settlements.refetch()
  }
  const post = async (url: string, body: Record<string, unknown>) => {
    await apiClient.post(url, body)
    refreshAll()
  }
  const patch = async (url: string, body: Record<string, unknown>) => {
    await apiClient.patch(url, body)
    refreshAll()
  }

  const units = useMemo(
    () => (summary.data?.units ?? []).filter((u) => showCentral || u.unit_type === 'academic'),
    [summary.data?.units, showCentral],
  )
  const financeByUnit = useMemo(
    () => Object.fromEntries((finance.data?.units ?? []).map((u) => [u.id, u])),
    [finance.data?.units],
  )
  const admissionsByUnit = useMemo(
    () => Object.fromEntries((admissions.data?.units ?? []).map((u) => [u.id, u])),
    [admissions.data?.units],
  )

  const openUnit = (institutionId: string) => {
    setActiveInstitution(institutionId)
    clearActiveScope()
    queryClient.clear()
    navigate('/dashboard/academic')
  }

  const loading = summary.isLoading || finance.isLoading || shared.isLoading || settlements.isLoading
  const error = summary.error || finance.error || admissions.error || shared.error || settlements.error

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1400, mx: 'auto' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Group Overview</Typography>
          <Typography variant="body2" color="text.secondary">
            {me?.organization?.name ?? 'Organization'} · {orgRole ?? 'org_member'} · read-only consolidated view
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <TextField size="small" type="date" label="From" value={from}
            onChange={(e) => setFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField size="small" type="date" label="To" value={to}
            onChange={(e) => setTo(e.target.value)} InputLabelProps={{ shrink: true }} />
          <Button size="small" onClick={refreshAll}>Refresh</Button>
        </Stack>
      </Stack>

      {(loading || error) && (
        <Typography variant="body2" color={error ? 'error' : 'text.secondary'} sx={{ mb: 2 }}>
          {error ? 'Could not load group overview.' : 'Loading group overview…'}
        </Typography>
      )}

      <Stack direction="row" spacing={1.5} sx={{ mb: 3, flexWrap: 'wrap' }}>
        <Kpi label="Total Students" value={summary.data?.totals.active_students ?? 0} />
        <Kpi label="Total Staff" value={summary.data?.totals.active_employees ?? 0} />
        <Kpi label="Combined Revenue" value={money(summary.data?.totals.direct_revenue)} />
        <Kpi label="Direct + Central Expenses" value={money(finance.data?.org_totals.direct_expense)} />
        <Kpi label="Net Surplus" value={money(finance.data?.org_totals.net_surplus)} />
        <Kpi label="Admissions" value={summary.data?.totals.admissions_total ?? 0} />
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Wing Comparison" />
        <Tab label="Wing-wise P&L & Overhead" />
        <Tab label={`Cost Allocation Rules (${rules.data?.length ?? 0})`} />
        <Tab label="Shared Services & Settlements" />
      </Tabs>

      {tab === 0 && (
        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" fontWeight={700}>Wing-by-Wing Comparison</Typography>
              <FormControlLabel control={<Switch size="small" checked={showCentral}
                onChange={(e) => setShowCentral(e.target.checked)} />} label="Show Central unit" />
            </Stack>
            <Divider sx={{ mb: 1 }} />
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    {['Unit', 'Type', 'Students', 'Staff', 'Attendance', 'Revenue', 'Expenses', 'Admissions', ''].map((h) => (
                      <th key={h} style={{ textAlign: 'left', padding: '8px 6px', borderBottom: '1px solid #ddd' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {units.map((u) => (
                    <tr key={u.id}>
                      <td style={{ padding: '8px 6px', fontWeight: 600 }}>{u.name}</td>
                      <td><Chip size="small" label={u.unit_type === 'central' ? 'Central' : 'Academic'}
                        color={u.unit_type === 'central' ? 'secondary' : 'primary'} variant="outlined" /></td>
                      <td>{u.active_students}</td>
                      <td>{u.active_employees}</td>
                      <td>{u.attendance_percent === null ? '—' : `${u.attendance_percent}%`}</td>
                      <td>{money(u.direct_revenue)}</td>
                      <td>{money(u.direct_expense)}</td>
                      <td>{admissionsByUnit[u.id]?.admissions_total ?? u.admissions_total}</td>
                      <td>
                        {canOpenUnits && (
                          <Button size="small" onClick={() => openUnit(u.id)}>Open Unit →</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
          </CardContent>
        </Card>
      )}

      {tab === 1 && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Wing-wise P&L & Central Overhead Allocation</Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr>
                    {['Unit', 'Type', 'Direct Revenue', 'Direct Expense', 'Overhead In', 'Overhead Out', 'Net Surplus', ''].map((h) => (
                      <th key={h} style={{ textAlign: 'left', padding: '8px 6px', borderBottom: '1px solid #ddd' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {units.map((u) => {
                    const f = financeByUnit[u.id]
                    return (
                      <tr key={u.id}>
                        <td style={{ padding: '8px 6px', fontWeight: 600 }}>{u.name}</td>
                        <td><Chip size="small" label={u.unit_type === 'central' ? 'Central' : 'Academic'}
                          color={u.unit_type === 'central' ? 'secondary' : 'primary'} variant="outlined" /></td>
                        <td>{money(f?.direct_revenue)}</td>
                        <td>{money(f?.direct_expense)}</td>
                        <td>{money(f?.allocated_overhead_in)}</td>
                        <td>{money(f?.allocated_overhead_out)}</td>
                        <td style={{ fontWeight: 700 }}>{money(f?.net_surplus)}</td>
                        <td>{canOpenUnits && <Button size="small" onClick={() => openUnit(u.id)}>Open</Button>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </Box>
            <Divider sx={{ my: 2 }} />
            <Stack direction="row" spacing={3} flexWrap="wrap">
              <Typography variant="body2">Org Revenue: <b>{money(finance.data?.org_totals.direct_revenue)}</b></Typography>
              <Typography variant="body2">Org Net Surplus: <b>{money(finance.data?.org_totals.net_surplus)}</b></Typography>
              <Typography variant="body2">Unallocated Central Overhead: <b>{money(finance.data?.org_totals.unallocated_central_expense)}</b></Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Reconciliation: SUM(unit net surplus) = org revenue − org expense = org net surplus. Unallocated central overhead is shown separately as a KPI.
            </Typography>
          </CardContent>
        </Card>
      )}

      {tab === 2 && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Cost Allocation Rules</Typography>
            {(rules.data ?? []).length === 0
              ? <Typography variant="body2" color="text.secondary">No cost allocation rules configured yet.</Typography>
              : (rules.data ?? []).map((r) => (
                <Stack key={r.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                  <Typography variant="body2">
                    {r.source_institution_id} → {r.target_institution_id} · {r.cost_category} · {r.allocation_method}
                    {r.weight_percent != null ? ` (${r.weight_percent}%)` : ''} · {r.is_active ? 'active' : 'inactive'}
                  </Typography>
                  {canOpenUnits && r.is_active && (
                    <Button size="small" onClick={() => void patch(`/api/v1/org/cost-allocations/${r.id}`, { is_active: false })}>
                      Deactivate
                    </Button>
                  )}
                </Stack>
              ))}
            {canOpenUnits && (
              <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 2, alignItems: 'center' }}>
                <TextField size="small" label="Source unit" value={ruleForm.source}
                  onChange={(e) => setRuleForm({ ...ruleForm, source: e.target.value })} />
                <TextField size="small" label="Target unit" value={ruleForm.target}
                  onChange={(e) => setRuleForm({ ...ruleForm, target: e.target.value })} />
                <TextField select size="small" label="Method" value={ruleForm.method}
                  onChange={(e) => setRuleForm({ ...ruleForm, method: e.target.value })}>
                  {['equal_split', 'headcount_proportional', 'fixed_percent'].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                </TextField>
                {ruleForm.method === 'fixed_percent' && (
                  <TextField size="small" label="Weight %" value={ruleForm.weight}
                    onChange={(e) => setRuleForm({ ...ruleForm, weight: e.target.value })} />
                )}
                <Button size="small" variant="contained" disabled={!ruleForm.source || !ruleForm.target}
                  onClick={() => void post('/api/v1/org/cost-allocations', {
                    source_institution_id: ruleForm.source, target_institution_id: ruleForm.target,
                    allocation_method: ruleForm.method,
                    weight_percent: ruleForm.method === 'fixed_percent' ? Number(ruleForm.weight) : null,
                    effective_from: from,
                  })}>Add Rule</Button>
              </Stack>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 3 && (
        <Stack spacing={2}>
          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Provider → Consumer Shared Services</Typography>
              {(shared.data ?? []).length === 0
                ? <Typography variant="body2" color="text.secondary">No shared-service links configured yet.</Typography>
                : (shared.data ?? []).map((l) => (
                  <Stack key={l.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                    <Typography variant="body2">
                      {l.provider_institution_id} → {l.consumer_institution_id} · <b>{l.service_domain}</b> ·
                      {' '}<Chip size="small" label={l.billing_mode} variant="outlined" /> · {l.status}
                    </Typography>
                    {canOpenUnits && l.status === 'active' && (
                      <Button size="small" onClick={() => void patch(`/api/v1/org/shared-services/${l.id}`, { status: 'revoked' })}>
                        Revoke
                      </Button>
                    )}
                  </Stack>
                ))}
              {canOpenUnits && (
                <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 2, alignItems: 'center' }}>
                  <TextField size="small" label="Provider unit" value={linkForm.provider}
                    onChange={(e) => setLinkForm({ ...linkForm, provider: e.target.value })} />
                  <TextField size="small" label="Consumer wing" value={linkForm.consumer}
                    onChange={(e) => setLinkForm({ ...linkForm, consumer: e.target.value })} />
                  <TextField select size="small" label="Service" value={linkForm.domain}
                    onChange={(e) => setLinkForm({ ...linkForm, domain: e.target.value })}>
                    {['transport', 'hostel', 'kitchen', 'stores'].map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                  </TextField>
                  <TextField select size="small" label="Billing" value={linkForm.billing}
                    onChange={(e) => setLinkForm({ ...linkForm, billing: e.target.value })}>
                    {['wing_collected', 'provider_direct'].map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}
                  </TextField>
                  <Button size="small" variant="contained" disabled={!linkForm.provider || !linkForm.consumer}
                    onClick={() => void post('/api/v1/org/shared-services', {
                      provider_institution_id: linkForm.provider,
                      consumer_institution_id: linkForm.consumer,
                      service_domain: linkForm.domain,
                      billing_mode: linkForm.billing,
                    })}>Add Link</Button>
                </Stack>
              )}
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Inter-Unit Settlement Ledger</Typography>
              {(settlements.data?.rows ?? []).length === 0
                ? <Typography variant="body2" color="text.secondary">No inter-unit balances in this window.</Typography>
                : <Box sx={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr>
                        {['Collecting Wing', 'Beneficiary Unit', 'Service', 'Collected', 'Settled', 'Net Payable'].map((h) => (
                          <th key={h} style={{ textAlign: 'left', padding: '8px 6px', borderBottom: '1px solid #ddd' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(settlements.data?.rows ?? []).map((r, idx) => (
                        <tr key={idx}>
                          <td>{r.collecting_institution_id}</td>
                          <td>{r.beneficiary_institution_id}</td>
                          <td>{r.service_domain}</td>
                          <td>{money(r.collected_on_behalf)}</td>
                          <td>{money(r.settled_amount)}</td>
                          <td style={{ fontWeight: 700 }}>{money(r.net_payable_balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>}
              {canOpenUnits && (
                <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 2, alignItems: 'center' }}>
                  <TextField size="small" label="From wing" value={transferForm.from_unit}
                    onChange={(e) => setTransferForm({ ...transferForm, from_unit: e.target.value })} />
                  <TextField size="small" label="To unit" value={transferForm.to_unit}
                    onChange={(e) => setTransferForm({ ...transferForm, to_unit: e.target.value })} />
                  <TextField size="small" label="Service" value={transferForm.domain}
                    onChange={(e) => setTransferForm({ ...transferForm, domain: e.target.value })} />
                  <TextField size="small" label="Amount" value={transferForm.amount}
                    onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} />
                  <Button size="small" variant="contained"
                    disabled={!transferForm.from_unit || !transferForm.to_unit || !transferForm.amount}
                    onClick={() => void post('/api/v1/org/settlement-transfers', {
                      from_institution_id: transferForm.from_unit,
                      to_institution_id: transferForm.to_unit,
                      service_domain: transferForm.domain,
                      amount: Number(transferForm.amount),
                      transfer_date: to,
                    })}>Record Transfer</Button>
                </Stack>
              )}
            </CardContent>
          </Card>
        </Stack>
      )}
    </Box>
  )
}
