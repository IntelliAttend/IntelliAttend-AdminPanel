import { useAuthStore, mapRoleToAxis } from '@features/auth/store/authStore'
import { Navigate, useLocation } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'

interface ProtectedRouteProps {
  children: React.ReactNode
  allowedRoles?: unknown[]
  requiredAxis?: string
}

export const ProtectedRoute = ({ children, requiredAxis }: ProtectedRouteProps) => {
  const { user, loading, claims, role } = useAuthStore()
  const location = useLocation()

  if (loading) {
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
    const userAxis = (claims?.clearance_axis as string) || mapRoleToAxis(role)
    if (userAxis !== requiredAxis) {
      return <Navigate to="/403" replace />
    }
  }

  return <>{children}</>
}

