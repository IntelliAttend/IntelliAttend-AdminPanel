import { useRef, useEffect, useMemo, useState } from 'react'
import { Box, Typography, Stack, Chip, alpha, useTheme } from '@mui/material'
import { MapPin, ChevronLeft, ChevronRight } from 'lucide-react'
import type { TimetableSlot } from '../types'

interface ScheduleCarouselProps {
  schedule: TimetableSlot[]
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

const ScheduleCarousel = ({ schedule }: ScheduleCarouselProps) => {
  useTheme()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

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

  const focusIndex = useMemo(() => {
    const activeIdx = todaySchedule.findIndex(
      (s) => currentMinutes >= s.startMinutes && currentMinutes <= s.endMinutes
    )
    if (activeIdx >= 0) return activeIdx
    const nextIdx = todaySchedule.findIndex((s) => currentMinutes < s.startMinutes)
    return nextIdx >= 0 ? nextIdx : Math.max(0, todaySchedule.length - 1)
  }, [todaySchedule, currentMinutes])

  // Auto-scroll to focus index
  useEffect(() => {
    if (!scrollRef.current || todaySchedule.length === 0) return
    const container = scrollRef.current
    const cardWidth = 280
    const gap = 16
    const targetScroll = focusIndex * (cardWidth + gap)
    container.scrollTo({ left: targetScroll, behavior: 'smooth' })
  }, [focusIndex, todaySchedule.length])

  // Check scroll bounds
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const check = () => {
      setCanScrollLeft(el.scrollLeft > 10)
      setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10)
    }
    check()
    el.addEventListener('scroll', check, { passive: true })
    return () => el.removeEventListener('scroll', check)
  }, [todaySchedule.length])

  const scroll = (dir: -1 | 1) => {
    scrollRef.current?.scrollBy({ left: dir * 300, behavior: 'smooth' })
  }

  if (todaySchedule.length === 0) {
    return (
      <Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, color: 'white' }}>
            Today's Schedule
          </Typography>
        </Stack>
        <Box
          sx={{
            p: 4,
            borderRadius: 3,
            bgcolor: alpha('#2DD4BF', 0.05),
            border: `1px solid ${alpha('#2DD4BF', 0.1)}`,
            textAlign: 'center',
          }}
        >
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)' }}>
            No classes scheduled for today
          </Typography>
        </Box>
      </Box>
    )
  }

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, color: 'white' }}>
          Today's Schedule
        </Typography>
        <Stack direction="row" spacing={0.5}>
          <Box
            onClick={() => scroll(-1)}
            sx={{
              width: 28,
              height: 28,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canScrollLeft ? 'pointer' : 'default',
              bgcolor: alpha('#2DD4BF', 0.1),
              opacity: canScrollLeft ? 1 : 0.3,
              transition: 'all 0.2s',
              '&:hover': canScrollLeft ? { bgcolor: alpha('#2DD4BF', 0.2) } : {},
            }}
          >
            <ChevronLeft size={16} color="#2DD4BF" />
          </Box>
          <Box
            onClick={() => scroll(1)}
            sx={{
              width: 28,
              height: 28,
              borderRadius: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canScrollRight ? 'pointer' : 'default',
              bgcolor: alpha('#2DD4BF', 0.1),
              opacity: canScrollRight ? 1 : 0.3,
              transition: 'all 0.2s',
              '&:hover': canScrollRight ? { bgcolor: alpha('#2DD4BF', 0.2) } : {},
            }}
          >
            <ChevronRight size={16} color="#2DD4BF" />
          </Box>
        </Stack>
      </Stack>

      {/* Carousel */}
      <Box
        ref={scrollRef}
        sx={{
          display: 'flex',
          gap: 2,
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          scrollbarWidth: 'none',
          pb: 1,
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        {todaySchedule.map((slot, idx) => {
          const isActive = currentMinutes >= slot.startMinutes && currentMinutes <= slot.endMinutes
          const isPast = currentMinutes > slot.endMinutes
          const isCurrent = idx === focusIndex

          return (
            <Box
              key={slot.id}
              sx={{
                minWidth: 260,
                maxWidth: 260,
                scrollSnapAlign: 'start',
                p: 2.5,
                borderRadius: 3,
                bgcolor: isActive
                  ? alpha('#2DD4BF', 0.12)
                  : isPast
                    ? alpha('#ffffff', 0.03)
                    : alpha('#ffffff', 0.05),
                border: `1px solid ${
                  isActive
                    ? alpha('#2DD4BF', 0.3)
                    : isCurrent
                      ? alpha('#2DD4BF', 0.15)
                      : alpha('#ffffff', 0.08)
                }`,
                transition: 'all 0.3s',
                position: 'relative',
                overflow: 'hidden',
                '&::before': isActive
                  ? {
                      content: '""',
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 3,
                      background: 'linear-gradient(90deg, #2DD4BF, #14b8a6)',
                    }
                  : {},
              }}
            >
              {/* Time Badge */}
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.5,
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 1.5,
                  bgcolor: isActive ? alpha('#2DD4BF', 0.2) : alpha('#ffffff', 0.08),
                  backdropFilter: 'blur(8px)',
                  mb: 1.5,
                }}
              >
                <Typography
                  variant="caption"
                  sx={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    color: isActive ? '#2DD4BF' : 'rgba(255,255,255,0.7)',
                  }}
                >
                  {formatTime(slot.start_time)}
                </Typography>
              </Box>

              {/* Subject */}
              <Typography
                variant="body1"
                sx={{
                  fontWeight: 700,
                  color: isPast ? 'rgba(255,255,255,0.4)' : 'white',
                  mb: 0.5,
                  lineHeight: 1.3,
                }}
              >
                {slot.subject_name || slot.course_code}
              </Typography>

              <Typography
                variant="caption"
                sx={{
                  color: isPast ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.5)',
                  display: 'block',
                  mb: 1.5,
                }}
              >
                {slot.course_code}
              </Typography>

              {/* Footer */}
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Stack direction="row" spacing={0.5} alignItems="center">
                  <MapPin size={11} color={isPast ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.4)'} />
                  <Typography
                    variant="caption"
                    sx={{ color: isPast ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.4)' }}
                  >
                    {slot.room_id || 'TBD'}
                  </Typography>
                </Stack>
                <Chip
                  label={slot.section_id}
                  size="small"
                  sx={{
                    height: 18,
                    fontSize: '0.6rem',
                    fontWeight: 600,
                    bgcolor: isPast ? alpha('#ffffff', 0.05) : alpha('#2DD4BF', 0.1),
                    color: isPast ? 'rgba(255,255,255,0.3)' : '#2DD4BF',
                  }}
                />
              </Stack>

              {/* Status indicator */}
              {isActive && (
                <Box sx={{ position: 'absolute', top: 12, right: 12 }}>
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: '#22c55e',
                      boxShadow: '0 0 8px #22c55e',
                      animation: 'pulse 2s infinite',
                      '@keyframes pulse': {
                        '0%, 100%': { opacity: 1 },
                        '50%': { opacity: 0.5 },
                      },
                    }}
                  />
                </Box>
              )}
            </Box>
          )
        })}
      </Box>

      {/* Page Dots */}
      <Stack direction="row" justifyContent="center" spacing={0.75} sx={{ mt: 2 }}>
        {todaySchedule.map((_, idx) => (
          <Box
            key={idx}
            sx={{
              width: idx === focusIndex ? 20 : 6,
              height: 6,
              borderRadius: 3,
              bgcolor: idx === focusIndex ? '#2DD4BF' : alpha('#ffffff', 0.2),
              transition: 'all 0.3s',
            }}
          />
        ))}
      </Stack>
    </Box>
  )
}

export default ScheduleCarousel
