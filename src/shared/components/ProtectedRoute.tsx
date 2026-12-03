import { useAuthStore, mapRoleToAxis } from '@features/auth/store/authStore'
import { useEffectiveAxis } from '@hooks/useMeContext'
import { Navigate, useLocation } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: unknown[]
  requiredAxis?: string | string[]
  /** Contextual capabilities from /api/v1/access/me (for example kitchen.view). */
  requiredCapabilities?: string[]
}

export const ProtectedRoute = ({ children, requiredAxis, requiredCapabilities }: ProtectedRouteProps) => {
  // authReady is the critical guard: it's false until onIdTokenChanged fires
  // for the first time. Without it, ProtectedRoute evaluates claims while they
  // are still undefined (because Firebase hasn't resolved yet), causing a
  // spurious redirect to /403 — the root cause of the intermittent lock-out.
  const { user, loading, authReady, claims, role, capabilities } = useAuthStore()
  const location = useLocation()
  const userAxis = useEffectiveAxis()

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

  if (requiredAxis) {
    const effectiveAxis = (claims?.clearance_axis as string) || mapRoleToAxis(role) || userAxis
    const allowed = Array.isArray(requiredAxis) ? requiredAxis : [requiredAxis]
    if (!allowed.includes(effectiveAxis)) {
      return <Navigate to="/403" replace />
    }
  }

  if (
    requiredCapabilities &&
    requiredCapabilities.length > 0 &&
    !requiredCapabilities.every((capability) => capabilities.includes(capability))
  ) {
    return <Navigate to="/403" replace />
  }

  return <>{children}</>
}
