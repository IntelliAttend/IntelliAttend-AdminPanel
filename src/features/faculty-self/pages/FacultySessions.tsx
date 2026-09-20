import { useState, useMemo, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import {
  Box, Typography, Card, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TablePagination, Dialog, DialogContent, Button,
  LinearProgress, alpha, useTheme, Grid,
  CircularProgress, Stack, Snackbar,
} from '@mui/material'
import {
  Calendar, Clock, MapPin, Users,
  BookOpen, TrendingUp, Activity,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  useFacultySessionHistory,
  useStartSession, useFacultyTimetable,
} from '../hooks/useFaculty'
import { getSessionId, toCanonicalSession } from '@features/sessions/lib/sessionIdentity'
import { formatSectionLabel } from '@shared/utils/sectionLabel'
import apiClient from '@config/apiClient'

// ─── Status config ─────────────────────────────────────────────────────────────
const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE:    { label: 'Live',      color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  IGNITING:  { label: 'Starting', color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  CLOSED:    { label: 'Completed',color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  EXPIRED:   { label: 'Expired',  color: '#EF4444', bg: 'rgba(239,68,68,0.12)'  },
}

const fmtTime = (iso?: string) => iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'
const fmtDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '--'
const fmtDuration = (start?: string, end?: string) => {
  if (!start) return '--'
  const ms = (end ? new Date(end) : new Date()).getTime() - new Date(start).getTime()
  const m = Math.floor(ms / 60000)
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.06 } } }
const itemVariants = { hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35 } } }

// ─── Component ─────────────────────────────────────────────────────────────────
const FacultySessions = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPageState] = useState(() => {
    const p = parseInt(searchParams.get('page') || '0', 10)
    return Number.isFinite(p) && p >= 0 ? p : 0
  })
  const [rowsPerPage, setRowsPerPageState] = useState(() => {
    const r = parseInt(searchParams.get('rows') || '10', 10)
    return [10, 25, 50, 100].includes(r) ? r : 10
  })
  const [startOpen, setStartOpen] = useState(false)
  const [chosenSlot, setChosenSlot] = useState('')
  const [snack, setSnack] = useState<string | null>(null)

  const setPage = useCallback((p: number) => {
    setPageState(p)
    setSearchParams(prev => { prev.set('page', String(p)); return prev }, { replace: true })
  }, [setSearchParams])

  const setRowsPerPage = useCallback((r: number) => {
    setRowsPerPageState(r)
    setSearchParams(prev => { prev.set('rows', String(r)); prev.set('page', '0'); return prev }, { replace: true })
  }, [setSearchParams])

  const { data: timetable = [] } = useFacultyTimetable()
  const startSession = useStartSession()

  const { data: apiData, isLoading } = useFacultySessionHistory(rowsPerPage, page * rowsPerPage)

  // Batch-fetch attendance summaries for each session on the current page,
  // keyed by the real backend session ID (same identity Admin Sessions uses).
  const rawSessions: any[] = apiData?.sessions || []
  const sessionIds = rawSessions.map((s: any) => getSessionId(s))
  const attendanceResults = useQueries({
    queries: sessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present: number; absent: number; total_students: number } | null
      },
      enabled: !!id,
      staleTime: 60_000,
    })),
  })
  const attendanceById = new Map<string, { present: number; absent: number; total_students: number } | null | undefined>()
  sessionIds.forEach((id: string, idx: number) => {
    if (id) attendanceById.set(id, attendanceResults[idx]?.data)
  })

  // Build timetable lookup to resolve subject_name (session history API doesn't return it)
  const timetableLookup = useMemo(() => {
    const map = new Map<string, { subject_name: string; room_id: string | null }>()
    for (const slot of timetable as any[]) {
      map.set(`${slot.course_code}__${slot.section_id}`, {
        subject_name: slot.subject_name,
        room_id: slot.room_id,
      })
    }
    return map
  }, [timetable])

  // Merge real attendance data from attendance-summary into sessions.
  // id is normalized from the real backend field (session_id ?? id) so every
  // row resolves to the exact Admin Sessions record.
  const sessions: any[] = rawSessions.map((s: any) => {
    const canon = toCanonicalSession(s)
    const key = `${canon.course_code}__${canon.section_id}`
    const timetableEntry = timetableLookup.get(key)
    const att = attendanceById.get(canon.id || getSessionId(s))
    return {
      ...s,
      id: canon.id || s.id,
      present: att?.present ?? s.present_count ?? 0,
      absent: att?.absent ?? s.absent_count ?? 0,
      total: att?.total_students ?? s.total_count ?? 0,
      subject_name: timetableEntry?.subject_name || canon.subject_name || s.course_code,
      room_id: s.room_id ?? timetableEntry?.room_id ?? canon.room_id ?? null,
    }
  })

  const liveSession = sessions.find(s => s.status === 'ACTIVE' || s.status === 'active')
  const totalSessions  = apiData?.total ?? sessions.length
  const totalPresent   = sessions.reduce((a, s) => a + (Number(s.present) || 0), 0)
  const sessionsWithAtt = sessions.filter(s => Number(s.total) > 0)
  const avgPct = sessionsWithAtt.length
    ? (sessionsWithAtt.reduce((a, s) => a + (Number(s.present) / Number(s.total)) * 100, 0) / sessionsWithAtt.length).toFixed(1)
    : '0'

  const kpis = [
    { label: 'Total Sessions',   value: totalSessions,      icon: BookOpen,   color: '#6366f1' },
    { label: 'Avg Attendance',   value: `${avgPct}%`,       icon: TrendingUp, color: '#10B981' },
    { label: 'Students Reached', value: totalPresent,       icon: Users,      color: '#F59E0B' },
    { label: 'Live Right Now',   value: liveSession ? 1 : 0,icon: Activity,   color: '#EF4444' },
  ]

  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.03) : '#f8fafc'

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <Box component={motion.div} variants={itemVariants}>
        <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Session History</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Review and manage all your class sessions.
        </Typography>
      </Box>

      {/* ── KPI strip ──────────────────────────────────────────────────────── */}
      <Grid container spacing={2} component={motion.div} variants={itemVariants}>
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <Grid key={label} size={{ xs: 6, sm: 3 }}>
            <Card sx={{
              p: 2.5, borderRadius: 3, boxShadow: 'none',
              border: '1px solid', borderColor: border,
              display: 'flex', alignItems: 'center', gap: 2,
              transition: 'border-color 0.2s',
              '&:hover': { borderColor: alpha(color, 0.45) },
            }}>
              <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(color, 0.1), flexShrink: 0 }}>
                <Icon size={20} color={color} strokeWidth={1.8} />
              </Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1 }}>{value}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>{label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ── Live session banner ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {liveSession && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.3 }}
          >
            <Card sx={{
              p: 2.5, borderRadius: 3, boxShadow: 'none',
              border: '1.5px solid', borderColor: alpha('#10B981', 0.4),
              bgcolor: isDark ? alpha('#10B981', 0.06) : alpha('#10B981', 0.04),
              display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2,
            }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
                <motion.div
                  animate={{ scale: [1, 1.2, 1], opacity: [1, 0.6, 1] }}
                  transition={{ repeat: Infinity, duration: 1.6 }}
                >
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#10B981', boxShadow: '0 0 8px #10B981' }} />
                </motion.div>
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#10B981' }}>
                    Session in Progress — {liveSession.subject_name || liveSession.course_code} · {formatSectionLabel(liveSession.section_id)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    <Clock size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
                    Started {fmtTime(liveSession.started_at)} · {fmtDuration(liveSession.started_at)} elapsed
                    &nbsp;·&nbsp;
                    <MapPin size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
                    {liveSession.room_id}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: '#10B981', lineHeight: 1 }}>{liveSession.present}<Typography component="span" variant="caption" color="text.disabled">/{liveSession.total}</Typography></Typography>
                  <Typography variant="caption" color="text.secondary">present</Typography>
                </Box>
              </Box>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Sessions Table ──────────────────────────────────────────────────── */}
      <Box component={motion.div} variants={itemVariants}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: '0.7rem' }}>
          All Sessions
        </Typography>
        <TableContainer component={Card} sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, overflowX: 'auto', display: { xs: 'none', sm: 'block' } }}>
          <Table sx={{ tableLayout: 'fixed' }}>
            {/* thead */}
            <TableHead>
              <TableRow sx={{ bgcolor: headerBg }}>
                {[
                  { label: 'Date',          width: '16%' },
                  { label: 'Course & Section', width: '19%' },
                  { label: 'Room',          width: '18%' },
                  { label: 'Attendance',    width: '24%' },
                  { label: 'Status',        width: '10%' },
                  { label: 'View Details',  width: '13%' },
                ].map(({ label, width }) => (
                  <TableCell key={label} sx={{ width, fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap', py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                    {label === 'Room' ? <Box sx={{ px: 1 }}>{label}</Box> : label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            {/* tbody */}
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, px: 2, boxSizing: 'border-box' }}>
                    <CircularProgress size={24} />
                  </TableCell>
                </TableRow>
              ) : sessions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, px: 2, boxSizing: 'border-box' }}>
                    <Typography variant="body2" color="text.secondary">No sessions found.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
              sessions.map((s: any, idx: number) => {
                const cfg    = STATUS[s.status] ?? STATUS.CLOSED
                const isLive = s.status === 'ACTIVE'
                const pct    = s.total ? (s.present / s.total) * 100 : 0
                const barColor = pct >= 80 ? '#10B981' : pct >= 60 ? '#F59E0B' : '#EF4444'

                return (
                  <TableRow
                    key={s.id}
                    component={motion.tr}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.04 }}
                    hover
                    onClick={() => navigate(`/dashboard/faculty/sessions/${s.id}`)}
                    sx={{
                      cursor: 'pointer',
                      borderBottom: '1px solid', borderColor: isDark ? alpha('#fff', 0.06) : '#eef1f6',
                      '&:last-child td': { borderBottom: 'none' },
                      '&:hover': { bgcolor: isDark ? alpha('#fff', 0.03) : alpha('#0d9488', 0.03) },
                      ...(isLive && { bgcolor: isDark ? alpha('#10B981', 0.03) : alpha('#10B981', 0.02) }),
                    }}
                  >
                    {/* Date */}
                    <TableCell sx={{ py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                        <Calendar size={13} color={theme.palette.text.disabled} strokeWidth={1.8} />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap', display: 'block' }}>{fmtDate(s.created_at)}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <Clock size={10} strokeWidth={2} />
                            {fmtTime(s.started_at)}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Course & Section */}
                    <TableCell sx={{ py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.subject_name}</Typography>
                        <Box sx={{
                          display: 'inline-flex', mt: 0.5, px: 1, py: 0.25, borderRadius: 1,
                          bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#0d9488', 0.06),
                          border: '1px solid', borderColor: isDark ? alpha('#fff', 0.08) : alpha('#0d9488', 0.12),
                        }}>
                          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', color: isDark ? alpha('#fff', 0.7) : 'text.secondary', whiteSpace: 'nowrap' }}>
                            {formatSectionLabel(s.section_id)}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Room */}
                    <TableCell sx={{ py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                      <Box sx={{
                        display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.25, borderRadius: 1,
                        bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#0d9488', 0.06),
                        border: '1px solid', borderColor: isDark ? alpha('#fff', 0.08) : alpha('#0d9488', 0.12),
                        maxWidth: '100%',
                      }}>
                        <MapPin size={11} color={isDark ? alpha('#fff', 0.4) : theme.palette.text.disabled} />
                        <Typography variant="caption" sx={{ whiteSpace: 'nowrap', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', color: isDark ? alpha('#fff', 0.7) : 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {s.room_id ?? '—'}
                        </Typography>
                      </Box>
                    </TableCell>

                    {/* Attendance */}
                    <TableCell sx={{ py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1, whiteSpace: 'nowrap' }}>
                            {s.present}<Typography component="span" variant="caption" color="text.disabled"> / {s.total}</Typography>
                          </Typography>
                          <Typography variant="caption" sx={{ fontWeight: 700, color: barColor, whiteSpace: 'nowrap' }}>{pct.toFixed(0)}%</Typography>
                        </Box>
                        <LinearProgress
                          variant="determinate"
                          value={pct}
                          sx={{
                            height: 4, borderRadius: 99,
                            bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                            '& .MuiLinearProgress-bar': { bgcolor: barColor, borderRadius: 99 },
                          }}
                        />
                      </Box>
                    </TableCell>

                    {/* Status */}
                    <TableCell sx={{ py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                      <Chip
                        size="small"
                        label={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            {isLive && (
                              <motion.div
                                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                                transition={{ repeat: Infinity, duration: 1.4 }}
                                style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: cfg.color }}
                              />
                            )}
                            {cfg.label}
                          </Box>
                        }
                        sx={{
                          fontWeight: 700, fontSize: '0.7rem', height: 24, borderRadius: 1.5,
                          bgcolor: cfg.bg, color: cfg.color, border: 'none',
                        }}
                      />
                    </TableCell>

                    {/* Actions */}
                    <TableCell sx={{ py: 1.75, px: 2, verticalAlign: 'middle', boxSizing: 'border-box', overflow: 'hidden' }}>
                      {!isLive && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/faculty/sessions/${s.id}`); }}
                          sx={{
                            fontWeight: 700, borderRadius: 2, fontSize: '0.72rem', textTransform: 'none', whiteSpace: 'nowrap',
                            borderColor: isDark ? alpha('#fff', 0.15) : alpha('#0d9488', 0.3),
                            color: isDark ? alpha('#fff', 0.8) : '#0d9488',
                            transition: 'all 0.2s ease',
                            '&:hover': {
                              borderColor: '#0d9488', bgcolor: alpha('#0d9488', 0.08),
                              color: '#0d9488',
                            },
                          }}
                        >
                          View Details
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>

          <TablePagination
            component="div"
            count={apiData?.total ?? sessions.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={e => { setRowsPerPage(+e.target.value); setPage(0) }}
            sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
          />
        </TableContainer>

        {/* ── Mobile session cards (xs only) ─────────────────────────────── */}
        <Box sx={{ display: { xs: 'flex', sm: 'none' }, flexDirection: 'column', gap: 1.5 }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={24} />
            </Box>
          ) : sessions.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="body2" color="text.secondary">No sessions found.</Typography>
            </Box>
          ) : (
            sessions.map((s: any) => {
              const cfg    = STATUS[s.status] ?? STATUS.CLOSED
              const isLive = s.status === 'ACTIVE'
              const pct    = s.total ? (s.present / s.total) * 100 : 0
              const barColor = pct >= 80 ? '#10B981' : pct >= 60 ? '#F59E0B' : '#EF4444'
              return (
                <Card
                  key={s.id}
                  onClick={() => navigate(`/dashboard/faculty/sessions/${s.id}`)}
                  sx={{
                    p: 1.75, borderRadius: 2.5, boxShadow: 'none', cursor: 'pointer',
                    border: '1px solid', borderColor: border,
                    bgcolor: isLive ? (isDark ? alpha('#10B981', 0.03) : alpha('#10B981', 0.02)) : 'background.paper',
                    transition: 'background-color 0.2s',
                    '&:hover': { bgcolor: isDark ? alpha('#fff', 0.03) : alpha('#0d9488', 0.03) },
                  }}
                >
                  {/* Date + status */}
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      <Calendar size={13} color={theme.palette.text.disabled} strokeWidth={1.8} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap', display: 'block' }}>{fmtDate(s.created_at)}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Clock size={10} strokeWidth={2} />
                          {fmtTime(s.started_at)}
                        </Typography>
                      </Box>
                    </Box>
                    <Chip
                      size="small"
                      label={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          {isLive && (
                            <motion.div
                              animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                              transition={{ repeat: Infinity, duration: 1.4 }}
                              style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: cfg.color }}
                            />
                          )}
                          {cfg.label}
                        </Box>
                      }
                      sx={{
                        fontWeight: 700, fontSize: '0.7rem', height: 24, borderRadius: 1.5,
                        bgcolor: cfg.bg, color: cfg.color, border: 'none', flexShrink: 0,
                      }}
                    />
                  </Box>

                  {/* Course & section */}
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.subject_name}</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.5, flexWrap: 'wrap' }}>
                    <Box sx={{
                      display: 'inline-flex', px: 1, py: 0.25, borderRadius: 1,
                      bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#0d9488', 0.06),
                      border: '1px solid', borderColor: isDark ? alpha('#fff', 0.08) : alpha('#0d9488', 0.12),
                    }}>
                      <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', color: isDark ? alpha('#fff', 0.7) : 'text.secondary', whiteSpace: 'nowrap' }}>
                        {formatSectionLabel(s.section_id)}
                      </Typography>
                    </Box>
                    <Box sx={{
                      display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.25, borderRadius: 1,
                      bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#0d9488', 0.06),
                      border: '1px solid', borderColor: isDark ? alpha('#fff', 0.08) : alpha('#0d9488', 0.12),
                      maxWidth: '100%',
                    }}>
                      <MapPin size={11} color={isDark ? alpha('#fff', 0.4) : theme.palette.text.disabled} />
                      <Typography variant="caption" sx={{ whiteSpace: 'nowrap', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', color: isDark ? alpha('#fff', 0.7) : 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {s.room_id ?? '—'}
                      </Typography>
                    </Box>
                  </Box>

                  {/* Attendance */}
                  <Box sx={{ mt: 1.25 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1, whiteSpace: 'nowrap' }}>
                        {s.present}<Typography component="span" variant="caption" color="text.disabled"> / {s.total}</Typography>
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: barColor, whiteSpace: 'nowrap' }}>{pct.toFixed(0)}%</Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={pct}
                      sx={{
                        height: 4, borderRadius: 99,
                        bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                        '& .MuiLinearProgress-bar': { bgcolor: barColor, borderRadius: 99 },
                      }}
                    />
                  </Box>

                  {/* View Details */}
                  {!isLive && (
                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/faculty/sessions/${s.id}`); }}
                      sx={{
                        mt: 1.25, fontWeight: 700, borderRadius: 2, fontSize: '0.72rem', textTransform: 'none',
                        borderColor: isDark ? alpha('#fff', 0.15) : alpha('#0d9488', 0.3),
                        color: isDark ? alpha('#fff', 0.8) : '#0d9488',
                        '&:hover': { borderColor: '#0d9488', bgcolor: alpha('#0d9488', 0.08), color: '#0d9488' },
                      }}
                    >
                      View Details
                    </Button>
                  )}
                </Card>
              )
            })
          )}

          {/* Mobile pagination */}
          <TablePagination
            component="div"
            count={apiData?.total ?? sessions.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={e => { setRowsPerPage(+e.target.value); setPage(0) }}
            sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
          />
        </Box>
      </Box>

      {/* ── Start Session dialog ───────────────────────────────────────────── */}
      <Dialog open={startOpen} onClose={() => setStartOpen(false)} maxWidth="xs" fullWidth>
        <DialogContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 0.5 }}>Start a Session</Typography>
          <Typography variant="caption" color="text.secondary">
            Pick one of today's scheduled classes to ignite attendance for.
          </Typography>
          {(() => {
            const todayDay = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
            const todays = (timetable as any[]).filter((s) => s.day_of_week === todayDay)
            if (todays.length === 0) {
              return (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                  No classes scheduled today.
                </Typography>
              )
            }
            return (
              <Stack spacing={1} sx={{ mt: 2 }}>
                {todays.map((slot: any) => (
                  <Box
                    key={slot.id}
                    onClick={() => setChosenSlot(slot.id)}
                    sx={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      p: 1.25, px: 1.5, borderRadius: 2, cursor: 'pointer',
                      border: '1px solid',
                      borderColor: chosenSlot === slot.id ? '#0d9488' : 'divider',
                      bgcolor: chosenSlot === slot.id ? alpha('#0d9488', 0.06) : 'transparent',
                      transition: 'all 0.15s',
                      '&:hover': { borderColor: '#0d9488' },
                    }}
                  >
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{slot.subject_name || slot.course_code}</Typography>
                      <Typography variant="caption" color="text.secondary">{slot.section_id}</Typography>
                    </Box>
                    <Chip label={`${(slot.start_time || '').slice(0, 5)}`} size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                  </Box>
                ))}
              </Stack>
            )
          })()}
          <Button
            fullWidth
            variant="contained"
            disabled={!chosenSlot || startSession.isPending}
            onClick={() =>
              startSession.mutate(chosenSlot, {
                onSuccess: () => {
                  setStartOpen(false)
                  setChosenSlot('')
                  setSnack('Session started')
                },
                onError: () => setSnack('Failed to start session'),
              })
            }
            sx={{ mt: 2, borderRadius: 2, fontWeight: 700, bgcolor: '#0d9488', '&:hover': { bgcolor: '#0f766e' } }}
          >
            {startSession.isPending ? 'Starting…' : 'Ignite Session'}
          </Button>
        </DialogContent>
      </Dialog>

      {/* ── Feedback snackbar ──────────────────────────────────────────────── */}
      <Snackbar
        open={!!snack}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        message={snack}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  )
}

export default FacultySessions
