import { Box, Typography, Button, alpha, useTheme, Chip } from '@mui/material'
import { ShieldAlert, LogIn, LayoutDashboard } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { auth } from '@config/firebase'
import { useAuthStore } from '@store/authStore'
import { useEffectiveAxis } from '@hooks/useMeContext'
import { displayRoleLabel, isExamRole } from '@shared/lib/displayRole'

export const Forbidden403 = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const { role, logout } = useAuthStore()
  const permissions = useAuthStore((s) => s.permissions)
  const serverAxis = useEffectiveAxis()
  const roleLabel = displayRoleLabel(role, permissions)

  // Determine the user's correct dashboard so "Go to Dashboard" routes correctly
  // rather than going to "/" which could trigger another spurious /403 redirect.
  const getCorrectDashboard = () => {
    const axis = serverAxis
    if (axis === 'academic' || axis === 'admin') {
      return isExamRole(permissions) ? '/dashboard/examinations' : '/dashboard/academic'
    }
    if (axis === 'infra') return '/dashboard/infrastructure'
    if (axis === 'faculty') return '/dashboard/faculty'
    if (axis === 'student') return '/dashboard/student'
    if (axis === 'hod') return '/dashboard/hod'
    if (axis === 'oversight') return '/dashboard/oversight'
    return null
  }

  const handleSignInAgain = async () => {
    // Fully clear auth state before navigating — this breaks any potential loop
    // where stale role/claims in localStorage cause an immediate re-redirect.
    logout()
    await auth.signOut().catch(() => {})
    navigate('/login', { replace: true })
  }

  const handleGoToDashboard = () => {
    const dest = getCorrectDashboard()
    if (dest) navigate(dest, { replace: true })
    else handleSignInAgain()
  }

  const correctDashboard = getCorrectDashboard()

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        gap: 3,
        px: 3,
        textAlign: 'center',
        background: `radial-gradient(ellipse at center, ${alpha(theme.palette.error.main, 0.05)} 0%, transparent 70%)`,
      }}
    >
      {/* Icon */}
      <Box
        sx={{
          width: 96,
          height: 96,
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: alpha(theme.palette.error.main, 0.1),
          color: theme.palette.error.main,
          mb: 1,
        }}
      >
        <ShieldAlert size={48} strokeWidth={1.5} />
      </Box>

      {/* Code */}
      <Chip
        label="Error 403"
        size="small"
        sx={{
          backgroundColor: alpha(theme.palette.error.main, 0.1),
          color: theme.palette.error.main,
          fontWeight: 700,
          fontSize: '0.75rem',
          letterSpacing: 1,
        }}
      />

      {/* Title */}
      <Box sx={{ maxWidth: 420 }}>
        <Typography variant="h4" fontWeight={700} gutterBottom>
          Access Forbidden
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>
          You don't have permission to view this page.
          {role && (
            <>
              {' '}Your current role is{' '}
              <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
                {roleLabel}
              </Box>
              .
            </>
          )}
        </Typography>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%', maxWidth: 280 }}>
        {correctDashboard && (
          <Button
            variant="contained"
            size="large"
            startIcon={<LayoutDashboard size={18} />}
            onClick={handleGoToDashboard}
            sx={{ borderRadius: 2, py: 1.2 }}
          >
            Go to My Dashboard
          </Button>
        )}
        <Button
          variant={correctDashboard ? 'outlined' : 'contained'}
          size="large"
          startIcon={<LogIn size={18} />}
          onClick={handleSignInAgain}
          sx={{ borderRadius: 2, py: 1.2 }}
        >
          Sign In Again
        </Button>
      </Box>

      <Typography variant="caption" color="text.disabled" sx={{ mt: 1 }}>
        If this keeps happening, please contact your administrator.
      </Typography>
    </Box>
  )
}
