import { Box, Skeleton, Stack, Typography } from '@mui/material'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { MoreVertical } from 'lucide-react'
import { useAnalyticsTokens } from './tokens'

export interface ArcSegment { id: string; label: string; value: number; color: string }

export function SegmentedArcBreakdownCard({ title, segments, loading }: { title: string; segments: ArcSegment[]; loading?: boolean }) {
  const t = useAnalyticsTokens()
  const total = segments.reduce((a, s) => a + s.value, 0)
  const chartData = total > 0 ? segments.filter((s) => s.value > 0) : [{ id: 'empty', label: 'No data', value: 1, color: t.hairline }]
  return (
    <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${t.border}`, bgcolor: t.surface, boxShadow: t.shadow, height: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.text }}>{title}</Typography>
        <MoreVertical size={16} color={t.muted} />
      </Stack>
      {loading ? <Skeleton variant="rounded" height={180} sx={{ mt: 2 }} /> : (
        <>
          <Box sx={{ position: 'relative', height: 180, mt: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chartData} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={56} outerRadius={80} startAngle={210} endAngle={-30} paddingAngle={2} stroke="none" isAnimationActive={false}>
                  {chartData.map((s) => <Cell key={s.id} fill={s.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <Stack alignItems="center" sx={{ position: 'absolute', inset: 0, justifyContent: 'center', pointerEvents: 'none' }}>
              <Typography sx={{ fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: t.text }}>{total}</Typography>
              <Typography sx={{ fontSize: 11, color: t.muted }}>Total</Typography>
            </Stack>
          </Box>
          <Box sx={{ mt: 1, borderTop: `1px solid ${t.hairline}`, pt: 1 }}>
            {segments.map((s) => {
              const pct = total > 0 ? Math.round((s.value / total) * 100) : 0
              return (
                <Stack key={s.id} direction="row" alignItems="center" sx={{ py: 0.6 }} spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: s.color, flexShrink: 0 }} />
                    <Typography noWrap sx={{ fontSize: 12, color: t.text }}>{s.label}</Typography>
                  </Stack>
                  <Typography sx={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', color: t.muted, width: 44, textAlign: 'right' }}>{pct}%</Typography>
                  <Typography sx={{ fontSize: 12, fontVariantNumeric: 'tabular-nums', color: t.text, width: 40, textAlign: 'right', fontWeight: 600 }}>{s.value}</Typography>
                </Stack>
              )
            })}
          </Box>
        </>
      )}
    </Box>
  )
}
