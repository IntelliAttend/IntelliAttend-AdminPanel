/**
 * Document Series — the numbering desk.
 *
 * Inspect a series, preview its watermark, and issue the next number.
 * Allocation is atomic and row-locked on the server; a rolled-back
 * transaction returns the number to the pool.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Snackbar, Stack, TextField, Typography,
} from '@mui/material'
import { EmptyState, PageHeader, Panel, StatCard } from '@features/platform/ui'
import { useEnsureSeries, useSeriesState, useTakeNumber } from '../api/useDocuments'
import type { AllocatedNumber } from '@features/workflow/types'

const when = (v: string | null) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString()
}

export default function DocumentSeries() {
  const [seriesKey, setSeriesKey] = useState('admission')
  const [scopeChain, setScopeChain] = useState('default')
  const [fiscalKey, setFiscalKey] = useState('')
  const [issued, setIssued] = useState<AllocatedNumber | null>(null)
  const [error, setError] = useState('')

  const query = { seriesKey, scopeChain, fiscalKey }
  const state = useSeriesState(query)
  const take = useTakeNumber()
  const ensure = useEnsureSeries()

  const allocate = async () => {
    setError('')
    try {
      const result = await take.mutateAsync({
        series_key: seriesKey,
        scope_chain: scopeChain,
        fiscal_key: fiscalKey,
      })
      setIssued(result)
      await state.refetch()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not allocate a number.')
    }
  }

  const create = async () => {
    setError('')
    try {
      await ensure.mutateAsync({
        series_key: seriesKey,
        scope_chain: scopeChain,
        fiscal_key: fiscalKey,
        prefix: `${seriesKey.slice(0, 3).toUpperCase()}-`,
        suffix: '',
        padding: 6,
      })
      await state.refetch()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the series.')
    }
  }

  return (
    <Box>
      <PageHeader
        title="Document Series"
        subtitle="Gapless numbering for admission, receipt, invoice and certificate documents. Scope by campus and fiscal year."
        breadcrumb="Academic / Documents"
      />

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <TextField label="Series key" value={seriesKey} onChange={(e) => setSeriesKey(e.target.value)} size="small" sx={{ minWidth: 200 }} />
        <TextField label="Scope chain" value={scopeChain} onChange={(e) => setScopeChain(e.target.value)} size="small" sx={{ minWidth: 200 }} helperText="e.g. campus:C1" />
        <TextField label="Fiscal key" value={fiscalKey} onChange={(e) => setFiscalKey(e.target.value)} size="small" sx={{ minWidth: 160 }} helperText="e.g. 2026-27" />
      </Stack>

      <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
        <Button variant="contained" onClick={() => void allocate()} disabled={take.isPending || !seriesKey}>
          {take.isPending ? 'Allocating…' : 'Issue next number'}
        </Button>
        <Button variant="outlined" onClick={() => void create()} disabled={ensure.isPending || !seriesKey}>
          Ensure series
        </Button>
      </Box>

      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

      {state.isPending && (
        <Box sx={{ mt: 3 }}><Panel title="Series state"><Typography variant="body2" color="text.secondary">Loading…</Typography></Panel></Box>
      )}
      {state.isError && (
        <Box sx={{ mt: 3 }}>
          <Panel title="Series state">
            <EmptyState
              title="No such series"
              message="This series has not been created for the selected scope yet. Use “Ensure series” to create it."
            />
          </Panel>
        </Box>
      )}
      {state.data && (
        <Box sx={{ mt: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
            <StatCard label="Next value" value={state.data.next_value} hint="The next number to hand out." />
            <StatCard label="Last issued" value={state.data.last_issued_value ?? '—'} hint="Watermark of the last value." />
            <StatCard label="Rendered" value={issued?.number ?? '—'} hint="Last number issued in this session." />
          </Stack>
          <Panel title="Series detail">
            <TableLike rows={[
              ['Series key', state.data.series_key],
              ['Scope chain', state.data.scope_chain],
              ['Fiscal key', state.data.fiscal_key || '—'],
              ['Format', `${state.data.prefix}{n:${state.data.padding}}${state.data.suffix}`],
              ['Active', state.data.is_active ? 'Yes' : 'No'],
              ['Last issued at', when(state.data.last_issued_at)],
            ]} />
          </Panel>
        </Box>
      )}

      <Snackbar
        open={Boolean(issued)}
        autoHideDuration={6000}
        onClose={() => setIssued(null)}
        message={`Issued ${issued?.number ?? ''}`}
      />
    </Box>
  )
}

function TableLike({ rows }: { rows: Array<[string, string]> }) {
  return (
    <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />}>
      {rows.map(([label, value]) => (
        <Stack key={label} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 1 }}>
          <Typography variant="body2" color="text.secondary">{label}</Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="body2" fontWeight={600}>{value}</Typography>
            {label === 'Active' && <Chip size="small" color="success" variant="outlined" label={value} />}
          </Stack>
        </Stack>
      ))}
    </Stack>
  )
}
