import { useState, useMemo } from 'react'
import { Box, Typography, Stack, Chip, Card, alpha, useTheme, Skeleton } from '@mui/material'
import { Play, Coffee, Moon, Clock, MapPin } from 'lucide-react'
import { useStartSession, useCurrentSessionState } from '../hooks/useFaculty'
import type { TimetableSlot, SessionStartResponse } from '../types'

interface SessionControlCardProps {
  schedule: TimetableSlot[]
  onStartSession: (data: SessionStartResponse, slot: TimetableSlot) => void
}

const getMinutesFromMidnight = (timeStr: string): number => {
  if (!timeStr) return 0
  const parts = timeStr.split(':')
  const h = parseInt(parts[0] || '0', 10)
  const m = parseInt(parts[1] || '0', 10)
  return h * 60 + m
}

const formatTime = (timeStr: string): string => {
  if (!timeStr) return '--:--'
  const [h, m] = timeStr.split(':')
  const hour = parseInt(h || '0', 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  const h12 = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
  return `${h12}:${m} ${ampm}`
}

const SessionControlCard = ({ schedule, onStartSession }: SessionControlCardProps) => {
  const theme = useTheme()
  const startSessionMutation = useStartSession()
  const { data: currentSession } = useCurrentSessionState()
  const [error, setError] = useState<string | null>(null)

  const now = new Date()
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const today = now.getDay() || 7

  const todaySchedule = useMemo(
    () =>
      schedule
        .filter((s) => s.day_of_week === today)
        .map((s) => ({
          ...s,
          startMinutes: getMinutesFromMidnight(s.start_time),
          endMinutes: getMinutesFromMidnight(s.end_time),
        }))
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [schedule, today]
  )

  const activeSlot = todaySchedule.find(
    (s) => currentMinutes >= s.startMinutes - 15 && currentMinutes <= s.endMinutes
  )

  const upcomingSlot = todaySchedule.find((s) => currentMinutes < s.startMinutes - 15)

  const isBreak = useMemo(() => {
    // Use explicit is_break flag from server if available
    if (activeSlot?.is_break) return true
    if (!activeSlot && !upcomingSlot) return false
    const lastEnd = todaySchedule.filter((s) => s.endMinutes <= currentMinutes).sort((a, b) => b.endMinutes - a.endMinutes)[0]
    if (lastEnd && upcomingSlot && currentMinutes < upcomingSlot.startMinutes - 15) return true
    return false
  }, [todaySchedule, currentMinutes, activeSlot, upcomingSlot])

  const allDone = !activeSlot && !upcomingSlot && todaySchedule.length > 0

  const handleStart = async (slot: TimetableSlot) => {
    setError(null)
    try {
      const data = await startSessionMutation.mutateAsync(String(slot.id))
      onStartSession(data, slot)
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: { message?: string } } } }
      setError(apiErr.response?.data?.detail?.message || 'Failed to start session.')
    }
  }

  const cardSx = {
    p: { xs: 2, sm: 2.5 },
    borderRadius: 2,
  }

  // Active session in progress
  if (currentSession?.state === 'igniting' || currentSession?.state === 'active') {
    return (
      <Card sx={{ ...cardSx, border: `1px solid ${alpha(theme.palette.success.main, 0.3)}`, bgcolor: alpha(theme.palette.success.main, 0.05) }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main' }} />
          <Typography variant="caption" sx={{ color: 'success.main', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
            Session Active
          </Typography>
        </Stack>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5, fontSize: { xs: '0.95rem', sm: '1.1rem' } }}>
          {currentSession.subject_code || 'Session'} — {currentSession.subject_name || 'In Progress'}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5, display: 'block' }}>
          Room {currentSession.room_number || '--'} · {currentSession.section_id || '--'}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Chip label={`${currentSession.present_count} present`} size="small" color="success" variant="outlined" sx={{ height: 22, fontSize: '0.7rem' }} />
          <Chip label={`${currentSession.absent_count} absent`} size="small" color="error" variant="outlined" sx={{ height: 22, fontSize: '0.7rem' }} />
        </Stack>
      </Card>
    )
  }

  // Loading
  if (startSessionMutation.isPending) {
    return (
      <Card sx={cardSx}>
        <Skeleton variant="text" width="40%" height={20} />
        <Skeleton variant="text" width="70%" height={20} />
        <Skeleton variant="rectangular" height={40} sx={{ mt: 1.5, borderRadius: 1.5 }} />
      </Card>
    )
  }

  // Break
  if (isBreak) {
    return (
      <Card sx={{ ...cardSx, border: `1px solid ${alpha(theme.palette.warning.main, 0.3)}`, bgcolor: alpha(theme.palette.warning.main, 0.05), textAlign: 'center' }}>
        <Coffee size={24} color={theme.palette.warning.main} style={{ marginBottom: 4 }} />
        <Typography variant="subtitle2" sx={{ color: 'warning.main', fontWeight: 700, fontSize: { xs: '0.85rem', sm: '0.95rem' } }}>
          BREAK
        </Typography>
        <Typography variant="caption" color="text.secondary">
          No session can be started during break
        </Typography>
      </Card>
    )
  }

  // End of day
  if (allDone) {
    return (
      <Card sx={{ ...cardSx, border: `1px solid ${alpha(theme.palette.info.main, 0.3)}`, bgcolor: alpha(theme.palette.info.main, 0.05), textAlign: 'center' }}>
        <Moon size={24} color={theme.palette.info.main} style={{ marginBottom: 4 }} />
        <Typography variant="subtitle2" sx={{ color: 'info.main', fontWeight: 700, fontSize: { xs: '0.85rem', sm: '0.95rem' } }}>
          END OF DAY
        </Typography>
        <Typography variant="caption" color="text.secondary">
          See you tomorrow!
        </Typography>
      </Card>
    )
  }

  // No classes today
  const slot = activeSlot || upcomingSlot
  if (!slot) {
    return (
      <Card sx={{ ...cardSx, border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`, bgcolor: alpha(theme.palette.primary.main, 0.03), textAlign: 'center' }}>
        <Clock size={22} color={theme.palette.text.secondary} style={{ marginBottom: 4 }} />
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600, fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
          No classes scheduled for today
        </Typography>
      </Card>
    )
  }

  const isActive = !!activeSlot
  const timeUntil = isActive ? 0 : slot.startMinutes - currentMinutes
  const timeLabel = isActive ? 'IN PROGRESS' : `Starts in ${timeUntil}m`

  return (
    <Card sx={{
      ...cardSx,
      border: `1px solid ${isActive ? alpha(theme.palette.success.main, 0.3) : alpha(theme.palette.primary.main, 0.12)}`,
      bgcolor: isActive ? alpha(theme.palette.success.main, 0.05) : alpha(theme.palette.primary.main, 0.03),
    }}>
      {/* Header */}
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Stack direction="row" spacing={0.75} alignItems="center">
          <Clock size={13} color={theme.palette.primary.main} />
          <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', fontSize: { xs: '0.6rem', sm: '0.7rem' } }}>
            {isActive ? 'Ongoing' : 'Upcoming'}
          </Typography>
        </Stack>
        <Chip
          label={timeLabel}
          size="small"
          color={isActive ? 'success' : 'primary'}
          variant="outlined"
          sx={{ height: 22, fontWeight: 700, fontSize: { xs: '0.6rem', sm: '0.7rem' } }}
        />
      </Stack>

      {/* Subject */}
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.25, fontSize: { xs: '0.95rem', sm: '1.05rem' } }}>
        {slot.subject_name || slot.course_code}
      </Typography>

      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, flexWrap: 'wrap' }}>
        <Chip label={slot.course_code} size="small" color="primary" variant="outlined" sx={{ height: 20, fontWeight: 600, fontSize: '0.65rem' }} />
        <Stack direction="row" spacing={0.5} alignItems="center">
          <MapPin size={11} color={theme.palette.text.secondary} />
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
            {slot.room_id || 'TBD'}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
          {slot.section_id}
        </Typography>
      </Stack>

      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5, fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
        {formatTime(slot.start_time)} — {formatTime(slot.end_time)}
      </Typography>

      {/* Error */}
      {error && (
        <Typography variant="caption" color="error" sx={{ display: 'block', mb: 1, textAlign: 'center', fontSize: '0.7rem' }}>
          {error}
        </Typography>
      )}

      {/* Action Button — FACULTY-005: being inside the slot's time window is
          not a running session; only block while a start request is in flight. */}
      <Box
        component="button"
        onClick={() => handleStart(slot)}
        disabled={startSessionMutation.isPending}
        sx={{
          width: '100%',
          py: { xs: 1, sm: 1.25 },
          px: 2,
          borderRadius: 1.5,
          border: 'none',
          background: isActive
            ? alpha(theme.palette.success.main, 0.15)
            : `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.primary.dark})`,
          color: isActive ? theme.palette.success.main : '#fff',
          fontWeight: 700,
          fontSize: { xs: '0.8rem', sm: '0.875rem' },
          cursor: isActive ? 'default' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 0.75,
          transition: 'all 0.2s',
          '&:hover': isActive ? {} : {
            transform: 'translateY(-1px)',
            boxShadow: `0 4px 16px ${alpha(theme.palette.primary.main, 0.35)}`,
          },
          '&:active': { transform: 'translateY(0)' },
        }}
      >
        <Play size={15} />
        {isActive ? 'Start Session (In Window)' : 'Start Session'}
      </Box>
    </Card>
  )
}

export default SessionControlCard
