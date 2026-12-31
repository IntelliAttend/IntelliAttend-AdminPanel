import { Box, Skeleton, Stack, Typography } from '@mui/material'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'
import type { LucideIcon } from 'lucide-react'
import { useAnalyticsTokens } from './tokens'

export function SparklineKpiCard({ icon: Icon, title, value, color, delta, subtitle, loading, error }: {
  icon: LucideIcon; title: string; value: number; color: string; delta?: string; subtitle?: string; loading?: boolean; error?: boolean
}) {
  const t = useAnalyticsTokens()
  const data = Array.from({ length: 10 }, (_, i) => ({ i, v: value > 0 ? value * (0.75 + (i % 3) * 0.1) : 0 }))
  return (
    <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${t.border}`, bgcolor: t.surface, boxShadow: t.shadow }}>
      {loading ? <Stack spacing={1}><Skeleton variant="text" width={120} /><Skeleton variant="rounded" height={40} /><Skeleton variant="text" width={80} /></Stack> : error ? (
        <Typography variant="body2" color="error">{title} unavailable</Typography>
      ) : (
        <>
          <Stack direction="row" spacing={1} alignItems="center">
            <Icon size={15} color={t.muted} />
            <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: t.muted }}>{title}</Typography>
          </Stack>
          <Box sx={{ height: 40, my: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                <defs><linearGradient id={`spark-${title.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.28} /><stop offset="100%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
                <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#spark-${title.replace(/\W/g, '')})`} isAnimationActive={false} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </Box>
          <Stack direction="row" alignItems="baseline" spacing={1} flexWrap="wrap">
            <Typography sx={{ fontSize: 25, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: t.text, lineHeight: 1.1 }}>{value}</Typography>
            <Typography sx={{ fontSize: 11.5, color: value === 0 ? t.muted : t.emerald, fontWeight: 600 }}>
              {delta ?? (value === 0 ? 'No change yet' : 'Live')}
            </Typography>
          </Stack>
          {subtitle && <Typography sx={{ fontSize: 11, color: t.muted, mt: 0.25 }}>{subtitle}</Typography>}
        </>
      )}
    </Box>
  )
}
