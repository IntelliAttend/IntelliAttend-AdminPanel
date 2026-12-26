export const STATE_LABELS: Record<string, string> = {
  draft: 'Draft',
  registered: 'Registered',
  fee_agreed: 'Fee agreed',
  fee_selected: 'Fee agreed',
  approved: 'Approved',
  student: 'Enrolled',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

export const STATE_COLORS: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  draft: 'default',
  registered: 'info',
  fee_agreed: 'warning',
  fee_selected: 'warning',
  approved: 'success',
  student: 'success',
  rejected: 'error',
  cancelled: 'error',
}
