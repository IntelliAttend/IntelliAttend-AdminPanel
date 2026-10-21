import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress,
  Stack, Button, TablePagination, alpha, useTheme, Grid, IconButton, TextField
} from '@mui/material'
import {
  BookOpen, RefreshCw, Building2, Clock, Calendar,
  CheckCircle2, AlertTriangle, Hourglass, Activity, Lock,
  ChevronLeft, ChevronRight
} from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import { useSessions } from '../hooks/useApi'

export const Sessions: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  // Date range for session listing. Defaults to a window that includes both
  // recent (live) sessions AND historical backfilled sessions so admins can
  // navigate to past months (e.g. July-August backfill) from the list.
  const [dateFrom, setDateFrom] = useState<string>(() => {
    const d = new Date()
    d.setMonth(d.getMonth() - 3)
    return d.toISOString().slice(0, 10)
  })
  const [dateTo, setDateTo] = useState<string>(() => new Date().toISOString().slice(0, 10))
  const { data: sessions, isLoading, isFetching, error } = useSessions(
    10000,
    0,
    { date_from: dateFrom, date_to: dateTo },
  )
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const [subjectIndex, setSubjectIndex] = useState<number>(0)
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(20)

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])

  const getStatusConfig = (status: string) => {
    const s = status.toLowerCase()
    if (s === 'active') {
      return {
        color: '#10b981',
        bg: alpha('#10b981', 0.12),
        icon: <CheckCircle2 size={13} />,
      }
    }
    if (s === 'scheduled') {
      return {
        color: '#0284c7',
        bg: alpha('#0284c7', 0.12),
        icon: <Hourglass size={13} />,
      }
    }
    if (s === 'igniting') {
      return {
        color: '#f59e0b',
        bg: alpha('#f59e0b', 0.12),
        icon: <AlertTriangle size={13} />,
      }
    }
    if (s === 'closed') {
      return {
        color: '#71717a',
        bg: alpha('#71717a', 0.1),
        icon: <Lock size={13} />,
      }
    }
    return {
      color: '#71717a',
      bg: alpha('#71717a', 0.12),
      icon: <Clock size={13} />,
    }
  }

  const subjectList = useMemo(() => {
    const map: Record<string, number> = {}
    sessions?.forEach((s) => {
      const name = s.subject_name || s.course_code || 'General Lecture'
      map[name] = (map[name] || 0) + 1
    })
    const sorted = Object.entries(map).sort((a, b) => b[1] - a[1])
    return [
      { name: 'All Subjects', count: sessions?.length || 0 },
      ...sorted.map(([name, count]) => ({ name, count }))
    ]
  }, [sessions])

  // Keep index within range if session list changes
  const activeSubject = subjectList[subjectIndex] || subjectList[0] || { name: 'All Subjects', count: 0 }

  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('right')
  const lastSwipeTimeRef = useRef<number>(0)
  const touchStartXRef = useRef<number | null>(null)

  const handlePrevSubject = () => {
    setSlideDirection('left')
    setSubjectIndex((prev) => (prev > 0 ? prev - 1 : subjectList.length - 1))
    setPage(0)
  }

  const handleNextSubject = () => {
    setSlideDirection('right')
    setSubjectIndex((prev) => (prev < subjectList.length - 1 ? prev + 1 : 0))
    setPage(0)
  }

  // ── Trackpad horizontal swipe handler (2 fingers) ──────────────
  const handleWheel = (e: React.WheelEvent) => {
    const currentTime = Date.now()
    if (currentTime - lastSwipeTimeRef.current < 250) return
    const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0)
    if (Math.abs(dx) > 6) {
      if (dx > 6) {
        handleNextSubject()
        lastSwipeTimeRef.current = currentTime
      } else if (dx < -6) {
        handlePrevSubject()
        lastSwipeTimeRef.current = currentTime
      }
    }
  }

  // ── Touch swipe handlers ───────────────────────────────────────
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return
    const touchEndX = e.changedTouches[0].clientX
    const diffX = touchStartXRef.current - touchEndX
    if (Math.abs(diffX) > 25) {
      if (diffX > 25) handleNextSubject()
      else handlePrevSubject()
    }
    touchStartXRef.current = null
  }

  const metrics = useMemo(() => {
    if (!sessions) return { total: 0, active: 0, completed: 0, scheduled: 0 }
    return {
      total: sessions.length,
      active: sessions.filter((s) => s.status === 'active').length,
      completed: sessions.filter((s) => s.status === 'completed').length,
      scheduled: sessions.filter((s) => s.status === 'scheduled').length,
    }
  }, [sessions])

  const buildingStats = useMemo(() => {
    if (!sessions) return []
    const stats: Record<string, { total: number; active: number }> = {}
    sessions.forEach((s) => {
      const building = s.room_id || 'Unassigned'
      if (!stats[building]) stats[building] = { total: 0, active: 0 }
      stats[building].total++
      if (s.status === 'active') stats[building].active++
    })
    return Object.entries(stats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8)
  }, [sessions])

  const rows = useMemo(() => {
    return (sessions || []).filter((s) => {
      if (filterStatus !== 'All' && s.status !== filterStatus) return false
      if (activeSubject.name !== 'All Subjects') {
        const name = s.subject_name || s.course_code || 'General Lecture'
        if (name !== activeSubject.name) return false
      }
      return true
    }).sort((a, b) => {
      const statusOrder: Record<string, number> = { active: 0, igniting: 1, completed: 2, scheduled: 3 }
      const sa = statusOrder[a.status?.toLowerCase()] ?? 9
      const sb = statusOrder[b.status?.toLowerCase()] ?? 9
      if (sa !== sb) return sa - sb
      const ta = a.started_at || a.created_at || ''
      const tb = b.started_at || b.created_at || ''
      return tb.localeCompare(ta)
    })
  }, [sessions, filterStatus, activeSubject.name])

  const paginatedRows = useMemo(() => {
    return rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
  }, [rows, page, rowsPerPage])

  const getRelativeTime = (timestamp: string | null | undefined) => {
    if (!timestamp) return 'Never'
    const diff = now - new Date(timestamp).getTime()
    const minutes = Math.floor(diff / 60000)
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  const METRIC_CARDS = [
    { label: 'Total Sessions', key: 'total', icon: <BookOpen size={17} />, color: brandTeal },
    { label: 'Active Now', key: 'active', icon: <Activity size={17} />, color: '#10b981' },
    { label: 'Scheduled', key: 'scheduled', icon: <Calendar size={17} />, color: '#0284c7' },
    { label: 'Completed', key: 'completed', icon: <CheckCircle2 size={17} />, color: '#71717a' },
  ]

  const basePath = location.pathname.replace(/\/sessions\/?$/, '')

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Academic Sessions
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Monitor and manage all active, scheduled, and completed sessions.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          size="small"
          startIcon={<RefreshCw size={14} className={isFetching ? 'spin' : ''} />}
          onClick={() => queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] })}
          disabled={isFetching}
          sx={{
            borderRadius: 2,
            fontSize: '0.78rem',
            fontWeight: 500,
            borderColor: border,
            color: 'text.secondary'
          }}
        >
          {isFetching ? 'Syncing...' : 'Sync Data'}
        </Button>
      </Box>
      </Reveal>

      {/* ── Date Range Filter ─────────────────────────────────────────── */}
      <Reveal as="div" delay={0.1} y={9}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mt: 2, mb: 0.5 }}>
        <TextField
          label="From Date"
          type="date"
          size="small"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); setPage(0) }}
          InputLabelProps={{ shrink: true }}
          sx={{ width: 160 }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>to</Typography>
        <TextField
          label="To Date"
          type="date"
          size="small"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); setPage(0) }}
          InputLabelProps={{ shrink: true }}
          sx={{ width: 160 }}
        />
        <Button
          size="small"
          variant="text"
          startIcon={<Calendar size={14} />}
          onClick={() => {
            const d = new Date()
            d.setMonth(d.getMonth() - 3)
            setDateFrom(d.toISOString().slice(0, 10))
            setDateTo(new Date().toISOString().slice(0, 10))
            setPage(0)
          }}
          sx={{ borderRadius: 2, fontSize: '0.78rem', color: 'text.secondary', textTransform: 'none' }}
        >
          Reset (3 mo)
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.78rem', ml: 'auto' }}>
          {sessions?.length ?? 0} sessions in range
        </Typography>
      </Box>
      </Reveal>

      {error && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Failed to load sessions. {(error as Error)?.message || 'Sign in to view data.'}
        </Alert>
        </Reveal>
      )}

      {/* ── Metrics Grid ─────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        {METRIC_CARDS.map((m) => {
          const isSelected = (m.key === 'total' && filterStatus === 'All') || filterStatus.toLowerCase() === m.key
          return (
            <Card
              key={m.key}
              onClick={() => {
                if (m.key === 'total') setFilterStatus('All')
                else setFilterStatus(m.key === 'active' ? 'active' : m.key === 'completed' ? 'completed' : 'scheduled')
                setPage(0)
              }}
              sx={{
                p: 1.75,
                cursor: 'pointer',
                borderRadius: 2.5,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: isSelected ? m.color : border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                transition: 'all 0.15s ease',
                '&:hover': { borderColor: m.color }
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 2,
                  bgcolor: alpha(m.color, 0.12),
                  color: m.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                {m.icon}
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.1, color: 'text.primary', mb: 0.25 }}>
                  {metrics[m.key as keyof typeof metrics]}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.7rem' }}>
                  {m.label}
                </Typography>
              </Box>
            </Card>
          )
        })}
      </Box>
      </Reveal>

      {/* ── Main 2-Column Content ────────────────────────────────────── */}
      <Reveal as="div" delay={0.26} y={9}>
      <Grid container spacing={2.5}>
        {/* Left Column: Session Feed */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={1.75}>
            {/* ── Single Subject Switcher (Clean, borderless, drag & trackpad swipe) ────── */}
            <Box
              onWheel={handleWheel}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                mx: 'auto',
                alignSelf: 'center',
                width: 'fit-content',
                maxWidth: '100%',
                p: 0.5,
                px: 1,
                borderRadius: 2,
                bgcolor: 'transparent',
                gap: 1.5,
                userSelect: 'none'
              }}
            >
              <IconButton
                size="small"
                onClick={handlePrevSubject}
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: 2,
                  bgcolor: headerBg,
                  color: 'text.secondary',
                  border: `1px solid ${border}`,
                  flexShrink: 0,
                  cursor: 'pointer',
                  '&:hover': { bgcolor: alpha(brandTeal, 0.12), color: brandTeal, borderColor: brandTeal }
                }}
              >
                <ChevronLeft size={16} />
              </IconButton>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSubject.name}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={(_, info) => {
                    if (info.offset.x > 20) handlePrevSubject()
                    else if (info.offset.x < -20) handleNextSubject()
                  }}
                  initial={{ opacity: 0, x: slideDirection === 'right' ? 10 : -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: slideDirection === 'right' ? -10 : 10 }}
                  transition={{ duration: 0.14 }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    paddingLeft: 8,
                    paddingRight: 8,
                    minWidth: 0,
                    overflow: 'hidden',
                    cursor: 'grab'
                  }}
                >
                  <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.9rem', color: 'text.primary', maxWidth: { xs: 100, sm: 260 }, textOverflow: 'ellipsis' }}>
                    {activeSubject.name}
                  </Typography>
                  <Chip
                    label={`${activeSubject.count}`}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      bgcolor: alpha(brandTeal, 0.14),
                      color: brandTeal,
                      border: 'none',
                      px: 0.3
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', flexShrink: 0 }}>
                    ({subjectIndex + 1}/{subjectList.length})
                  </Typography>
                </motion.div>
              </AnimatePresence>

              <IconButton
                size="small"
                onClick={handleNextSubject}
                sx={{
                  width: 30,
                  height: 30,
                  borderRadius: 2,
                  bgcolor: headerBg,
                  color: 'text.secondary',
                  border: `1px solid ${border}`,
                  flexShrink: 0,
                  cursor: 'pointer',
                  '&:hover': { bgcolor: alpha(brandTeal, 0.12), color: brandTeal, borderColor: brandTeal }
                }}
              >
                <ChevronRight size={16} />
              </IconButton>
            </Box>

            {/* Sessions Feed */}
            {isLoading && rows.length === 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                <CircularProgress size={28} />
              </Box>
            )}

            {!isLoading && rows.length === 0 && (
              <Card sx={{ p: 6, textAlign: 'center', borderRadius: 2.5, border: '1px dashed', borderColor: border, bgcolor: 'transparent', boxShadow: 'none' }}>
                <Clock size={32} color={theme.palette.text.disabled} style={{ margin: '0 auto 12px' }} />
                <Typography variant="subtitle2" color="text.secondary">No Sessions Found for {activeSubject.name}</Typography>
                <Typography variant="caption" color="text.disabled">Click Left or Right arrows above to view other subjects.</Typography>
              </Card>
            )}

            <AnimatePresence>
              <Stack spacing={1.5}>
                {paginatedRows.map((session) => {
                  const statusCfg = getStatusConfig(session.status)
                  return (
                    <Card
                      key={session.id}
                      onClick={() => navigate(`${basePath}/sessions/${session.id}`)}
                      sx={{
                        p: 1.75,
                        cursor: 'pointer',
                        borderRadius: 2.5,
                        boxShadow: 'none',
                        border: '1px solid',
                        borderColor: border,
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        transition: 'all 0.15s ease',
                        '&:hover': {
                          borderColor: brandTeal,
                          bgcolor: isDark ? '#18181b' : '#fafafa'
                        },
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1, gap: 1 }}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, fontSize: '0.95rem', color: 'text.primary' }}>
                            {session.subject_name || session.course_code || 'Academic Lecture'}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                            {session.course_code} · {session.section_id} {session.session_type ? `· ${session.session_type}` : ''}
                          </Typography>
                        </Box>

                        <Chip
                          icon={statusCfg.icon as React.ReactElement}
                          label={session.status}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.68rem',
                            fontWeight: 500,
                            bgcolor: statusCfg.bg,
                            color: statusCfg.color,
                            border: 'none',
                            textTransform: 'capitalize',
                            '& .MuiChip-icon': { color: statusCfg.color }
                          }}
                        />
                      </Box>

                      {/* Metadata row */}
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 1, pt: 1.5, borderTop: '1px solid', borderColor: border }}>
                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.64rem', letterSpacing: 0.5 }}>FACULTY</Typography>
                          <Typography variant="caption" noWrap sx={{ fontWeight: 600, fontSize: '0.76rem', display: 'block', mt: 0.25 }}>{session.faculty_id || '-'}</Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.64rem', letterSpacing: 0.5 }}>ROOM</Typography>
                          <Typography variant="caption" noWrap sx={{ fontWeight: 600, fontSize: '0.76rem', display: 'block', mt: 0.25 }}>{session.room_id || '-'}</Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.64rem', letterSpacing: 0.5 }}>PRESENT</Typography>
                          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.76rem', color: session.present_count ? '#10b981' : 'text.primary', display: 'block', mt: 0.25 }}>
                            {session.present_count ?? 0}
                          </Typography>
                        </Box>
                        <Box>
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.64rem', letterSpacing: 0.5 }}>ABSENT</Typography>
                          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.76rem', color: session.absent_count ? '#ef4444' : 'text.primary', display: 'block', mt: 0.25 }}>
                            {session.absent_count ?? 0}
                          </Typography>
                        </Box>
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.64rem', letterSpacing: 0.5 }}>TIME</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', display: 'block', mt: 0.25 }}>
                            {session.slot_start_time
                              ? (() => {
                                  const [h, m] = session.slot_start_time.split(':')
                                  const hr = parseInt(h, 10)
                                  return `${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`
                                })()
                              : getRelativeTime(session.started_at || session.created_at)
                            }
                          </Typography>
                        </Box>
                      </Box>
                    </Card>
                  )
                })}
              </Stack>
            </AnimatePresence>

            <TablePagination
              component="div"
              count={rows.length}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10))
                setPage(0)
              }}
              sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
            />
          </Stack>
        </Grid>

        {/* Right Column: Session Breakdown by Room */}
        <Grid size={{ xs: 12, lg: 4 }}>
          {buildingStats.length > 0 && (
            <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', position: { lg: 'sticky' }, top: { lg: 16 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.75 }}>
                <Building2 size={16} color={brandTeal} />
                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Sessions by Room
                </Typography>
              </Box>

              <Stack spacing={1.25}>
                {buildingStats.map((room) => {
                  const pct = room.total > 0 ? Math.round((room.active / room.total) * 100) : 0
                  const isHigh = pct >= 80
                  const isMed = pct >= 40 && pct < 80
                  const progressColor = isHigh ? '#10b981' : isMed ? '#f59e0b' : '#71717a'

                  return (
                    <Box
                      key={room.name}
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        bgcolor: headerBg,
                        border: `1px solid ${border}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.75
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem' }}>{room.name}</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: progressColor, fontSize: '0.72rem' }}>
                          {room.active} active
                        </Typography>
                      </Box>

                      <Box sx={{ height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0', overflow: 'hidden' }}>
                        <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 99, bgcolor: progressColor, transition: 'width 0.3s' }} />
                      </Box>

                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                        {room.active} of {room.total} sessions active
                      </Typography>
                    </Box>
                  )
                })}
              </Stack>
            </Card>
          )}
        </Grid>
      </Grid>
      </Reveal>
    </Box>
  )
}

export default Sessions
