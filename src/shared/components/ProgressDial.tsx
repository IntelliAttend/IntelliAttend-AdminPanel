import { Box, Typography, useTheme } from '@mui/material'
import { CircleProgress } from '@/components/ui/circle-progress'

const RED = [239, 68, 68]    // #ef4444
const AMBER = [245, 158, 11] // #f59e0b
const GREEN = [16, 185, 129] // #10b981

/** Blend between the canonical red → amber → green palette (no hue rotation). */
function dialColor(pct: number): string {
  const t = pct <= 50 ? pct / 50 : (pct - 50) / 50
  const from = pct <= 50 ? RED : AMBER
  const to = pct <= 50 ? AMBER : GREEN
  const mix = from.map((v, i) => Math.round(v + (to[i] - v) * t))
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`
}

/** Reusable percentage dial: circular ring, % inside, primary value + optional hint. */
export default function ProgressDial({ value, max, label, hint, size = 42 }: {
  value: number
  max: number
  label: string
  hint?: string
  size?: number
}) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0
  const color = dialColor(pct)
  const large = size >= 56
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: large ? 2 : 1.25 }}>
      <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        <CircleProgress
          value={pct} maxValue={100} size={size} strokeWidth={large ? 5 : 4}
          trackColor={isDark ? 'rgba(255, 255, 255, 0.2)' : '#e2e8f0'}
          useGradient gradientColors={[color, color]}
        />
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ fontSize: large ? '0.8rem' : '0.62rem', fontWeight: 800, color, lineHeight: 1 }}>{pct}%</Typography>
        </Box>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant={large ? 'h6' : 'body2'} sx={{ fontWeight: 800, color, fontSize: large ? '1.15rem' : '0.86rem', lineHeight: 1.1 }}>
          {label}
        </Typography>
        {hint && (
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: large ? '0.78rem' : '0.7rem', display: 'block' }}>
            {hint}
          </Typography>
        )}
      </Box>
    </Box>
  )
}
