/**
 * useCan hooks — Imperative permission checking.
 *
 * Separated from Can.tsx to satisfy react-refresh/only-export-components.
 */

import { useAuthStore } from '@store/authStore'
import { type PermissionValue, hasPermission, hasAllPermissions, hasAnyPermission } from '@shared/lib/rbac'

/**
 * useCan — Check if user has a specific permission.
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
