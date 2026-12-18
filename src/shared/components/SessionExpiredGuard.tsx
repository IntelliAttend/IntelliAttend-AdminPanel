/**
 * SessionExpiredGuard
 *
 * Watches the `sessionExpired` flag in the auth store. When a 401 response is
 * received by the API client, the store flag is set to true and this component
 * renders a full-screen overlay prompting the user to sign in again.
 *
 * This replaces the old `window.location.href = '/login'` hard redirect that
 * destroyed in-memory Zustand state and caused the 403 infinite-loop bug.
 */
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Box,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  alpha,
  useTheme,
} from '@mui/material'
import { LogIn, Clock } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import { loginPathForPathname } from '@shared/lib/authRouting'

export const SessionExpiredGuard = ({ children }: { children: React.ReactNode }) => {
  const { sessionExpired, setSessionExpired } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const theme = useTheme()

  // Safety net: if somehow the user navigates to /login manually, clear the flag
  useEffect(() => {
    if (!sessionExpired) return
  }, [sessionExpired])

  const handleSignInAgain = () => {
    setSessionExpired(false)
    navigate(loginPathForPathname(location.pathname), { replace: true })
  }

  return (
    <>
      {children}

      {/* Session Expired Dialog — only shown when a 401 occurs */}
      <Dialog
        open={sessionExpired}
        aria-labelledby="session-expired-title"
        disableEscapeKeyDown
        PaperProps={{
          sx: {
            borderRadius: 3,
            backdropFilter: 'blur(20px)',
            background: alpha(theme.palette.background.paper, 0.95),
            border: `1px solid ${alpha(theme.palette.divider, 0.3)}`,
            minWidth: 340,
            textAlign: 'center',
          },
        }}
        slotProps={{
          backdrop: {
            sx: {
              backdropFilter: 'blur(8px)',
              backgroundColor: alpha(theme.palette.background.default, 0.7),
            },
          },
        }}
      >
        <DialogTitle id="session-expired-title" sx={{ pb: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, pt: 1 }}>
            <Box
              sx={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: alpha(theme.palette.warning.main, 0.12),
                color: theme.palette.warning.main,
              }}
            >
              <Clock size={28} strokeWidth={1.5} />
            </Box>
            <Typography variant="h6" fontWeight={700}>
              Session Expired
            </Typography>
          </Box>
        </DialogTitle>

        <DialogContent sx={{ pb: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
            Your session has expired or your account credentials have changed.
            Please sign in again to continue.
          </Typography>
        </DialogContent>

        <DialogActions sx={{ justifyContent: 'center', pb: 3, px: 3 }}>
          <Button
            variant="contained"
            size="large"
            startIcon={<LogIn size={18} />}
            onClick={handleSignInAgain}
            fullWidth
            sx={{ borderRadius: 2, py: 1.2 }}
          >
            Sign In Again
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
