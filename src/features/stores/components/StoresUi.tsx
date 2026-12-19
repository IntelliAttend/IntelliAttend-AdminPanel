import React from 'react'
import { Box, Chip, Paper, Stack, Typography } from '@mui/material'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={1.5}
      alignItems={{ sm: 'center' }}
      justifyContent="space-between"
      sx={{ mb: 2.5 }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h5" fontWeight={800} noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ flexShrink: 0 }}>{actions}</Box>}
    </Stack>
  )
}

const STATUS_COLORS: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary'> = {
  POSTED: 'success',
  PENDING: 'warning',
  DRAFT: 'default',
  CANCELLED: 'error',
  IN_STOCK: 'success',
  LOW_STOCK: 'warning',
  OUT_OF_STOCK: 'error',
  CLEARED: 'success',
  BOUNCED: 'error',
}

export function StatusChip({ status }: { status: string }) {
  return (
    <Chip
      size="small"
      label={status.replaceAll('_', ' ')}
      color={STATUS_COLORS[status] ?? 'default'}
      variant="outlined"
    />
  )
}

export function StatusCard({
  label,
  value,
  icon,
  delta,
  tone,
  onClick,
}: {
  label: string
  value: React.ReactNode
  icon?: React.ReactNode
  delta?: number | null
  tone?: 'warning' | 'error'
  onClick?: () => void
}) {
  const toneColor = tone === 'error' ? 'error.main' : tone === 'warning' ? 'warning.main' : 'primary.main'
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{ p: 1.5, cursor: onClick ? 'pointer' : 'default', transition: 'border-color 0.15s', '&:hover': { borderColor: 'primary.main' } }}
    >
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.3 }}>
          {label}
        </Typography>
        <Box sx={{ color: toneColor, display: 'flex' }}>{icon}</Box>
      </Stack>
      <Typography variant="h6" fontWeight={800} sx={{ mt: 0.5 }}>{value}</Typography>
      {delta !== undefined && delta !== null && (
        <Typography variant="caption" color={delta >= 0 ? 'success.main' : 'error.main'}>
          {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1)}% vs previous
        </Typography>
      )}
    </Paper>
  )
}

export function SectionCard({
  title,
  actions,
  children,
  sx,
}: {
  title?: string
  actions?: React.ReactNode
  children: React.ReactNode
  sx?: object
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2, ...sx }}>
      {(title || actions) && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
          {title && <Typography variant="subtitle1" fontWeight={700}>{title}</Typography>}
          {actions}
        </Stack>
      )}
      {children}
    </Paper>
  )
}
