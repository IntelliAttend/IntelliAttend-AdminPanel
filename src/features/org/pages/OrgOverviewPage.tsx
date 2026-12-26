/** Group Executive "One View" — read-only rollups across the organization. */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Box, Button, Card, CardContent, Chip, Divider, FormControlLabel,
  Stack, Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import {
  useOrgAdmissions, useOrgCostAllocations, useOrgFinance, useOrgSummary,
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

  const loading = summary.isLoading || finance.isLoading
  const error = summary.error || finance.error || admissions.error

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
          <Button size="small"
            onClick={() => { void summary.refetch(); void finance.refetch(); void admissions.refetch(); void rules.refetch() }}>
            Refresh
          </Button>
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
        <Kpi label="Net Surplus (after unallocated)" value={money(finance.data?.org_totals.net_surplus)} />
        <Kpi label="Admissions" value={summary.data?.totals.admissions_total ?? 0} />
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Wing Comparison" />
        <Tab label="Wing-wise P&L & Overhead" />
        <Tab label={`Cost Allocation Rules (${rules.data?.length ?? 0})`} />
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
              <Typography variant="body2">Org Net (after unallocated central): <b>{money(finance.data?.org_totals.net_surplus)}</b></Typography>
              <Typography variant="body2">Unallocated Central Overhead: <b>{money(finance.data?.org_totals.unallocated_central_expense)}</b></Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Reconciliation: SUM(unit net surplus) − unallocated central overhead = org net surplus.
            </Typography>
          </CardContent>
        </Card>
      )}

      {tab === 2 && (
        <Card variant="outlined">
          <CardContent>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Active Cost Allocation Rules</Typography>
            {(rules.data ?? []).length === 0
              ? <Typography variant="body2" color="text.secondary">No cost allocation rules configured yet.</Typography>
              : (rules.data ?? []).map((r) => (
                <Typography key={r.id} variant="body2" sx={{ py: 0.5 }}>
                  {r.source_institution_id} → {r.target_institution_id} · {r.cost_category} · {r.allocation_method}
                  {r.weight_percent != null ? ` (${r.weight_percent}%)` : ''} · {r.is_active ? 'active' : 'inactive'}
                </Typography>
              ))}
          </CardContent>
        </Card>
      )}
    </Box>
  )
}
