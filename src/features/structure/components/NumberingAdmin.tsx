/**
 * NumberingAdmin — administer one document numbering series.
 *
 * Schools arrive with an existing register (last admission was e.g.
 * ADM-2026-0412): set the format + starting number here and the series
 * continues seamlessly. Professional guardrails mirror the backend:
 * format locks after first issue, next number only rises (or is set
 * before first issue), tokens {FY} {YYYY} {YY} {CAMPUS} expand in
 * prefix/suffix, and school-facing numbers respect the UDISE+ 25-char
 * alphanumeric/`/`-` rule (validated server-side with readable errors).
 */
import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Chip, Grid, MenuItem, TextField, Typography,
} from '@mui/material'
import { Panel } from '@features/platform/ui'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import apiClient from '@config/apiClient'
import { useSections } from '@hooks/useApi'
import { useCampuses } from '../api/useStructure'

interface SeriesState {
  series_key: string
  scope_chain: string
  fiscal_key: string
  prefix: string
  suffix: string
  padding: number
  next_value: number
  last_issued_value: number | null
  is_active: boolean
  preview_next: string
  format_locked: boolean
}

const SERIES_OPTIONS = [
  { value: 'application', label: 'Application numbers' },
  { value: 'admission', label: 'Admission numbers' },
  { value: 'receipt', label: 'Fee receipt numbers' },
  { value: 'certificate', label: 'Certificate numbers' },
  { value: 'roll', label: 'Roll numbers (per section)' },
]

function currentFiscalLabel(startMonth: number): string {
  const now = new Date()
  const startYear = now.getMonth() + 1 >= startMonth ? now.getFullYear() : now.getFullYear() - 1
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`
}

export default function NumberingAdmin({ fiscalStartMonth = 7 }: { fiscalStartMonth?: number }) {
  const { data: campuses = [] } = useCampuses()
  const { data: sections = [] } = useSections()
  const [seriesKey, setSeriesKey] = useState('admission')
  const [scopeChain, setScopeChain] = useState('institution')
  const [fiscalKey, setFiscalKey] = useState('')
  const [fiscalTouched, setFiscalTouched] = useState(false)
  const [prefix, setPrefix] = useState('ADM-')
  const [suffix, setSuffix] = useState('')
  const [padding, setPadding] = useState('6')
  const [nextValue, setNextValue] = useState('1')
  const [state, setState] = useState<SeriesState | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!fiscalTouched && seriesKey !== 'roll') setFiscalKey(currentFiscalLabel(fiscalStartMonth))
  }, [fiscalStartMonth, fiscalTouched, seriesKey])

  // Roll numbers are section-scoped and restart with the section's academic year.
  useEffect(() => {
    if (seriesKey !== 'roll' || fiscalTouched) return
    const match = sections.find((s) => scopeChain === `section:${s.id}`)
    if (match) setFiscalKey(match.academic_year)
  }, [seriesKey, scopeChain, sections, fiscalTouched])

  const onSeriesChange = (key: string) => {
    setSeriesKey(key)
    setFiscalTouched(false)
    setState(null)
    setNotice(null)
    setError(null)
    if (key === 'roll') {
      const first = sections[0]
      setScopeChain(first ? `section:${first.id}` : 'institution')
      setPrefix('ROLL-')
      setSuffix('')
      setFiscalKey(first?.academic_year ?? '')
    } else {
      setScopeChain('institution')
      setPrefix(
        key === 'admission' ? 'ADM-' : key === 'application' ? 'APP-'
          : key === 'receipt' ? 'RCPT-' : 'CERT-',
      )
      setSuffix('')
    }
  }

  const load = async () => {
    setError(null)
    setNotice(null)
    try {
      const { data } = await apiClient.get(`/api/v1/documents/series/${seriesKey}`, {
        params: { scope_chain: scopeChain, fiscal_key: fiscalKey },
      })
      const s = data as SeriesState
      setState(s)
      setPrefix(s.prefix)
      setSuffix(s.suffix)
      setPadding(String(s.padding))
      setNextValue(String(s.next_value))
    } catch (e: unknown) {
      setState(null)
      setNotice('No series configured yet for this scope — set the format and starting number below to create it.')
      void e
    }
  }

  useEffect(() => {
    if (fiscalKey) void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesKey, scopeChain, fiscalKey])

  const save = async () => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const { data } = await apiClient.post(`/api/v1/documents/series/${seriesKey}/configure`, {
        scope_chain: scopeChain,
        fiscal_key: fiscalKey,
        prefix,
        suffix,
        padding: Number(padding) || 6,
        next_value: Number(nextValue) || 1,
      })
      const s = data as SeriesState
      setState(s)
      setPadding(String(s.padding))
      setNextValue(String(s.next_value))
      setNotice(`Series saved. Next number will be ${s.preview_next}.`)
    } catch (e: unknown) {
      setError(apiErrorDetail(e, 'Could not save the numbering series.'))
    } finally {
      setBusy(false)
    }
  }

  const formatLocked = Boolean(state?.format_locked)

  return (
    <Panel
      title="Numbering series"
      subtitle="Application, admission, receipt, certificate and per-section roll numbers. Roll numbers are proposals: a person confirms or edits the suggested value at enrolment. Set the starting number to continue a previous register — format locks after first issue."
    >
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="info" sx={{ mb: 2 }}>{notice}</Alert>}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField select fullWidth size="small" label="Series" value={seriesKey} onChange={(e) => onSeriesChange(e.target.value)}>
            {SERIES_OPTIONS.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            select fullWidth size="small" label="Scope" value={scopeChain}
            onChange={(e) => {
              setScopeChain(e.target.value)
              if (seriesKey === 'roll') {
                setFiscalTouched(false)
                const match = sections.find((s) => `section:${s.id}` === e.target.value)
                if (match) setFiscalKey(match.academic_year)
              }
            }}
            helperText={seriesKey === 'roll' ? 'Roll series belong to one section.' : undefined}
          >
            {seriesKey === 'roll' ? (
              sections.length ? sections.map((s) => (
                <MenuItem key={s.id} value={`section:${s.id}`}>
                  {s.name} · {s.academic_year}
                </MenuItem>
              )) : <MenuItem value="institution">Create a section first</MenuItem>
            ) : (
              <>
                <MenuItem value="institution">Whole institution</MenuItem>
                {campuses.map((c) => (
                  <MenuItem key={c.id} value={`campus:${c.id}`}>{c.name || c.code}</MenuItem>
                ))}
              </>
            )}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            fullWidth size="small" label="Fiscal year"
            value={fiscalKey}
            onChange={(e) => { setFiscalTouched(true); setFiscalKey(e.target.value) }}
            helperText="e.g. 2026-27"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            fullWidth size="small" label="Next number (starting point)"
            type="number"
            value={nextValue}
            onChange={(e) => setNextValue(e.target.value)}
            helperText={formatLocked ? 'Raise-only once issuing has started.' : 'Set before first issue to continue a previous register.'}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth size="small" label="Prefix"
            value={prefix}
            disabled={formatLocked}
            onChange={(e) => setPrefix(e.target.value)}
            helperText="Tokens: {FY} {YYYY} {YY} {CAMPUS}"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth size="small" label="Suffix"
            value={suffix}
            disabled={formatLocked}
            onChange={(e) => setSuffix(e.target.value)}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            fullWidth size="small" label="Number padding (digits)"
            type="number"
            value={padding}
            disabled={formatLocked}
            onChange={(e) => setPadding(e.target.value)}
          />
        </Grid>
      </Grid>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 2, flexWrap: 'wrap' }}>
        <Button variant="contained" disabled={busy || !fiscalKey.trim()} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save numbering'}
        </Button>
        {state && (
          <>
            <Chip label={`Next: ${state.preview_next}`} sx={{ fontFamily: 'monospace' }} color="success" variant="outlined" />
            <Chip
              label={formatLocked ? `Format locked · last issued ${state.last_issued_value ?? '—'}` : 'Format editable until first issue'}
              color={formatLocked ? 'warning' : 'default'}
              variant="outlined"
              size="small"
            />
          </>
        )}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
        Example government-style format: prefix <code>ADM-{'{FY}'}-</code> with padding 4 and start 412 issues
        ADM-2026-27-0412. School numbers must stay within 25 characters using letters, digits, “/” and “-” (UDISE+ rule).
        {' '}Roll series are scoped per section and keyed to that section&apos;s academic year; the enrol dialog shows the
        suggestion for a person to confirm before a student is created.
      </Typography>
    </Panel>
  )
}
