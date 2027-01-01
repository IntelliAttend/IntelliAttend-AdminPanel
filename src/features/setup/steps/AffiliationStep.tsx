/** Affiliation & recognitions — statutory facts locked at onboarding (read-only). */
import { Alert, Chip, Stack, Typography } from '@mui/material'
import { PageHeader, Panel } from '@features/platform/ui'
import { useOnboardingSummary, useSettings } from '@hooks/useApi'

export default function AffiliationStep() {
  const { data: onboarding } = useOnboardingSummary()
  const { data: settings } = useSettings()
  const identity = (onboarding ?? {}) as Record<string, any>
  const codes = (identity.govt_codes ?? {}) as Record<string, any>
  const pending = Array.isArray(identity.pending_exceptions) ? (identity.pending_exceptions as Record<string, any>[]) : []
  const archetype = typeof settings?.tenant_archetype === 'string' ? settings.tenant_archetype : ''
  const pairs: [string, unknown][] = archetype === 'k12_school'
    ? [['UDISE+', codes.udise_plus], ['Board', codes.board_name], ['Board affiliation', codes.board_affiliation_no], ['School code', codes.school_code], ['State recognition', codes.state_recognition_no]]
    : archetype === 'engineering_college' || archetype === 'university'
      ? [['AISHE', codes.aishe_code], ['Regulator', codes.regulatory_body], ['Approval ID', codes.regulatory_approval_id], ['Affiliating university', codes.affiliating_university_code]]
      : archetype === 'coaching_center'
        ? [['Registration authority', identity.registration_authority], ['Registration no.', identity.registration_no]]
        : []

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Affiliation & recognitions"
        subtitle="Statutory codes and recognition facts locked at onboarding. Changes require a platform amendment."
        breadcrumb="Setup / Affiliation & recognitions"
      />
      <Panel title="Registered facts" subtitle="Read-only from your onboarding snapshot.">
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {pairs.filter(([, v]) => Boolean(v)).map(([label, value]) => (
            <Chip key={String(label)} size="small" variant="outlined" label={`${label}: ${String(value)}`} />
          ))}
          {pairs.every(([, v]) => !v) && (
            <Typography variant="body2" color="text.secondary">No affiliation codes recorded for this archetype.</Typography>
          )}
        </Stack>
      </Panel>
      {pending.length > 0 && (
        <Alert severity="warning" variant="outlined">
          {pending.length} statutory code(s) still pending:{' '}
          {pending.map((p) => `${p.field} (expected by ${p.expected_by})`).join(', ')}
        </Alert>
      )}
    </Stack>
  )
}
