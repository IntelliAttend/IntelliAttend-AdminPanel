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
    case 'board': return 'board'
    // UI-031: institutions define their own role names. The server-provided
    // axis wins in resolveAxis(); this is only a legacy fallback, so an
    // unknown label must land somewhere usable rather than 'unknown'.
    default: return 'academic'
  }
}

/** Server-defined axis → Firebase claim → legacy map.
 *
 * Exception: super_admin is always infra. Platform admins can carry a
 * legacy clearance_axis claim (e.g. faculty) from provisioning; letting it
 * win strands the operator on the academic axis (wrong-home flash + 403s)
 * even though their role is unambiguously platform.
 */
export function resolveAxis(
  role: string | null,
  claims: Record<string, unknown> | undefined,
  serverAxis?: string | null,
): string {
  if (role === 'super_admin') return 'infra'
  return (serverAxis as string) || (claims?.clearance_axis as string) || mapRoleToAxis(role)
}
