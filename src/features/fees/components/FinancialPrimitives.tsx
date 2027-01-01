import React from 'react'
import { Box, LinearProgress, Tooltip, Typography, alpha, useTheme } from '@mui/material'
import { Area, AreaChart, ResponsiveContainer } from 'recharts'

export const FIN_TEAL = '#0d9488'
export const FIN_AMBER = '#f59e0b'
export const FIN_RED = '#ef4444'
export const FIN_INDIGO = '#6366f1'

export const inr = (n: number) =>
  '₹' + Math.round(n).toLocaleString('en-IN')

export const compactInr = (n: number) => {
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`
  if (Math.abs(n) >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`
  return inr(n)
}

/** Apple-style macro headline: one number + one plain-language takeaway. */
export function MetricHeadline({ label, value, takeaway, tone = 'default', icon }: {
  label: string
  value: string
  takeaway?: string
  tone?: 'default' | 'positive' | 'warning' | 'negative'
  icon?: React.ReactNode
}) {
  const theme = useTheme()
  const color = tone === 'positive' ? FIN_TEAL : tone === 'warning' ? FIN_AMBER : tone === 'negative' ? FIN_RED : theme.palette.text.primary
  return (
    <Box sx={{
      p: 2.25, borderRadius: 3, border: `1px solid ${theme.palette.divider}`,
      bgcolor: theme.palette.background.paper, minWidth: 0,
    }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}>
          {label}
        </Typography>
        {icon}
      </Box>
      <Typography sx={{ fontSize: '1.75rem', fontWeight: 750, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', color, lineHeight: 1.15 }}>
        {value}
      </Typography>
      {takeaway && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, fontSize: '0.76rem', lineHeight: 1.4 }}>
          {takeaway}
        </Typography>
      )}
    </Box>
  )
}

/** Threshold-aware linear determinate progress (Apple: fixed endpoints, meaningful colour shift). */
export function CapacityBar({ value, max, label, leftLabel, rightLabel, thresholds, segments }: {
  value?: number
  max: number
  label: string
  leftLabel?: string
  rightLabel?: string
  thresholds?: { warn: number; danger: number }
  segments?: Array<{ label: string; value: number; color: string }>
}) {
  const theme = useTheme()
  const pct = segments
    ? Math.min(100, (segments.reduce((s, x) => s + x.value, 0) / (max || 1)) * 100)
    : Math.min(100, ((value || 0) / (max || 1)) * 100)
  const color = !segments && thresholds && value !== undefined
    ? value / (max || 1) >= thresholds.danger ? FIN_RED : value / (max || 1) >= thresholds.warn ? FIN_AMBER : FIN_TEAL
    : FIN_TEAL

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>{label}</Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
          {segments ? compactInr(max) : `${compactInr(value || 0)} / ${compactInr(max)}`}
        </Typography>
      </Box>
      <Box sx={{ height: 10, borderRadius: 5, overflow: 'hidden', display: 'flex', bgcolor: alpha(theme.palette.divider, 0.45) }}>
        {segments
          ? segments.map((s) => (
              <Tooltip key={s.label} title={`${s.label}: ${compactInr(s.value)}`}>
                <Box sx={{ width: `${(s.value / (max || 1)) * 100}%`, bgcolor: s.color, height: '100%' }} />
              </Tooltip>
            ))
          : <Box sx={{ width: `${pct}%`, bgcolor: color, height: '100%', borderRadius: 5 }} />}
      </Box>
      {(leftLabel || rightLabel) && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
          <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.68rem' }}>{leftLabel}</Typography>
          <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.68rem' }}>{rightLabel}</Typography>
        </Box>
      )}
    </Box>
  )
}

/** Circular capacity gauge (Apple HIG: one value between two labelled ends, capacity fill). */
export function CapacityGauge({ value, max, label, takeaway, color = FIN_TEAL }: {
  value: number
  max: number
  label: string
  takeaway?: string
  color?: string
}) {
  const theme = useTheme()
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100))
  const size = 136
  const stroke = 11
  const r = (size - stroke) / 2 - 4
  const circumference = 2 * Math.PI * r
  const arc = circumference * 0.75 // 270° open-bottom arc
  const offset = arc * (1 - pct / 100)

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
      <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${compactInr(value)} of ${compactInr(max)}, ${pct.toFixed(0)}%`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke={alpha(theme.palette.divider, 0.45)} strokeWidth={stroke}
            strokeDasharray={`${arc} ${circumference}`} strokeLinecap="round"
            transform={`rotate(135 ${size / 2} ${size / 2})`} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none"
            stroke={color} strokeWidth={stroke}
            strokeDasharray={`${arc * (pct / 100)} ${circumference}`} strokeLinecap="round"
            transform={`rotate(135 ${size / 2} ${size / 2})`} />
        </svg>
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pt: 1 }}>
          <Typography sx={{ fontSize: '1.3rem', fontWeight: 750, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums', color }}>
            {pct.toFixed(0)}%
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>{compactInr(value)}</Typography>
        </Box>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}>{label}</Typography>
        <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.5 }}>{compactInr(value)} of {compactInr(max)}</Typography>
        {takeaway && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, lineHeight: 1.45 }}>{takeaway}</Typography>}
      </Box>
    </Box>
  )
}

/** Segmented capacity indicator + labelled status pills (Apple: state without false precision). */
export function SegmentedStatus({ title, total, segments }: {
  title: string
  total: number
  segments: Array<{ label: string; value: number; color: string }>
}) {
  const theme = useTheme()
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.85 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>{title}</Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{total.toLocaleString('en-IN')} total</Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 0.4, height: 10, borderRadius: 5, overflow: 'hidden', bgcolor: alpha(theme.palette.divider, 0.4) }}>
        {segments.map((s) => (
          <Box key={s.label} sx={{ width: `${total ? (s.value / total) * 100 : 0}%`, bgcolor: s.color }} />
        ))}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 1 }}>
        {segments.map((s) => (
          <Box key={s.label} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
            <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: s.color }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
              {s.label} <strong style={{ color: theme.palette.text.primary }}>{s.value.toLocaleString('en-IN')}</strong>
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

/** Small static trend platter (Apple Health/Watch): no axes, preview of a larger chart. */
export function TrendPlatter({ data, color = FIN_TEAL, height = 42 }: {
  data: Array<{ v: number }>
  color?: string
  height?: number
}) {
  return (
    <Box sx={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`platter-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false}
            isAnimationActive={false} fill={`url(#platter-${color.replace('#', '')})`} />
        </AreaChart>
      </ResponsiveContainer>
    </Box>
  )
}
