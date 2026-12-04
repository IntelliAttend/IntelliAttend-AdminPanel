/** Pure axis mapping — no browser globals, so it is unit-testable. */

export function mapRoleToAxis(role: string | null): string {
  if (!role) return 'unknown'
  switch (role) {
    case 'student': return 'student'
    case 'faculty': return 'faculty'
    case 'admin': return 'academic'
    case 'super_admin': return 'infra'
    case 'hod': return 'hod'
    case 'principal': return 'oversight'
    case 'watchman': return 'operational'
    case 'institution_admin': return 'infra'
    case 'infrastructure_admin': return 'infra'
    case 'board': return 'board'
    case 'warden': return 'hostel'
    case 'hostel_admin': return 'hostel'
    case 'kitchen_manager': return 'kitchen'
    case 'store_keeper': return 'kitchen'
    case 'accountant': return 'kitchen'
    case 'viewer': return 'kitchen'
    case 'registrar':
    case 'exam_cell': return 'academic'
    case 'accounts':
    case 'accounts_admin':
    case 'accounts_accountant':
    case 'accounts_manager':
    case 'accounts_auditor':
    case 'accounts_read_only': return 'accounts'
    default: return 'unknown'
  }
}

/** Server-defined axis → Firebase claim → legacy map. */
export function resolveAxis(
  role: string | null,
  claims: Record<string, unknown> | undefined,
  serverAxis?: string | null,
): string {
  return (serverAxis as string) || (claims?.clearance_axis as string) || mapRoleToAxis(role)
}
