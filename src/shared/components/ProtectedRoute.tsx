import { useAuthStore } from '@features/auth/store/authStore'
import { useEffectiveAxis, useMeContext } from '@hooks/useMeContext'
import { Navigate, useLocation } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'

interface ProtectedRouteProps {
  children: React.ReactNode
  /** UX-only role hint. The backend remains the authority on every write. */
  allowedRoles?: string[]
  requiredAxis?: string | string[]
  requiredCapabilities?: string[]
}

export const ProtectedRoute = ({ children, allowedRoles, requiredAxis, requiredCapabilities }: ProtectedRouteProps) => {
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

  // Wait for /me/context before checking capabilities — an unresolved context
  // must not bounce a permitted user to /403 on cold load.
  if (requiredCapabilities && requiredCapabilities.length > 0) {
    if (meContextLoading) {
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '50vh' }}>
          <CircularProgress />
        </Box>
      )
    }
    const granted = meContext?.capabilities ?? []
    if (!requiredCapabilities.every((c) => granted.includes(c))) {
      return <Navigate to="/403" replace />
    }
  }

  return <>{children}</>
}
