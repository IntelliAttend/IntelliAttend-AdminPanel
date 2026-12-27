import { Alert, Box, Button, Stack, Typography } from '@mui/material'

export interface ReadinessStep {
  key: string
  label: string
  passed: boolean
  mandatory: boolean
  detail: string
  remedy?: string
}

/**
 * The go-live checklist, rendered from the lifecycle API's own steps
 * (label/detail/remedy come from the gate, so the UI can never drift from
 * what the server will enforce at activation).
 */
export default function ReadinessPanel({ lifecycle, onSeed, seeding }: {
  lifecycle: any
  onSeed?: () => void
  seeding?: boolean
}) {
  const steps: ReadinessStep[] = lifecycle?.steps ?? []
  const blockers: string[] = lifecycle?.blockers ?? []
  if (!steps.length) {
    return (
      <Alert severity="info">
        {lifecycle?.summary ?? 'Load the tenant lifecycle to see readiness.'}
      </Alert>
    )
  }
  // G-02: academic starter seeding is never required for activation; the
  // institution admin completes real structure/timetable after go-live.
  const showSeed = false
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
        <Typography variant="subtitle2">
          {lifecycle?.summary ?? (blockers.length ? `${blockers.length} step(s) still block go-live` : 'Ready to go live')}
        </Typography>
        {showSeed && (
          <Button size="small" variant="outlined" disabled={seeding} onClick={onSeed}>
            {seeding ? 'Seeding…' : 'Seed starter structure'}
          </Button>
        )}
      </Stack>
      <Stack spacing={0.4} sx={{ mt: 1 }}>
        {steps.map((s) => (
          <Typography key={s.key} variant="body2">
            {s.passed ? '✅' : '❌'} <strong>{s.label}</strong>
            {!s.passed && (
              <Typography component="span" variant="body2" color="text.secondary">
                {' '}— {s.detail}{s.remedy ? ` ${s.remedy}` : ''}
              </Typography>
            )}
          </Typography>
        ))}
      </Stack>
      {showSeed && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
          Starter seeding creates a labelled department/program/section, a draft term and a template
          timetable slot for the tenant to review and edit. People (faculty/student) are never fabricated —
          the school adds its first real accounts after handover.
        </Typography>
      )}
    </Box>
  )
}
