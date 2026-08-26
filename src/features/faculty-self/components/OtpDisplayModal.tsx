import { useEffect, useState, useCallback } from 'react'
import {
  Dialog,
  Box,
  Typography,
  IconButton,
  CircularProgress,
  Stack,
  alpha,
  useTheme,
} from '@mui/material'
import { X, RefreshCw, CheckCircle, XCircle, Wifi } from 'lucide-react'
import { useRefreshOtp } from '../hooks/useFaculty'
import WebSocketService from '@shared/services/websocketService'
import type { SessionStartResponse, OtpDisplayState } from '../types'

interface OtpDisplayModalProps {
  open: boolean
  onClose: () => void
  sessionData: SessionStartResponse
  subjectName: string
  subjectCode: string
  roomNumber: string
  sectionId: string
  onSessionActivated: () => void
}

const OtpDisplayModal = ({
  open,
  onClose,
  sessionData,
  subjectName,
  subjectCode,
  roomNumber,
  sectionId,
  onSessionActivated,
}: OtpDisplayModalProps) => {
  const theme = useTheme()
  const [otp, setOtp] = useState(sessionData.otp)
  const [secondsLeft, setSecondsLeft] = useState(sessionData.seconds_remaining)
  const [totalSeconds, setTotalSeconds] = useState(sessionData.seconds_remaining)
  const [otpState, setOtpState] = useState<OtpDisplayState>('active')
  const [wsConnected, setWsConnected] = useState(false)
  const [attemptCount, setAttemptCount] = useState(0)
  const refreshMutation = useRefreshOtp()

  useEffect(() => {
    setOtp(sessionData.otp)
    setSecondsLeft(sessionData.seconds_remaining)
    setTotalSeconds(sessionData.seconds_remaining)
    setOtpState('active')
    setAttemptCount(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionData.session_id])

  // Countdown timer
  useEffect(() => {
    if (!open || otpState !== 'active') return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          setOtpState('expired')
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [open, otpState])

  // WebSocket connection for session events
  useEffect(() => {
    if (!open || !sessionData.session_id) return
    const ws = WebSocketService.getInstance()
    ws.connectForSession(sessionData.session_id)

    const unsub = ws.subscribeSession((event) => {
      if (event.type === 'otp_verified' || event.type === 'session_activated') {
        setOtpState('verified')
        setTimeout(() => {
          onSessionActivated()
          onClose()
        }, 1200)
      } else if (event.type === 'otp_failed') {
        setOtpState('failed')
        setAttemptCount(event.attempt_count)
        setTimeout(() => setOtpState('active'), 2000)
      } else if (event.type === 'board_connected') {
        setWsConnected(true)
      }
    })

    const unsubConn = ws.subscribe((data) => {
      if (data.type === 'connected') setWsConnected(true)
      if (data.type === 'disconnected') setWsConnected(false)
    })

    return () => {
      unsub()
      unsubConn()
      ws.disconnect()
    }
  }, [open, sessionData.session_id, onSessionActivated, onClose])

  const handleRefresh = useCallback(async () => {
    try {
      const result = await refreshMutation.mutateAsync(sessionData.session_id)
      setOtp(result.otp)
      setSecondsLeft(result.seconds_remaining)
      setTotalSeconds(result.seconds_remaining)
      setOtpState('active')
      setAttemptCount(0)
    } catch {
      // Refresh failed
    }
  }, [refreshMutation, sessionData.session_id])

  const progress = totalSeconds > 0 ? (secondsLeft / totalSeconds) * 100 : 0
  const isUrgent = secondsLeft <= 10
  const otpDigits = otp.split('')

  const accentColor = '#2DD4BF'

  const getStatusColor = () => {
    switch (otpState) {
      case 'verified': return theme.palette.success.main
      case 'failed': return theme.palette.error.main
      case 'expired': return theme.palette.warning.main
      default: return accentColor
    }
  }

  const getStatusText = () => {
    switch (otpState) {
      case 'verified': return 'SmartBoard Connected Successfully'
      case 'failed': return `Wrong OTP entered on board (${attemptCount}/5 attempts)`
      case 'expired': return 'OTP expired. Tap refresh to get a new code.'
      default: return 'Waiting for SmartBoard...'
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          overflow: 'hidden',
        },
      }}
    >
      {/* Header */}
      <Box sx={{ p: 3, pb: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="caption" sx={{ color: accentColor, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase' }}>
            Link to SmartBoard
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.5 }}>
            {subjectCode} — {subjectName}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {roomNumber} · {sectionId}
          </Typography>
        </Box>
        <IconButton onClick={onClose}>
          <X size={20} />
        </IconButton>
      </Box>

      {/* Connection Status */}
      <Box sx={{ px: 3, mt: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Box
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: otpState === 'verified' ? 'success.main' : otpState === 'failed' ? 'error.main' : wsConnected ? accentColor : 'warning.main',
            }}
          />
          <Typography variant="caption" color="text.secondary">
            {wsConnected ? 'Connected to server' : 'Connecting...'}
          </Typography>
        </Stack>
      </Box>

      {/* OTP Display */}
      <Box sx={{ p: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', flexDirection: 'column' }}>
        <Box sx={{ position: 'relative', mb: 3 }}>
          <CircularProgress
            variant="determinate"
            value={progress}
            size={180}
            thickness={3}
            sx={{
              color: getStatusColor(),
              transition: 'color 0.3s',
              '& .MuiCircularProgress-circle': { strokeLinecap: 'round' },
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              top: 0, left: 0, bottom: 0, right: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* OTP Digits */}
            <Stack direction="row" spacing={1}>
              {otpDigits.map((digit, i) => (
                <Box
                  key={i}
                  sx={{
                    width: 44,
                    height: 56,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 2,
                    bgcolor: alpha(accentColor, 0.1),
                    border: `1px solid ${alpha(accentColor, 0.3)}`,
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: '1.75rem',
                    fontWeight: 700,
                    color: otpState === 'expired' ? 'warning.main' : accentColor,
                    transition: 'all 0.3s',
                  }}
                >
                  {otpState === 'expired' ? '!' : digit}
                </Box>
              ))}
            </Stack>

            {/* Timer */}
            <Typography
              variant="caption"
              sx={{
                mt: 1.5,
                fontFamily: '"JetBrains Mono", monospace',
                fontWeight: 600,
                color: isUrgent ? 'error.main' : 'text.secondary',
                fontSize: '0.85rem',
              }}
            >
              {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} remaining
            </Typography>
          </Box>
        </Box>

        {/* Status Banner */}
        <Box
          sx={{
            width: '100%',
            p: 1.5,
            borderRadius: 2,
            bgcolor: alpha(getStatusColor(), 0.08),
            border: `1px solid ${alpha(getStatusColor(), 0.2)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 1,
            mb: 2,
          }}
        >
          {otpState === 'verified' ? (
            <CheckCircle size={18} color="success" />
          ) : otpState === 'failed' ? (
            <XCircle size={18} color="error" />
          ) : (
            <Wifi size={18} style={{ color: accentColor }} />
          )}
          <Typography variant="body2" sx={{ fontWeight: 600, color: getStatusColor() }}>
            {getStatusText()}
          </Typography>
        </Box>

        {/* Refresh Button */}
        {otpState !== 'verified' && (
          <Box
            component="button"
            onClick={handleRefresh}
            disabled={refreshMutation.isPending || otpState === 'active'}
            sx={{
              width: '100%',
              py: 1.5,
              px: 3,
              borderRadius: 2,
              border: 'none',
              background: refreshMutation.isPending
                ? alpha(accentColor, 0.3)
                : `linear-gradient(135deg, ${accentColor}, #14b8a6)`,
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.9rem',
              cursor: refreshMutation.isPending ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              transition: 'all 0.2s',
              '&:hover': {
                transform: refreshMutation.isPending ? 'none' : 'translateY(-1px)',
                boxShadow: `0 4px 20px ${alpha(accentColor, 0.4)}`,
              },
            }}
          >
            <RefreshCw size={16} className={refreshMutation.isPending ? 'animate-spin' : ''} />
            {refreshMutation.isPending ? 'Refreshing...' : 'Refresh Code'}
          </Box>
        )}
      </Box>
    </Dialog>
  )
}

export default OtpDisplayModal
