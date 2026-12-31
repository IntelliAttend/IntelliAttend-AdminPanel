/**
 * Human-readable role labels.
 *
 * The legacy `users.role` column still says `admin` for an institution-defined
 * Examination Branch role. Rendering that raw value (or the generic academic
 * administrator label) would tell an Exam user they are an Admin, so the
 * resolved permission set — not the legacy string — decides the label shown.
 */

import { hasAdminConsoleRead, isExamBranch } from './rbac'

export const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin (Infrastructure)',
  admin: 'Academic Administrator',
  staff: 'Staff',
  faculty: 'Faculty Member',
  student: 'Student',
  hod: 'Head of Department',
  principal: 'Principal / Dean',
  institution_admin: 'Institution Administrator',
  watchman: 'Security Officer',
  board: 'SmartBoard Device',
}

/**
 * The role name to show to the signed-in person.
 *
 * A pure Examination Branch identity (exam permissions but no general
 * administrative console read) is shown as `Exam` even though its legacy
 * `users.role` is `admin`. Orders keep their existing labels.
 */
export function displayRoleLabel(
  role: string | null | undefined,
  permissions: string[] = [],
): string {
  if (isExamBranch(permissions) && !hasAdminConsoleRead(permissions)) return 'Exam'
  if (!role) return 'Academic Administrator'
  return ROLE_LABELS[role] ?? role
}

/** True when the signed-in person is a pure Examination Branch identity. */
export function isExamRole(permissions: string[] = []): boolean {
  return isExamBranch(permissions) && !hasAdminConsoleRead(permissions)
}
