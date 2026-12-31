import { Box, Stack, Typography } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import { ACCENT, AMBER, DashboardCard, ProgressBar, SLATE } from './DashboardCard'

export interface ProgressStage { id: string; label: string; count: number; total: number; tint?: string; icon?: LucideIcon }

export function ProgressBreakdownCard({ title, subtitle, stages, loading, onRetry }: {
  title: string; subtitle?: string; stages: ProgressStage[]; loading?: boolean; onRetry?: () => void
}) {
  return (
    <DashboardCard title={title} subtitle={subtitle} tint={ACCENT} badge={`${stages.length} stages`} action={onRetry ? <Typography variant='caption' sx={{ cursor: 'pointer' }} onClick={onRetry}>Retry</Typography> : undefined}>
      {loading ? <Typography variant="body2" color="text.secondary">Loading pipeline…</Typography> : stages.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No pipeline stages available for this workspace.</Typography>
      ) : (
        <Stack spacing={1.75}>
          {stages.map((s) => {
            const pct = s.total > 0 ? Math.round((s.count / s.total) * 100) : 0
            const color = s.count === 0 ? SLATE : (s.tint ?? (pct >= 100 ? ACCENT : AMBER))
            return (
              <Box key={s.id}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.label}</Typography>
                  <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums', color: 'text.secondary' }}>{s.count}/{s.total} · {pct}%</Typography>
                </Stack>
                <ProgressBar value={s.count} total={s.total} tint={color} />
              </Box>
            )
          })}
        </Stack>
      )}
    </DashboardCard>
  )
}
