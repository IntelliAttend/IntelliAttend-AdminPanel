/** Step that opens its own full-featured dedicated screen. */
import { Button, Chip, Stack, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Panel } from '@features/platform/ui'
import type { SetupFlowStep } from '@hooks/useApi'

export default function LinkedScreenStep({ step, route, actionLabel }: {
  step: SetupFlowStep
  route: string
  actionLabel: string
}) {
  const navigate = useNavigate()
  return (
    <Stack spacing={2}>
      <PageHeader title={step.label} subtitle={step.detail} breadcrumb={`Setup / ${step.label}`} />
      <Panel title={step.label} subtitle={step.detail}
        actions={<Button size="small" variant="contained" onClick={() => navigate(route)}>{actionLabel}</Button>}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Chip size="small" color={step.done ? 'success' : 'warning'} variant="outlined"
            label={step.done ? `${step.count ?? 1} set up` : 'Not configured yet'} />
          <Typography variant="body2" color="text.secondary">
            {step.done ? 'Review or add more on the dedicated screen.' : 'Open the dedicated screen to complete this step.'}
          </Typography>
        </Stack>
      </Panel>
    </Stack>
  )
}
