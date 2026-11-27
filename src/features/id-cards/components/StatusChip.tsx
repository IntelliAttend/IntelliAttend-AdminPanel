import { Chip } from '@mui/material'

const colors: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default' | 'secondary'> = {
  IN_STOCK: 'info',
  ASSIGNED: 'success',
  ACTIVE: 'success',
  ISSUED: 'success',
  APPROVED: 'info',
  GENERATED: 'info',
  PENDING: 'warning',
  BLOCKED: 'error',
  BLACKLISTED: 'error',
  RETIRED: 'default',
  REPLACED: 'secondary',
  CANCELLED: 'default',
  RELEASED: 'default',
  ALLOW: 'success',
  DENY: 'error',
}

export default function StatusChip({ status }: { status: string }) {
  return <Chip size="small" label={status} color={colors[status] ?? 'default'} />
}
