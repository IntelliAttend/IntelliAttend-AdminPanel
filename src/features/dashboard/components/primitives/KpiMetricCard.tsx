import { Skeleton, Stack, Typography } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import { DashboardCard, ProgressBar } from './DashboardCard'

export function KpiMetricCard({ icon, title, value, total, subtitle, scope = 'Institution', badge, tint, loading, error, onRetry }: {
  icon: LucideIcon; title: string; value: number; total?: number; subtitle?: string; scope?: string; badge?: string; tint?: string; loading?: boolean; error?: boolean; onRetry?: () => void
}) {
  if (error) return <DashboardCard icon={icon} title={title} subtitle="Isolated card error" tint="#ef4444" action={onRetry ? <Typography variant="caption" sx={{ cursor: 'pointer' }} onClick={onRetry}>Retry</Typography> : undefined}><Typography variant="body2" color="text.secondary">Could not load this metric.</Typography></DashboardCard>
  return (
    <DashboardCard icon={icon} title={title} subtitle={subtitle} tint={tint} badge={badge ?? scope}>
      {loading ? <Stack spacing={1}><Skeleton variant="text" width={80} height={48} /><Skeleton variant="rounded" height={6} /></Stack> : (
        <>
          <Typography sx={{ fontVariantNumeric: 'tabular-nums', fontSize: '2rem', fontWeight: 700, lineHeight: 1.15 }}>{value}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
            {total !== undefined ? `${title}: ${value} / ${total}` : (value === 0 ? 'No records yet — ready when you are' : 'Live')}
          </Typography>
          <ProgressBar value={value} total={total ?? (value > 0 ? value : 0)} tint={tint} />
        </>
      )}
    </DashboardCard>
  )
}
