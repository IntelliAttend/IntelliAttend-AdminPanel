import { Chip, alpha, useTheme } from '@mui/material'

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: '#047857',
  ACTIVE: '#047857',
  ENABLED: '#047857',
  DRAFT: '#b45309',
  PENDING: '#b45309',
  ARCHIVED: '#64748b',
  REVOKED: '#b91c1c',
  DISABLED: '#b91c1c',
  NOT_FOUND: '#64748b',
}

export function StatusChip({ status }: { status: string }) {
  const theme = useTheme()
  const dark = theme.palette.mode === 'dark'
  const color = STATUS_COLORS[status] ?? '#475569'
  const label = status
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return (
    <Chip
      size="small"
      label={label}
      sx={{
        borderRadius: 1.5,
        height: 24,
        fontSize: '0.7rem',
        fontWeight: 600,
        color,
        bgcolor: alpha(color, dark ? 0.18 : 0.1),
        border: '1px solid',
        borderColor: alpha(color, 0.25),
      }}
    />
  )
}
