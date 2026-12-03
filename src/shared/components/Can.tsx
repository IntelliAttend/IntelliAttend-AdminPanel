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
import { useMeContext as useMeContextHook } from '@hooks/useMeContext'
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
  const permissions = useAuthStore((s) => s.permissions)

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
 * CanCapability — button/field level gate for a persona capability switch.
 *
 * Hides its children only when the platform operator explicitly switched that
 * capability OFF for this persona. Untouched capabilities are a no-op, so
 * existing screens keep their behaviour.
 *
 *   <CanCapability capability="timetable.publish">
 *     <Button>Publish timetable</Button>
 *   </CanCapability>
 */
/** Render children only when the tenant's plan enables a feature flag. */
export function CanFeatureFlag({
  flag, fallback = null, children,
}: {
  flag: string
  fallback?: React.ReactNode
  children: React.ReactNode
}): React.ReactElement | null {
  const { data } = useMeContextHook()
  return data?.feature_flags?.[flag] === false
    ? (fallback as React.ReactElement | null)
    : <>{children}</>
}

export function CanCapability({
  capability,
  fallback = null,
  children,
}: {
  capability: string
  fallback?: React.ReactNode
  children: React.ReactNode
}): React.ReactElement | null {
  const { data } = useMeContextHook()
  const denied = data?.capability_denied ?? []
  return denied.includes(capability) ? (fallback as React.ReactElement | null) : <>{children}</>
}
