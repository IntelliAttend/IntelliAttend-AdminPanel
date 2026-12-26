/**
 * Colored onboarding-state chip — same pattern as Admissions' STATE_COLORS chips.
 */
import { Chip } from '@mui/material'
import { EMPLOYEE_STATE_COLORS, EMPLOYEE_STATE_LABELS } from '../workflow'

export default function EmployeeStateChip({ status }: { status: string | null | undefined }) {
  const value = String(status ?? 'not_invited')
  return (
    <Chip
      size="small"
      label={EMPLOYEE_STATE_LABELS[value] ?? value.replace(/_/g, ' ')}
      color={EMPLOYEE_STATE_COLORS[value] ?? 'default'}
      sx={{ fontWeight: 600, textTransform: 'capitalize' }}
    />
  )
}
