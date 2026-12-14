/**
 * Pure navigation-authorization rule.
 *
 * Resolved permissions are the single authorization source. The legacy
 * server permission map is never consulted here, so a tenant-defined role
 * (e.g. `exam_cell`, whose legacy `users.role` is `admin`) does not inherit
 * administrator navigation. Only the platform operator bypasses the check.
 */

export interface NavAccessItem {
  path: string
  allowedAxes: string[]
  /** All of these resolved permissions are required. */
  requiredPermissions?: string[]
  /** Any one of these resolved permissions is required. */
  requiredResolvedPermissions?: string[]
  /** Module entitlement that must be bought. */
  module?: string
}

export interface NavAccessContext {
  /** Effective UI axis for the signed-in role. */
  axis: string
  /** Resolved permissions (authoritative). */
  permissions: string[]
  /** Effective module codes; empty means "not loaded yet" (fail open). */
  modules: string[]
  /** Platform operator (super_admin) — the only legitimate bypass. */
  isPlatformOperator?: boolean
}

export function canSeeNavItem(item: NavAccessItem, ctx: NavAccessContext): boolean {
  if (!item.allowedAxes.includes(ctx.axis)) return false

  if (item.module && ctx.modules.length > 0 && !ctx.modules.includes(item.module)) {
    return false
  }

  if (ctx.isPlatformOperator) return true

  if (item.requiredResolvedPermissions && item.requiredResolvedPermissions.length > 0) {
    if (!item.requiredResolvedPermissions.some((p) => ctx.permissions.includes(p))) {
      return false
    }
  }

  if (item.requiredPermissions && item.requiredPermissions.length > 0) {
    if (!item.requiredPermissions.every((p) => ctx.permissions.includes(p))) {
      return false
    }
  }

  return true
}