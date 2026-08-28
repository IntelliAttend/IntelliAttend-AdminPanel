/**
 * Can — Component-level permission gate.
 *
 * Renders children only if the user has the specified permission(s).
 *
 * Usage:
 *   <Can permission="session:create">
 *     <Button>Start Session</Button>
 *   </Can>
 *
 *   <Can anyOf={[Permission.SESSION_CREATE, Permission.ATTENDANCE_OVERRIDE]}>
 *     <Button>Override Attendance</Button>
 *   </Can>
 *
 *   <Can allOf={[Permission.USER_VIEW, Permission.USER_CREATE]}>
 *     <Button>Add User</Button>
 *   </Can>
 */

import React from 'react'
import { useAuthStore } from '@store/authStore'
import { type PermissionValue, hasPermission, hasAllPermissions, hasAnyPermission } from '@shared/lib/rbac'

interface CanProps {
  /** Single permission to check */
  permission?: PermissionValue
  /** ALL of these permissions must be present */
  allOf?: PermissionValue[]
  /** ANY of these permissions must be present */
  anyOf?: PermissionValue[]
  /** Fallback element to render if permission check fails */
  fallback?: React.ReactNode
  children: React.ReactNode
}

export function Can({
  permission,
  allOf,
  anyOf,
  fallback = null,
  children,
}: CanProps): React.ReactElement | null {
  const permissions = useAuthStore((s) => (s as any).permissions as string[] | undefined)

  if (!permissions) return fallback as React.ReactElement | null

  let allowed = false

  if (permission) {
    allowed = hasPermission(permissions, permission)
  } else if (allOf) {
    allowed = hasAllPermissions(permissions, allOf)
  } else if (anyOf) {
    allowed = hasAnyPermission(permissions, anyOf)
  }

  return allowed ? <>{children}</> : (fallback as React.ReactElement | null)
}

/**
 * useCan — Hook for imperative permission checks.
 *
 * Usage:
 *   const canCreateSession = useCan(Permission.SESSION_CREATE)
 *   if (canCreateSession) { ... }
 */
export function useCan(permission: PermissionValue): boolean {
  const permissions = useAuthStore((s) => (s as any).permissions as string[] | undefined)
  if (!permissions) return false
  return hasPermission(permissions, permission)
}

/**
 * useCanAll — Check if user has ALL of the given permissions.
 */
export function useCanAll(required: PermissionValue[]): boolean {
  const permissions = useAuthStore((s) => (s as any).permissions as string[] | undefined)
  if (!permissions) return false
  return hasAllPermissions(permissions, required)
}

/**
 * useCanAny — Check if user has ANY of the given permissions.
 */
export function useCanAny(required: PermissionValue[]): boolean {
  const permissions = useAuthStore((s) => (s as any).permissions as string[] | undefined)
  if (!permissions) return false
  return hasAnyPermission(permissions, required)
}
