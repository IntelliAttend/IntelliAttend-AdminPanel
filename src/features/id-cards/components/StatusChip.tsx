import { Typography, useTheme } from '@mui/material'

/**
 * Status shown as plain text — no pill, border or fill.
 * Colours are pulled from the panel theme (primary / warning / info / error /
 * text) so the table matches the rest of the UI instead of using ad-hoc hues.
 */
export default function StatusChip({ status }: { status: string }) {
  const theme = useTheme()
  const { palette } = theme
  const isDark = palette.mode === 'dark'
  const key = (status ?? '').toUpperCase()

  const positive = ['ISSUED', 'ACTIVE', 'ASSIGNED', 'ALLOW', 'ALLOWED', 'ONLINE', 'SUCCESS']
  const pending = ['PENDING', 'SUSPENDED']
  const progress = ['GENERATED', 'APPROVED', 'IN_STOCK']
  const negative = ['BLOCKED', 'BLACKLISTED', 'DENY', 'DENIED', 'FAILED']

  let color = palette.text.secondary
  if (positive.includes(key)) color = isDark ? palette.primary.main : palette.primary.dark
  else if (pending.includes(key)) color = isDark ? '#FBBF24' : '#D97706'
  else if (progress.includes(key)) color = isDark ? '#38BDF8' : '#0284C7'
  else if (negative.includes(key)) color = palette.error.main

  return (
    <Typography
      component="span"
      sx={{
        display: 'inline-block',
        fontSize: '0.76rem',
        fontWeight: 600,
        lineHeight: 1.6,
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        color,
      }}
    >
      {status}
    </Typography>
  )
}
