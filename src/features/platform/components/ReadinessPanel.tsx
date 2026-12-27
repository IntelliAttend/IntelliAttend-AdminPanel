import { Alert, Box, Stack, Typography } from '@mui/material'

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
export default function ReadinessPanel({ lifecycle }: { lifecycle: any }) {
  const steps: ReadinessStep[] = lifecycle?.steps ?? []
  const blockers: string[] = lifecycle?.blockers ?? []
  if (!steps.length) {
    return (
      <Alert severity="info">
        {lifecycle?.summary ?? 'Load the tenant lifecycle to see readiness.'}
      </Alert>
    )
  }
  return (
    <Box>
      <Typography variant="subtitle2">
        {lifecycle?.summary ?? (blockers.length ? `${blockers.length} step(s) still block go-live` : 'Ready to go live')}
      </Typography>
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
    </Box>
  )
}
