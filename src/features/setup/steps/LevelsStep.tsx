/** Levels you serve — UDISE+ school categories or AISHE programme levels. */
import { useState } from 'react'
import { Alert, Button, Checkbox, FormControl, FormControlLabel, FormGroup, Grid, InputLabel, MenuItem, Select, Stack, Typography } from '@mui/material'
import { PageHeader, Panel } from '@features/platform/ui'
import { useOnboardingSummary, useSettings, useUpdateInstitutionIdentity, useUpdateSettings } from '@hooks/useApi'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { BAND_LABELS, BAND_OPTIONS_BY_TYPE, TYPE_LABELS } from '../constants'

export default function LevelsStep() {
  const { data: onboarding } = useOnboardingSummary()
  const { data: settings } = useSettings()
  const updateIdentity = useUpdateInstitutionIdentity()
  const updateSettings = useUpdateSettings()
  const identity = (onboarding ?? {}) as Record<string, any>
  const institutionType = String(identity.institution_type ?? 'k12')
  const [bands, setBands] = useState<string[]>(() =>
    Array.isArray(settings?.institution_bands) ? (settings.institution_bands as string[]) : [],
  )
  const [progressionRule, setProgressionRule] = useState(
    String(settings?.progression_rule || identity.progression_rule || 'annual_grade'),
  )
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const saveBands = async () => {
    setNotice(null); setError(null)
    try {
      await updateIdentity.mutateAsync({ institution_type: institutionType, institution_bands: bands })
      setNotice('Levels you serve saved.')
    } catch (e: unknown) { setError(apiErrorDetail(e, 'Could not save levels.')) }
  }

  const saveProgression = async () => {
    setNotice(null); setError(null)
    try {
      await updateSettings.mutateAsync({ progression_rule: progressionRule })
      setNotice('Progression rule saved.')
    } catch (e: unknown) { setError(apiErrorDetail(e, 'Could not save progression rule.')) }
  }

  const toggle = (code: string, on: boolean) =>
    setBands((prev) => (on ? (prev.includes(code) ? prev : [...prev, code]) : prev.filter((b) => b !== code)))

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Levels you serve"
        subtitle="Step 2 — the exact class ranges or programme levels this institution runs."
        breadcrumb="Setup / Levels you serve"
      />
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Panel
        title={institutionType === 'k12' ? 'School categories you serve' : institutionType === 'coaching' ? 'Programmes you run' : 'Programme levels you run'}
        subtitle={institutionType === 'k12'
          ? 'UDISE+ categories define exact class ranges. Pick all that apply.'
          : 'Pick the levels this institution actually offers.'}
      >
        <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          {(BAND_OPTIONS_BY_TYPE[institutionType] || []).map((code) => (
            <FormControlLabel key={code}
              control={<Checkbox size="small" checked={bands.includes(code)} onChange={(e) => toggle(code, e.target.checked)} />}
              label={<Typography variant="body2">{BAND_LABELS[code] || code}</Typography>}
            />
          ))}
        </FormGroup>
        <Button sx={{ mt: 1 }} size="small" variant="contained"
          disabled={updateIdentity.isPending || bands.length === 0} onClick={() => void saveBands()}>
          Save levels
        </Button>
      </Panel>
      <Panel title="Progression rule" subtitle="How students move from one class or year to the next.">
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Progression rule</InputLabel>
              <Select label="Progression rule" value={progressionRule} onChange={(e) => setProgressionRule(e.target.value)}>
                <MenuItem value="annual_grade">Annual grade (classes)</MenuItem>
                <MenuItem value="credit_based">Credit / semester based</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Button size="small" variant="outlined" disabled={updateSettings.isPending} onClick={() => void saveProgression()}>
              Save progression rule
            </Button>
          </Grid>
        </Grid>
      </Panel>
      <Typography variant="caption" color="text.secondary">
        Institution type: {TYPE_LABELS[institutionType] || institutionType}. Legal identity facts stay read-only.
      </Typography>
    </Stack>
  )
}
