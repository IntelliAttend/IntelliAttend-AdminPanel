/**
 * Small presentational primitives shared by the Review workspace and the
 * candidate group cards. They keep tone/colour/spacing consistent without
 * pulling in another page or duplicating style objects.
 */
import type { ComponentType } from 'react'
import { Box, alpha } from '@mui/material'

export type ReviewTone = 'primary' | 'success' | 'warning' | 'error' | 'info'
export type PillTone = ReviewTone | 'neutral'

type IconComponent = ComponentType<{ size?: number | string }>

/** A soft tinted square that holds a single line icon. */
export function IconBadge({
  icon: Icon,
  tone = 'primary',
  size = 34,
}: {
  icon: IconComponent
  tone?: ReviewTone
  size?: number
}) {
  return (
    <Box
      sx={(theme) => ({
        width: size,
        height: size,
        borderRadius: 2,
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        color: theme.palette[tone].main,
        bgcolor: alpha(theme.palette[tone].main, theme.palette.mode === 'dark' ? 0.18 : 0.1),
        border: '1px solid',
        borderColor: alpha(
          theme.palette[tone].main,
          theme.palette.mode === 'dark' ? 0.3 : 0.18,
        ),
      })}
    >
      <Icon size={Math.round(size * 0.5)} />
    </Box>
  )
}

/**
 * A compact status pill: icon + label in a quiet tinted capsule. `neutral`
 * keeps the same shape with no colour so a row of pills reads calmly.
 */
export function TonePill({
  icon: Icon,
  label,
  tone = 'neutral',
}: {
  icon: IconComponent
  label: string
  tone?: PillTone
}) {
  return (
    <Box
      sx={(theme) => {
        const neutral = tone === 'neutral'
        const color = neutral ? theme.palette.text.secondary : theme.palette[tone].main
        const dark = theme.palette.mode === 'dark'
        return {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.5,
          px: 1,
          py: 0.35,
          borderRadius: 999,
          border: '1px solid',
          borderColor: neutral ? 'divider' : alpha(color, dark ? 0.34 : 0.26),
          bgcolor: neutral ? 'transparent' : alpha(color, dark ? 0.14 : 0.07),
          color,
          fontSize: '0.72rem',
          fontWeight: 600,
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
        }
      }}
    >
      <Icon size={13} />
      {label}
    </Box>
  )
}