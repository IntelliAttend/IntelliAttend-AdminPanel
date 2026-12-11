/**
 * SetupGuide — the dedicated info box shown wherever a feature needs
 * institutional setup that does not exist yet.
 *
 * Lists the required chain in dependency order: completed steps tick off
 * with their live counts, the first missing step(s) link straight to the
 * exact setup screen (`?tab=` deep link). When the chain completes the box
 * disappears — the loop closes itself because creating the missing item
 * invalidates the same queries this reads.
 */
import { Box, Button, Card, Chip, Stack, Typography } from '@mui/material'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { SETUP_CHAIN, useInstitutionSetup, type SetupStepKey } from '../api/useInstitutionSetup'

interface Props {
  /** Steps that must exist before this screen's work can be done. */
  required: SetupStepKey[]
  /** One sentence on why, in this context. */
  contextLine?: string
}

export default function SetupGuide({ required, contextLine }: Props) {
  const navigate = useNavigate()
  const { byKey, loading } = useInstitutionSetup()
  if (loading) return null

  const relevant = SETUP_CHAIN.flatMap((key) => (required.includes(key) ? [byKey[key]] : []))
  const missing = relevant.filter((s) => s.count === 0)
  if (missing.length === 0) return null

  return (
    <Card variant="outlined" sx={{ p: 2, mb: 2, borderColor: 'warning.main' }}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} alignItems="center">
          <AlertTriangle size={18} color="var(--mui-palette-warning-main, #ed6c02)" />
          <Typography variant="subtitle2" fontWeight={700}>
            Set up {missing.map((s) => s.label).join(', ')} first
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {contextLine ?? 'Complete these steps in order — each one needs the one before it. When you return, this box will update.'}
        </Typography>
        {relevant.map((step, i) => (
          <Stack key={step.key} direction="row" alignItems="center" spacing={1.5}>
            <Box
              sx={{
                width: 26, height: 26, flexShrink: 0, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                ...(step.count > 0
                  ? { bgcolor: 'success.light', color: 'success.contrastText' }
                  : { bgcolor: 'warning.light', color: 'warning.contrastText' }),
              }}
            >
              {step.count > 0 ? <CheckCircle2 size={15} /> : <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>}
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2" fontWeight={600}>{step.label}</Typography>
              <Typography variant="caption" color="text.secondary">{step.detail}</Typography>
            </Box>
            {step.count > 0 ? (
              <Chip size="small" color="success" variant="outlined" label={`${step.count} set up`} />
            ) : (
              <Button size="small" variant="outlined" color="warning" onClick={() => navigate(step.href)}>Set up</Button>
            )}
          </Stack>
        ))}
      </Stack>
    </Card>
  )
}
