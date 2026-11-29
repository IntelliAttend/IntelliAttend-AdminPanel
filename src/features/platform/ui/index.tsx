/**
 * Console design system.
 *
 * One vocabulary for every Super Admin screen: page header, stat card, panel,
 * status chip, toolbar, empty and skeleton states. Components are deliberately
 * small and composable so screens stay declarative and visually consistent.
 */

import type { ReactNode } from 'react'
import {
  Alert, Box, Button, Chip, CircularProgress, Divider, Skeleton, Stack,
  Typography, useTheme,
} from '@mui/material'
import type { SxProps, Theme } from '@mui/material/styles'

export const SPACING = 8
// Must be a CSS string: MUI multiplies numeric borderRadius by
// theme.shape.borderRadius (14 here), turning 12 into 168px.
export const RADIUS = '12px'

export function PageHeader({
  title, subtitle, actions, breadcrumb,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  breadcrumb?: string
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      justifyContent="space-between"
      alignItems={{ sm: 'center' }}
      spacing={2}
      sx={{ mb: 3 }}
    >
      <Box sx={{ minWidth: 0 }}>
        {breadcrumb && (
          <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: 0.4 }}>
            {breadcrumb}
          </Typography>
        )}
        <Typography variant="h5" fontWeight={700} sx={{ letterSpacing: '-0.02em', lineHeight: 1.25 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>{actions}</Stack>}
    </Stack>
  )
}

export function StatCard({
  label, value, hint, tone = 'neutral', onClick,
}: {
  label: string
  value: ReactNode
  hint?: string
  tone?: 'neutral' | 'good' | 'warn' | 'bad'
  onClick?: () => void
}) {
  const theme = useTheme()
  const toneColor = {
    neutral: theme.palette.text.primary,
    good: theme.palette.success.main,
    warn: theme.palette.warning.main,
    bad: theme.palette.error.main,
  }[tone]
  return (
    <Box
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => { if (onClick && (e.key === 'Enter' || e.key === ' ')) onClick() }}
      sx={{
        p: 2, minWidth: 150, flex: 1, borderRadius: RADIUS,
        border: '1px solid', borderColor: 'divider',
        bgcolor: 'background.paper',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color .15s, transform .15s, box-shadow .15s',
        '&:hover': onClick ? {
          borderColor: 'primary.main', transform: 'translateY(-1px)',
          boxShadow: theme.shadows[2],
        } : undefined,
        '&:focus-visible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
      }}
    >
      <Typography variant="overline" color="text.secondary" sx={{ fontSize: 10.5, letterSpacing: 1 }}>
        {label}
      </Typography>
      <Typography variant="h4" fontWeight={700} sx={{ color: toneColor, lineHeight: 1.15, mt: 0.5 }}>
        {value ?? 0}
      </Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Box>
  )
}

export function Panel({
  title, subtitle, actions, children, sx, dense = false,
}: {
  title?: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
  sx?: SxProps<Theme>
  dense?: boolean
}) {
  return (
    <Box sx={{
      bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider',
      borderRadius: RADIUS, overflow: 'hidden', ...sx,
    }}>
      {(title || actions) && (
        <>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}
            sx={{ px: dense ? 1.5 : 2, py: dense ? 1 : 1.5 }}>
            <Box>
              {title && <Typography variant="subtitle2" fontWeight={700}>{title}</Typography>}
              {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
            </Box>
            {actions && <Stack direction="row" spacing={1}>{actions}</Stack>}
          </Stack>
          <Divider />
        </>
      )}
      <Box sx={{ p: dense ? 1 : 2 }}>{children}</Box>
    </Box>
  )
}

export function StatusChip({
  status,
}: {
  status: string | null | undefined
}) {
  const value = String(status ?? 'unknown')
  const map: Record<string, { color: 'success' | 'warning' | 'error' | 'info' | 'default'; icon: string }> = {
    active: { color: 'success', icon: '●' },
    shipping: { color: 'success', icon: '●' },
    issued: { color: 'success', icon: '●' },
    provisioning: { color: 'info', icon: '◐' },
    configuring: { color: 'info', icon: '◐' },
    validating: { color: 'info', icon: '◐' },
    pending: { color: 'warning', icon: '▲' },
    suspended: { color: 'warning', icon: '▲' },
    exiting: { color: 'warning', icon: '▲' },
    archived: { color: 'error', icon: '■' },
    deactivated: { color: 'default', icon: '○' },
  }
  const spec = map[value.toLowerCase()] ?? { color: 'default' as const, icon: '○' }
  return (
    <Chip
      size="small"
      icon={<Box component="span" sx={{ fontSize: 9, pl: '6px' }}>{spec.icon}</Box>}
      label={value.replace(/_/g, ' ')}
      color={spec.color}
      variant="outlined"
      sx={{ height: 24, fontSize: 11, textTransform: 'capitalize' }}
    />
  )
}

export function EmptyState({
  title, message, action, icon = '○',
}: {
  title: string
  message: string
  action?: ReactNode
  icon?: string
}) {
  return (
    <Stack alignItems="center" justifyContent="center" spacing={1} sx={{ py: 6, px: 2, textAlign: 'center' }}>
      <Box sx={{
        width: 44, height: 44, borderRadius: '50%', display: 'grid', placeItems: 'center',
        bgcolor: 'action.hover', color: 'text.secondary', fontSize: 20,
      }}>{icon}</Box>
      <Typography variant="subtitle2" fontWeight={700}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>{message}</Typography>
      {action}
    </Stack>
  )
}

export function LoadingRows({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <Stack spacing={1} sx={{ py: 1 }}>
      {Array.from({ length: rows }).map((_, r) => (
        <Stack key={r} direction="row" spacing={2} alignItems="center">
          {Array.from({ length: columns }).map((__, c) => (
            <Skeleton key={c} variant="text" height={18} sx={{ flex: c === 0 ? 2 : 1 }} />
          ))}
        </Stack>
      ))}
    </Stack>
  )
}

export function InlineLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="center" sx={{ py: 5 }}>
      <CircularProgress size={18} />
      <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Stack>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Alert
      severity="error"
      action={onRetry ? <Button size="small" color="inherit" onClick={onRetry}>Retry</Button> : undefined}
      sx={{ borderRadius: RADIUS }}
    >
      {message}
    </Alert>
  )
}

export function ToolbarRow({ children }: { children: ReactNode }) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={1.5}
      alignItems={{ md: 'center' }}
      sx={{ mb: 2, '& > *': { height: 40 } }}
    >
      {children}
    </Stack>
  )
}

export function SectionLabel({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <Stack direction="row" spacing={1} alignItems="baseline" sx={{ mb: 1 }}>
      <Typography variant="subtitle2" fontWeight={700}>{children}</Typography>
      {note && <Typography variant="caption" color="text.secondary">{note}</Typography>}
    </Stack>
  )
}
