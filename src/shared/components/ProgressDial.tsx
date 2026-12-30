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

export interface ProgressDialSegment {
  value: number
  color: string
}

/** Reusable percentage dial: circular ring, % inside, primary value + optional hint.
 *  When `segments` has more than one entry the ring becomes one colored arc per
 *  segment (each arc = segment.value / max of the whole ring). */
export default function ProgressDial({ value, max, label, hint, size = 42, segments }: {
  value: number
  max: number
  label: string
  hint?: string
  size?: number
  segments?: ProgressDialSegment[]
}) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0
  const color = dialColor(pct)
  const large = size >= 56
  const xl = size >= 64
  const strokeWidth = xl ? 6 : large ? 5 : 4
  const trackColor = isDark ? 'rgba(255, 255, 255, 0.2)' : '#e2e8f0'
  const multi = (segments?.length ?? 0) > 1 && max > 0
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const lengths = multi
    ? segments!.map((seg) => Math.min(1, Math.max(0, seg.value) / max) * circumference)
    : []
  const arcs = multi
    ? segments!.map((seg, idx) => ({
        seg,
        len: lengths[idx],
        offset: lengths.slice(0, idx).reduce((sum, n) => sum + n, 0),
      }))
    : []
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: xl ? 2.25 : large ? 2 : 1.25 }}>
      <Box sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
        {multi ? (
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={trackColor} strokeWidth={strokeWidth} />
            {arcs.map(({ seg, len, offset }, idx) => {
              if (len <= 0) return null
              const gap = len > 3 ? 1.5 : 0
              return (
                <circle
                  key={idx}
                  cx={size / 2} cy={size / 2} r={radius} fill="none"
                  stroke={seg.color} strokeWidth={strokeWidth} strokeLinecap="butt"
                  strokeDasharray={`${Math.max(0, len - gap)} ${circumference - Math.max(0, len - gap)}`}
                  strokeDashoffset={-offset}
                />
              )
            })}
          </svg>
        ) : (
          <CircleProgress
            value={pct} maxValue={100} size={size} strokeWidth={strokeWidth}
            trackColor={trackColor}
            useGradient gradientColors={[color, color]}
          />
        )}
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ fontSize: xl ? '0.92rem' : large ? '0.8rem' : '0.62rem', fontWeight: 800, color, lineHeight: 1 }}>{pct}%</Typography>
        </Box>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant={large ? 'h6' : 'body2'} sx={{ fontWeight: 700, color, fontSize: xl ? '1.35rem' : large ? '1.15rem' : '0.86rem', lineHeight: 1.1 }}>
          {label}
        </Typography>
        {hint && (
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: xl ? '0.84rem' : large ? '0.78rem' : '0.7rem', display: 'block' }}>
            {hint}
          </Typography>
        )}
      </Box>
    </Box>
  )
}
