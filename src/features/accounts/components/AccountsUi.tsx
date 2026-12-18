import React from 'react'
import {
  Alert,
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'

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
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2.5, flexWrap: 'wrap' }}>
      <Box>
        {/* QE-013: page title is the document h1 (was h5 with no h1 on the
            page); variant keeps the existing visual size/weight. */}
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>}
      </Box>
      {actions && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{actions}</Box>}
    </Box>
  )
}

export function StatCard({
  label,
  value,
  caption,
  color,
  onClick,
}: {
  label: string
  value: React.ReactNode
  caption?: React.ReactNode
  color?: string
  onClick?: () => void
}) {
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick()
              }
            }
          : undefined
      }
      sx={{
        p: 2,
        minHeight: 96,
        height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
        '&:hover': onClick
          ? { borderColor: 'primary.main', boxShadow: 1 }
          : undefined,
      }}
    >
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      {/* QE-013: stat values are data, not headings (h6 styling on a <p>) —
          they previously appeared as h6s before any section h2. */}
      <Typography variant="h6" component="p" sx={{ fontWeight: 700, mt: 0.5, color: color ?? 'text.primary', wordBreak: 'break-word' }}>
        {value}
      </Typography>
      {caption && <Box sx={{ mt: 0.5 }}>{caption}</Box>}
    </Paper>
  )
}

export function SectionCard({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, gap: 1 }}>
        {/* QE-013: section titles are h2 under the page h1 (visual size unchanged) */}
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>{title}</Typography>
        {action}
      </Box>
      {children}
    </Paper>
  )
}

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => React.ReactNode
  align?: 'left' | 'right' | 'center'
  minWidth?: number
}

export function AccountsTable<T>({
  columns,
  rows,
  rowKey,
  empty = 'No records yet.',
  actions,
}: {
  columns: Array<Column<T>>
  rows: T[]
  rowKey: (row: T) => string
  empty?: string
  actions?: (row: T) => React.ReactNode
}) {
  if (rows.length === 0) {
    return <Alert severity="info">{empty}</Alert>
  }
  return (
    <TableContainer>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((column) => (
              <TableCell key={column.key} align={column.align ?? 'left'} sx={{ fontWeight: 700, minWidth: column.minWidth }}>
                {column.header}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={rowKey(row)} hover>
              {columns.map((column) => (
                <TableCell key={column.key} align={column.align ?? 'left'}>
                  {column.render(row)}
                </TableCell>
              ))}
              {actions ? <TableCell align="right">{actions(row)}</TableCell> : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}

const STATUS_COLORS: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary'> = {
  POSTED: 'success',
  CLEARED: 'success',
  APPROVED: 'info',
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  TO_BE_CLEARED: 'warning',
  RECEIVED: 'info',
  PENDING_CLEARANCE: 'warning',
  ON_HOLD: 'warning',
  SENT_FOR_CLEARANCE: 'info',
  DRAFT: 'default',
  CANCELLED: 'error',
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

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null
  const err = error as {
    response?: { data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  const text =
    typeof detail === 'string'
      ? detail.replaceAll('_', ' ')
      : detail?.message ?? detail?.error_code?.replaceAll('_', ' ') ??
        err.message ?? 'Something went wrong.'
  return <Alert severity="error" sx={{ mb: 2 }}>{text}</Alert>
}
