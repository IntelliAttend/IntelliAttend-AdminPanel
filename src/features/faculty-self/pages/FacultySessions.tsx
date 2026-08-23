import { useState } from 'react'
import {
  Box, Typography, Card, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TablePagination, Dialog, DialogContent, Button,
  LinearProgress, alpha, useTheme, IconButton, Tooltip, Grid, Tab, Tabs, Avatar,
} from '@mui/material'
import {
  Eye, Calendar, Clock, MapPin, Users,
  Play, Square, X, Zap, BookOpen, TrendingUp, Activity,
  UserCheck, UserX, CheckCircle2,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useFacultySessionHistory } from '../hooks/useFaculty'

// ─── Status config ─────────────────────────────────────────────────────────────
const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE:    { label: 'Live',      color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  IGNITING:  { label: 'Starting', color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  CLOSED:    { label: 'Completed',color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  EXPIRED:   { label: 'Expired',  color: '#EF4444', bg: 'rgba(239,68,68,0.12)'  },
}

const DUMMY: any[] = [
  { id: 's1', course_code: 'CS401', section_id: 'CSE-AIML-A', status: 'ACTIVE',   session_type: 'Lecture',  room_id: 'SmartBoard 301', created_at: new Date().toISOString(),                            started_at: new Date(Date.now()-15*60000).toISOString(),                                                             present: 42, absent: 22, total: 64 },
  { id: 's2', course_code: 'DS302', section_id: 'DS-A',        status: 'CLOSED',   session_type: 'Lab',      room_id: 'SmartBoard 202', created_at: new Date(Date.now()-24*3600000).toISOString(),      started_at: new Date(Date.now()-25*3600000).toISOString(), ended_at: new Date(Date.now()-24*3600000).toISOString(),  present: 55, absent: 3,  total: 58 },
  { id: 's3', course_code: 'EC201', section_id: 'ECE-B',       status: 'CLOSED',   session_type: 'Lecture',  room_id: 'SmartBoard 105', created_at: new Date(Date.now()-48*3600000).toISOString(),      started_at: new Date(Date.now()-49*3600000).toISOString(), ended_at: new Date(Date.now()-48*3600000).toISOString(),  present: 41, absent: 14, total: 55 },
  { id: 's4', course_code: 'CS401', section_id: 'CSE-AIML-B', status: 'CLOSED',   session_type: 'Tutorial', room_id: 'SmartBoard 302', created_at: new Date(Date.now()-72*3600000).toISOString(),      started_at: new Date(Date.now()-73*3600000).toISOString(), ended_at: new Date(Date.now()-72*3600000).toISOString(),  present: 60, absent: 2,  total: 62 },
  { id: 's5', course_code: 'DS302', section_id: 'DS-A',        status: 'EXPIRED',  session_type: 'Lab',      room_id: 'SmartBoard 202', created_at: new Date(Date.now()-96*3600000).toISOString(),      started_at: new Date(Date.now()-97*3600000).toISOString(), ended_at: new Date(Date.now()-96*3600000).toISOString(),  present: 30, absent: 28, total: 58 },
]

// ─── Dummy student roster per session ──────────────────────────────────────────
const makeStudents = (presentCount: number, absentCount: number, prefix: string) => {
  const names = ['Aarav Singh','Priya Sharma','Rohan Mehta','Anjali Gupta','Vikram Rao','Sneha Patel','Arjun Nair','Divya Iyer','Karan Malhotra','Neha Joshi','Siddharth Das','Pooja Reddy','Amit Kumar','Shreya Bose','Ravi Pillai','Kavya Menon','Nikhil Jain','Ritika Shah','Aditya Verma','Meera Nambiar','Suresh Pandey','Tanvi Choudhary','Rahul Mishra','Swati Aggarwal','Yash Tiwari','Layla Hassan','Mihir Desai','Ananya Roy','Pranav Shetty','Kritika Saxena','Deepak Naidu','Simran Kaur','Varun Bhatt','Ishita Ghosh','Tejas Patil','Nandini Kulkarni','Harshit Bajaj','Pallavi Rao','Mohit Sharma','Gauri Kapoor']
  const present = Array.from({ length: presentCount }, (_, i) => ({ id: `${prefix}-p${i}`, name: names[i % names.length], roll: `${prefix}${String(i + 1).padStart(3,'0')}`, status: 'present' }))
  const absent  = Array.from({ length: absentCount  }, (_, i) => ({ id: `${prefix}-a${i}`, name: names[(i + presentCount) % names.length], roll: `${prefix}${String(i + presentCount + 1).padStart(3,'0')}`, status: 'absent'  }))
  return [...present, ...absent]
}

const STUDENTS: Record<string, any[]> = {
  's1': makeStudents(42, 22, 'CA'),
  's2': makeStudents(55,  3, 'DA'),
  's3': makeStudents(41, 14, 'EB'),
  's4': makeStudents(60,  2, 'CB'),
  's5': makeStudents(30, 28, 'DB'),
}

const fmtTime = (iso?: string) => iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'
const fmtDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '--'
const fmtDuration = (start?: string, end?: string) => {
  if (!start) return '--'
  const ms = (end ? new Date(end) : new Date()).getTime() - new Date(start).getTime()
  const m = Math.floor(ms / 60000)
  return m >= 60 ? `${Math.floor(m/60)}h ${m%60}m` : `${m}m`
}

const containerVariants = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.06 } } }
const itemVariants = { hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.35 } } }

// ─── Component ─────────────────────────────────────────────────────────────────
const FacultySessions = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [selected, setSelected] = useState<any | null>(null)
  const [rosterTab, setRosterTab] = useState<'present' | 'absent'>('present')

  const { data: apiData } = useFacultySessionHistory(rowsPerPage, page * rowsPerPage)
  const sessions: any[] = apiData?.sessions?.length ? apiData.sessions : DUMMY

  const liveSession = sessions.find(s => s.status === 'ACTIVE')
  const totalSessions  = sessions.length
  const totalPresent   = sessions.reduce((a, s) => a + (s.present ?? 0), 0)
  const totalEnrolled  = sessions.reduce((a, s) => a + (s.total ?? 0), 0)
  const avgPct         = totalEnrolled ? ((totalPresent / totalEnrolled) * 100).toFixed(1) : '0'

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
      <Box component={motion.div} variants={itemVariants} sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Session History</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Review and manage all your class sessions.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Play size={15} />}
          sx={{
            borderRadius: 2,
            fontWeight: 600,
            fontSize: '0.84rem',
            px: 2.5,
            py: 0.9,
            bgcolor: '#0d9488',
            color: '#fff',
            boxShadow: '0 2px 8px rgba(13,148,136,0.25)',
            '&:hover': {
              bgcolor: '#0f766e',
              boxShadow: '0 4px 14px rgba(13,148,136,0.35)',
            },
          }}
        >
          Start New Session
        </Button>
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
                    Session in Progress — {liveSession.course_code} · {liveSession.section_id}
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
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<Square size={13} />}
                  sx={{ borderColor: '#EF4444', color: '#EF4444', fontWeight: 700, borderRadius: 2, '&:hover': { bgcolor: alpha('#EF4444', 0.08) } }}
                >
                  End
                </Button>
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
        <TableContainer component={Card} sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border }}>
          <Table>
            {/* thead */}
            <TableHead>
              <TableRow sx={{ bgcolor: headerBg }}>
                {['Date', 'Course & Section', 'Room', 'Duration', 'Attendance', 'Status', ''].map((h, i) => (
                  <TableCell
                    key={i}
                    align={i === 6 ? 'right' : 'left'}
                    sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.8, whiteSpace: 'nowrap', py: 1.5 }}
                  >
                    {h}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>

            {/* tbody */}
            <TableBody>
              {sessions.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage).map((s: any, idx: number) => {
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
                    sx={{
                      '&:last-child td': { borderBottom: 'none' },
                      ...(isLive && { bgcolor: isDark ? alpha('#10B981', 0.03) : alpha('#10B981', 0.02) }),
                    }}
                  >
                    {/* Date */}
                    <TableCell sx={{ py: 1.75 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Calendar size={13} color={theme.palette.text.disabled} strokeWidth={1.8} />
                        <Typography variant="caption" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{fmtDate(s.created_at)}</Typography>
                      </Box>
                    </TableCell>

                    {/* Course & Section */}
                    <TableCell sx={{ py: 1.75 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.course_code}</Typography>
                      <Chip
                        label={s.section_id}
                        size="small"
                        sx={{ mt: 0.5, height: 20, fontSize: '0.65rem', fontWeight: 700, borderRadius: 1, bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9', color: 'text.secondary', border: 'none' }}
                      />
                    </TableCell>

                    {/* Room */}
                    <TableCell sx={{ py: 1.75 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <MapPin size={12} color={theme.palette.text.disabled} />
                        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{s.room_id ?? '—'}</Typography>
                      </Box>
                    </TableCell>

                    {/* Duration */}
                    <TableCell sx={{ py: 1.75 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Clock size={12} color={theme.palette.text.disabled} />
                        <Typography variant="caption" color="text.secondary">{fmtDuration(s.started_at, s.ended_at)}</Typography>
                      </Box>
                    </TableCell>

                    {/* Attendance */}
                    <TableCell sx={{ py: 1.75, minWidth: 140 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1 }}>
                          {s.present}<Typography component="span" variant="caption" color="text.disabled"> / {s.total}</Typography>
                        </Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: barColor }}>{pct.toFixed(0)}%</Typography>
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
                    </TableCell>

                    {/* Status */}
                    <TableCell sx={{ py: 1.75 }}>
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
                    <TableCell sx={{ py: 1.75 }} align="right">
                      {isLive ? (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Square size={12} />}
                          sx={{ borderColor: '#EF4444', color: '#EF4444', fontWeight: 700, borderRadius: 2, fontSize: '0.72rem', '&:hover': { bgcolor: alpha('#EF4444', 0.08) } }}
                        >
                          End
                        </Button>
                      ) : (
                        <Tooltip title="View Details">
                          <IconButton
                            size="small"
                            onClick={() => setSelected(s)}
                            sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.08) } }}
                          >
                            <Eye size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>

          <TablePagination
            component="div"
            count={apiData?.total ?? DUMMY.length}
            page={page}
            onPageChange={(_, p) => setPage(p)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={e => { setRowsPerPage(+e.target.value); setPage(0) }}
            sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
          />
        </TableContainer>
      </Box>

      {/* ── Session Detail Dialog ───────────────────────────────────────────── */}
      <AnimatePresence>
        {selected && (() => {
          const students  = STUDENTS[selected.id] ?? makeStudents(selected.present ?? 0, selected.absent ?? 0, 'ST')
          const presented = students.filter(s => s.status === 'present')
          const absented  = students.filter(s => s.status === 'absent')
          const list      = rosterTab === 'present' ? presented : absented
          const pct       = selected.total ? (selected.present / selected.total) * 100 : 0
          const barColor  = pct >= 80 ? '#10B981' : pct >= 60 ? '#F59E0B' : '#EF4444'
          return (
            <Dialog
              open
              onClose={() => { setSelected(null); setRosterTab('present') }}
              maxWidth="sm"
              fullWidth
              PaperProps={{ sx: { borderRadius: 2.5, boxShadow: isDark ? '0 20px 60px rgba(0,0,0,0.65)' : '0 8px 40px rgba(0,0,0,0.1)', overflow: 'hidden', maxHeight: '88vh' } }}
            >
              {/* ── Header ── */}
              <Box sx={{
                px: 2.5, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                borderBottom: '1px solid', borderColor: border,
              }}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800, letterSpacing: '-0.01em' }}>
                    {selected.course_code}
                    <Typography component="span" variant="body2" color="text.disabled" sx={{ ml: 1, fontWeight: 500 }}>/ {selected.section_id}</Typography>
                  </Typography>
                  <Typography variant="caption" color="text.disabled">{fmtDate(selected.created_at)}</Typography>
                </Box>
                <IconButton size="small" onClick={() => { setSelected(null); setRosterTab('present') }} sx={{ color: 'text.secondary' }}>
                  <X size={16} />
                </IconButton>
              </Box>

              <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

                {/* ── Meta row ── */}
                <Box sx={{ display: 'flex', gap: 0, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
                  {[
                    { icon: Clock,  text: `${fmtTime(selected.started_at)} – ${fmtTime(selected.ended_at)}` },
                    { icon: MapPin, text: selected.room_id ?? '—' },
                    { icon: Zap,    text: selected.session_type ?? 'Lecture' },
                  ].map(({ icon: Icon, text }, i) => (
                    <Box key={text} sx={{
                      display: 'flex', alignItems: 'center', gap: 0.75,
                      px: 2, py: 1,
                      ...(i > 0 && { borderLeft: '1px solid', borderColor: border }),
                    }}>
                      <Icon size={11} color={theme.palette.text.disabled} strokeWidth={2} />
                      <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', whiteSpace: 'nowrap' }}>{text}</Typography>
                    </Box>
                  ))}
                </Box>

                {/* ── Stat strip ── */}
                <Box sx={{ display: 'flex', borderBottom: '1px solid', borderColor: border }}>
                  {[
                    { label: 'Present',  value: selected.present, color: '#10B981' },
                    { label: 'Absent',   value: selected.absent,  color: '#EF4444' },
                    { label: 'Total',    value: selected.total,   color: 'text.primary' },
                    { label: 'Rate',     value: `${pct.toFixed(1)}%`, color: barColor },
                  ].map(({ label, value, color }, i) => (
                    <Box key={label} sx={{
                      flex: 1, py: 1.5, textAlign: 'center',
                      ...(i > 0 && { borderLeft: '1px solid', borderColor: border }),
                    }}>
                      <Typography sx={{ fontWeight: 800, color, fontSize: '1.05rem', lineHeight: 1.1 }}>{value}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Typography>
                    </Box>
                  ))}
                </Box>

                {/* ── Progress bar ── */}
                <LinearProgress
                  variant="determinate"
                  value={pct}
                  sx={{
                    height: 2, borderRadius: 0,
                    bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                    '& .MuiLinearProgress-bar': { bgcolor: barColor },
                  }}
                />

                {/* ── Tabs ── */}
                <Box sx={{ px: 2.5, borderBottom: '1px solid', borderColor: border }}>
                  <Tabs
                    value={rosterTab}
                    onChange={(_, v) => setRosterTab(v)}
                    TabIndicatorProps={{ style: { backgroundColor: rosterTab === 'present' ? '#10B981' : '#EF4444', height: 2 } }}
                    sx={{ minHeight: 36 }}
                  >
                    <Tab
                      value="present"
                      label={`Present (${presented.length})`}
                      sx={{ minHeight: 36, fontWeight: 700, fontSize: '0.75rem', color: rosterTab === 'present' ? '#10B981 !important' : 'text.disabled', textTransform: 'none', px: 0, mr: 3 }}
                    />
                    <Tab
                      value="absent"
                      label={`Absent (${absented.length})`}
                      sx={{ minHeight: 36, fontWeight: 700, fontSize: '0.75rem', color: rosterTab === 'absent' ? '#EF4444 !important' : 'text.disabled', textTransform: 'none', px: 0 }}
                    />
                  </Tabs>
                </Box>

                {/* ── Student list ── */}
                <Box sx={{ overflowY: 'auto', flex: 1, maxHeight: 360 }}>
                  {list.map((student, idx) => {
                    const isPresent = student.status === 'present'
                    const dot = isPresent ? '#10B981' : '#EF4444'
                    return (
                      <Box
                        key={student.id}
                        component={motion.div}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.12, delay: Math.min(idx * 0.015, 0.3) }}
                        sx={{
                          display: 'flex', alignItems: 'center',
                          px: 2.5, py: 0.9,
                          borderBottom: '1px solid', borderColor: border,
                          transition: 'background 0.12s',
                          '&:last-child': { borderBottom: 'none' },
                          '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : '#fafcff' },
                        }}
                      >
                        <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace', minWidth: 24, textAlign: 'right', flexShrink: 0 }}>
                          {idx + 1}
                        </Typography>
                        <Box sx={{ flex: 1, minWidth: 0, ml: 1.5 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }} noWrap>{student.name}</Typography>
                          <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace', fontSize: '0.68rem' }}>{student.roll}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                          <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: dot }} />
                          <Typography variant="caption" sx={{ fontWeight: 700, color: dot, fontSize: '0.72rem' }}>
                            {isPresent ? 'Present' : 'Absent'}
                          </Typography>
                        </Box>
                      </Box>
                    )
                  })}
                </Box>
              </DialogContent>
            </Dialog>
          )
        })()}
      </AnimatePresence>
    </Box>
  )
}

export default FacultySessions
