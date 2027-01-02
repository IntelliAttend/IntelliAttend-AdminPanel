/** Step 1 — institution type & kind. Choosing this builds the rest of the setup flow. */
import { useState } from 'react'
import { Alert, Button, Chip, FormControl, Grid, InputLabel, MenuItem, Select, Stack, Typography } from '@mui/material'
import { PageHeader, Panel } from '@features/platform/ui'
import { useOnboardingSummary, useSettings, useSetupFlow, useUpdateInstitutionIdentity } from '@hooks/useApi'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  ARCHETYPE_LABELS, DEFAULTS_BY_TYPE, SUBTYPE_LABELS, SUBTYPE_OPTIONS_BY_TYPE, TYPE_LABELS,
} from '../constants'

export default function TypeKindStep() {
  const { data: onboarding } = useOnboardingSummary()
  const { data: settings } = useSettings()
  const { refetch: refetchFlow } = useSetupFlow()
  const updateIdentity = useUpdateInstitutionIdentity()
  const identity = (onboarding ?? {}) as Record<string, any>
  const typeLocked = String(identity.status ?? '').toLowerCase() === 'active'
  const [chosenType, setChosenType] = useState(String(identity.institution_type || 'k12'))
  const [chosenSubtype, setChosenSubtype] = useState(String(settings?.institution_subtype ?? ''))
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    setNotice(null)
    setError(null)
    try {
      await updateIdentity.mutateAsync({
        institution_type: typeLocked ? String(identity.institution_type || chosenType) : chosenType,
        institution_subtype: chosenSubtype || null,
      })
      await refetchFlow()
      setNotice('Institution type and kind saved. Your setup steps have been refreshed.')
    } catch (e: unknown) {
      setError(apiErrorDetail(e, 'Could not save institution type.'))
    }
  }

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Institution type & kind"
        subtitle="Step 1 — choose what you are. The steps that follow are built from this choice."
        breadcrumb="Setup / Institution type & kind"
      />
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Panel title="Which institution are you?" subtitle="Legal identity facts locked at onboarding stay read-only.">
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Institution type</InputLabel>
              <Select label="Institution type" value={chosenType} disabled={typeLocked} onChange={(e) => {
                setChosenType(e.target.value)
                setChosenSubtype('')
              }}>
                <MenuItem value="k12">School</MenuItem>
                <MenuItem value="college">College</MenuItem>
                <MenuItem value="university">University</MenuItem>
                <MenuItem value="coaching">Coaching / training</MenuItem>
              </Select>
            </FormControl>
            {typeLocked && (
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                Institution type is locked once the unit is active.
              </Typography>
            )}
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Kind of {TYPE_LABELS[chosenType]?.toLowerCase() || 'institution'}</InputLabel>
              <Select label={`Kind of ${TYPE_LABELS[chosenType]?.toLowerCase() || 'institution'}`}
                value={chosenSubtype} onChange={(e) => setChosenSubtype(e.target.value)}>
                {(SUBTYPE_OPTIONS_BY_TYPE[chosenType] || []).map((code) => (
                  <MenuItem key={code} value={code}>{SUBTYPE_LABELS[code] || code}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }} sx={{ display: 'flex', alignItems: 'center' }}>
            <Button size="small" variant="contained" disabled={updateIdentity.isPending || !chosenSubtype} onClick={() => void save()}>
              Save institution type
            </Button>
          </Grid>
          <Grid size={{ xs: 12 }}>
            <Alert severity="info" variant="outlined">
              Defaults for a {TYPE_LABELS[chosenType]?.toLowerCase() || 'institution'}:{' '}
              <strong>{DEFAULTS_BY_TYPE[chosenType]?.terms}</strong> · {DEFAULTS_BY_TYPE[chosenType]?.levels} · admission types: {DEFAULTS_BY_TYPE[chosenType]?.admission}
            </Alert>
          </Grid>
        </Grid>
      </Panel>
      <Panel title="Your provisioned identity" subtitle="Read-only facts from your onboarding snapshot.">
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Chip size="small" color="primary" variant="outlined" label={TYPE_LABELS[String(identity.institution_type ?? '')] || 'Not set'} />
          <Chip size="small" variant="outlined" label={ARCHETYPE_LABELS[String(settings?.tenant_archetype ?? '')] || String(settings?.tenant_archetype ?? 'No archetype')} />
        </Stack>
        <Typography variant="body2" fontWeight={700} sx={{ mt: 1.5 }}>
          {String(identity.display_name || identity.name || '—')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Legal name: {String(identity.legal_name || '—')}
        </Typography>
      </Panel>
    </Stack>
  )
}
