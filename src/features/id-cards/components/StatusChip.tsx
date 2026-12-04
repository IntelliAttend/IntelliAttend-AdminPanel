import { Typography, useTheme } from '@mui/material'

type Tone = { light: string; dark: string }

const TEAL: Tone = { light: '#0f766e', dark: '#2dd4bf' }
const BLUE: Tone = { light: '#0369a1', dark: '#38bdf8' }
const GREEN: Tone = { light: '#15803d', dark: '#4ade80' }
const AMBER: Tone = { light: '#b45309', dark: '#fbbf24' }
const RED: Tone = { light: '#b91c1c', dark: '#f87171' }
const VIOLET: Tone = { light: '#6d28d9', dark: '#a78bfa' }
const NEUTRAL: Tone = { light: '#64748b', dark: '#94a3b8' }

const tones: Record<string, Tone> = {
  IN_STOCK: BLUE,
  ASSIGNED: TEAL,
  ACTIVE: TEAL,
  ISSUED: TEAL,
  APPROVED: BLUE,
  GENERATED: BLUE,
  PENDING: AMBER,
  BLOCKED: RED,
  BLACKLISTED: RED,
  DENY: RED,
  DENIED: RED,
  FAILED: RED,
  RETIRED: NEUTRAL,
  CANCELLED: NEUTRAL,
  RELEASED: NEUTRAL,
  SUSPENDED: NEUTRAL,
  REPLACED: VIOLET,
  ALLOW: GREEN,
  ALLOWED: GREEN,
  SUCCESS: GREEN,
  ONLINE: GREEN,
}

/**
 * Renders a card/credential status as plain coloured text.
 * No pill, border or fill — status must read as a label, not a button.
 */
export default function StatusChip({ status }: { status: string }) {
  const theme = useTheme()
  const tone = tones[status?.toUpperCase()] ?? NEUTRAL

  return (
    <Typography
      component="span"
      sx={{
        display: 'inline-block',
        fontSize: '0.72rem',
        fontWeight: 700,
        lineHeight: 1.5,
        letterSpacing: '0.02em',
        textTransform: 'uppercase',
        whiteSpace: 'nowrap',
        color: theme.palette.mode === 'dark' ? tone.dark : tone.light,
      }}
    >
      {status}
    </Typography>
  )
}
