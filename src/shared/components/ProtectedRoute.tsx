import { useAuthStore } from '@features/auth/store/authStore'
import { useEffectiveAxis, useMeContext } from '@hooks/useMeContext'
import { Navigate, useLocation } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'

interface ProtectedRouteProps {
  children: React.ReactNode
  /** UX-only role hint. The backend remains the authority on every write. */
  allowedRoles?: string[]
  requiredAxis?: string | string[]
  /** Axes permitted by the backend's NAVIGATION entry for this feature. */
  allowedAxes?: string | string[]
  /** Tenant module codes from /api/v1/me/context (`modules`). */
  requiredModules?: string[]
  /** Dot-namespaced capability codes from /api/v1/me/context (`capabilities`). */
  requiredCapabilities?: string[]
  /** Permission codes from /api/v1/me/context (`permissions`, matching NAVIGATION `perms`). */
  requiredPermissions?: string[]
}

export const ProtectedRoute = ({
  children,
  allowedRoles,
  requiredAxis,
  allowedAxes,
  requiredModules,
  requiredCapabilities,
  requiredPermissions,
}: ProtectedRouteProps) => {
  // authReady is the critical guard: it's false until onIdTokenChanged fires
  // for the first time. Without it, ProtectedRoute evaluates claims while they
  // are still undefined (because Firebase hasn't resolved yet), causing a
  // spurious redirect to /403 — the root cause of the intermittent lock-out.
  const { user, loading, authReady, role } = useAuthStore()
  const location = useLocation()
  const userAxis = useEffectiveAxis()
  const { data: meContext, isLoading: meContextLoading } = useMeContext()

  // Show spinner while Firebase is resolving the session or authReady hasn't
  // fired yet. Both conditions must be true before we trust any auth state.
  if (loading || !authReady) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // SECURITY-010: client gates are UX only — editability of the store cannot
  // grant authority because every backend mutation checks permissions. Still,
  // an declared allowedRoles hint must not be silently ignored.
  if (allowedRoles?.length && role !== 'super_admin' && !allowedRoles.includes(role ?? '')) {
    return <Navigate to="/403" replace />
  }

  if (requiredAxis) {
    const allowed = Array.isArray(requiredAxis) ? requiredAxis : [requiredAxis]
    // Super admin has full control over every module and axis.
    if (role !== 'super_admin' && !allowed.includes(userAxis)) {
      return <Navigate to="/403" replace />
    }
  }

  if (allowedAxes) {
    const allowed = Array.isArray(allowedAxes) ? allowedAxes : [allowedAxes]
    if (role !== 'super_admin' && !allowed.includes(userAxis)) {
      return <Navigate to="/403" replace />
    }
  }

  // Wait for /me/context before checking any server-owned entitlement — an
  // unresolved context must not bounce a permitted user to /403 on cold load.
  const needsContext =
    Boolean(requiredModules?.length) ||
    Boolean(requiredCapabilities?.length) ||
    Boolean(requiredPermissions?.length)
  if (needsContext && meContextLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (role !== 'super_admin') {
    if (requiredModules?.length) {
      const granted = meContext?.modules ?? []
      if (!requiredModules.every((m) => granted.includes(m))) {
        return <Navigate to="/403" replace />
      }
    }

    if (requiredCapabilities?.length) {
      const granted = meContext?.capabilities ?? []
      const denied = new Set(meContext?.capability_denied ?? [])
      if (!requiredCapabilities.every((c) => granted.includes(c) && !denied.has(c))) {
        return <Navigate to="/403" replace />
      }
    }

    if (requiredPermissions?.length) {
      const granted = meContext?.permissions ?? []
      if (!requiredPermissions.every((p) => granted.includes(p))) {
        return <Navigate to="/403" replace />
      }
    }
  }

  return <>{children}</>
}
