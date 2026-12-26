import type { ReactNode } from 'react'
import { Box, CircularProgress } from '@mui/material'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '../../../store/authStore'

/** Platform governance is only reachable by the Firebase platform identity. */
export default function PlatformGuard({ children }: { children: ReactNode }) {
  const role = useAuthStore((state) => state.role)
  const authReady = useAuthStore((state) => state.authReady)
  const loading = useAuthStore((state) => state.loading)

  if (!authReady || loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <CircularProgress size={24} />
      </Box>
    )
  }
  if (role !== 'super_admin') return <Navigate to="/403" replace />
  return <>{children}</>
}
