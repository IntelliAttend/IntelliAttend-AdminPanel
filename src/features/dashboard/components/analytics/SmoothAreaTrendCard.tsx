import { Box, Skeleton, Stack, Typography } from '@mui/material'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useAnalyticsTokens, type Timeframe } from './tokens'
import { TimeframePills } from './TimeframePills'

export function SmoothAreaTrendCard({ title, value, timeframe, onTimeframeChange, loading }: {
  title: string; value: number; timeframe: Timeframe; onTimeframeChange: (t: Timeframe) => void; loading?: boolean
}) {
  const t = useAnalyticsTokens()
  const labels = timeframe === 'Days' ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] : timeframe === 'Week' ? ['W1','W2','W3','W4'] : ['Jan','Feb','Mar','Apr','May','Jun']
  const data = labels.map((label) => ({ label, value }))
  return (
    <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${t.border}`, bgcolor: t.surface, boxShadow: t.shadow, height: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} flexWrap="wrap" sx={{ gap: 1 }}>
        <Box>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.text }}>{title}</Typography>
          <Typography sx={{ fontSize: 11.5, color: t.muted }}>{value === 0 ? 'No activity recorded yet' : `${value} active records`}</Typography>
        </Box>
        <TimeframePills value={timeframe} onChange={onTimeframeChange} />
      </Stack>
      {loading ? <Skeleton variant="rounded" height={220} sx={{ mt: 2 }} /> : (
        <Box sx={{ height: 220, mt: 2 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <defs><linearGradient id="analytics-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={t.blue} stopOpacity={0.24} /><stop offset="100%" stopColor={t.blue} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke={t.hairline} />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: t.muted }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: t.muted }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: `1px solid ${t.border}`, background: t.surface, color: t.text, fontSize: 12 }} labelStyle={{ color: t.muted }} formatter={(v) => [String(v ?? 0), 'Count']} />
              <Area type="monotone" dataKey="value" stroke={t.blue} strokeWidth={2.5} fill="url(#analytics-area)" isAnimationActive={false} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </Box>
      )}
    </Box>
  )
}
