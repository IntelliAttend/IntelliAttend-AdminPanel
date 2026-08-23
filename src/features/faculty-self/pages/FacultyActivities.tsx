import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Button, Stack, alpha, useTheme, Chip, Tabs, Tab,
  Grid, List, ListItem, ListItemText, IconButton, Tooltip, Snackbar, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress
} from '@mui/material'
import {
  Calendar, Clock, MapPin, Users, AlertCircle, Video, Target,
  Briefcase, CheckCircle2, ArrowUpRight, Bell, CalendarCheck, ExternalLink, X
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useFacultyTimetable, useFacultySessionHistory } from '../hooks/useFaculty'
import { useInbox } from '../../notifications/hooks/useNotifications'

interface Activity {
  id: string
  title: string
  type: 'Meeting' | 'Deadline' | 'Event' | 'Duty'
  date: string
  time: string
  location: string
  priority: 'high' | 'medium' | 'low'
  desc: string
  actionLabel?: string
  actionUrl?: string
  isDone?: boolean
}

const FacultyActivities = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const { data: timetable = [], isLoading: timetableLoading } = useFacultyTimetable()
  const { data: sessionData, isLoading: sessionsLoading } = useFacultySessionHistory(10, 0)
  const { data: notifications = [], isLoading: notifLoading } = useInbox()

  const activities = useMemo(() => {
    const items: Activity[] = []

    // Derive activities from timetable (upcoming classes)
    for (const slot of timetable) {
      const dayMap: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 }
      const now = new Date()
      const dayOfWeek = now.getDay()
      const slotDay = dayMap[(slot.day_of_week || '').toLowerCase()]
      if (slotDay !== undefined && slotDay >= dayOfWeek) {
        items.push({
          id: `tt-${slot.id || slot.slot_id || Math.random()}`,
          title: `${slot.course_code || slot.subject_code || 'Class'} — ${slot.section_id || slot.section || ''}`,
          type: 'Meeting',
          date: slotDay === dayOfWeek ? 'Today' : `This Week`,
          time: slot.start_time && slot.end_time ? `${slot.start_time} – ${slot.end_time}` : slot.time_slot || 'Scheduled',
          location: slot.room_id || slot.room || slot.location || 'Assigned Room',
          priority: 'medium',
          desc: `Scheduled ${slot.slot_type || 'lecture'} for ${slot.course_code || slot.subject_code || 'course'}.`,
          actionLabel: 'Start Session',
        })
      }
    }

    // Derive recent sessions as past activities
    const sessions = sessionData?.sessions || []
    for (const s of sessions.slice(0, 5)) {
      items.push({
        id: `sess-${s.id}`,
        title: `Session: ${s.course_code || ''} — ${s.section_id || ''}`,
        type: 'Deadline',
        date: s.created_at ? new Date(s.created_at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : 'Recent',
        time: s.started_at ? new Date(s.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
        location: s.room_id || '—',
        priority: 'low',
        desc: `Status: ${s.status || 'closed'}. ${s.present ?? 0} present out of ${s.total ?? 0} students.`,
        isDone: s.status === 'CLOSED' || s.status === 'closed',
      })
    }

    return items
  }, [timetable, sessionData])

  const departmentNotices = useMemo(() => {
    return (notifications || []).slice(0, 5).map((n: any) => ({
      id: n.id || `notif-${Math.random()}`,
      title: n.title || n.subject || 'Notice',
      date: n.created_at ? new Date(n.created_at).toLocaleDateString() : 'Recent',
      desc: n.message || n.body || '',
    }))
  }, [notifications])

  const [tabFilter, setTabFilter] = useState<'all' | 'Meeting' | 'Deadline' | 'Duty' | 'Event'>('all')
  const [snack, setSnack] = useState<string | null>(null)

  // Meeting Platform Modal State
  const [meetModalOpen, setMeetModalOpen] = useState(false)
  const [selectedMeetingTitle, setSelectedMeetingTitle] = useState('Department Faculty Meeting')

  const isLoading = timetableLoading || sessionsLoading || notifLoading

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const filtered = activities.filter((a) => {
    if (tabFilter === 'all') return true
    return a.type === tabFilter
  })

  const handleMarkDone = (id: string) => {
    setActivities(prev => prev.map(a => a.id === id ? { ...a, isDone: !a.isDone } : a))
    setSnack('Activity status updated.')
  }

  const handleOpenMeetDialog = (title: string) => {
    setSelectedMeetingTitle(title)
    setMeetModalOpen(true)
  }

  const handleJoinGoogleMeet = () => {
    setMeetModalOpen(false)
    window.open('https://meet.google.com/new', '_blank')
    setSnack('Opening Google Meet in a new tab...')
  }

  const handleJoinZoom = () => {
    setMeetModalOpen(false)
    window.open('https://zoom.us/join', '_blank')
    setSnack('Opening Zoom in a new tab...')
  }

  const handleSyncGoogleCalendar = () => {
    const calendarUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('Faculty Department Review Meeting')}&dates=20260825T103000Z/20260825T113000Z&details=${encodeURIComponent('IntelliAttend Departmental Faculty Review and Syllabus Planning.')}&location=${encodeURIComponent('Conference Room B / Virtual')}`
    window.open(calendarUrl, '_blank')
    setSnack('Opening Google Calendar to sync event...')
  }

  const getPriorityBadge = (p: 'high' | 'medium' | 'low') => {
    if (p === 'high') return { label: 'High Priority', color: '#ef4444', bg: alpha('#ef4444', 0.1) }
    if (p === 'medium') return { label: 'Medium Priority', color: '#f59e0b', bg: alpha('#f59e0b', 0.1) }
    return { label: 'Normal', color: '#10b981', bg: alpha('#10b981', 0.1) }
  }

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'Meeting': return <Users size={15} color={brandTeal} />
      case 'Deadline': return <AlertCircle size={15} color="#ef4444" />
      case 'Event': return <Target size={15} color="#0284c7" />
      case 'Duty': return <Briefcase size={15} color="#8b5cf6" />
      default: return <Calendar size={15} color={brandTeal} />
    }
  }

  const meetingCount = activities.filter(a => a.type === 'Meeting' && !a.isDone).length
  const deadlineCount = activities.filter(a => a.type === 'Deadline' && !a.isDone).length
  const dutyCount = activities.filter(a => (a.type === 'Duty' || a.type === 'Event') && !a.isDone).length

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Faculty Activities & Schedule
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Departmental meetings, academic duties, institutional deadlines, and events.
          </Typography>
        </Box>

        <Button
          variant="outlined"
          size="small"
          startIcon={<CalendarCheck size={14} />}
          onClick={handleSyncGoogleCalendar}
          sx={{
            borderRadius: 2,
            fontWeight: 600,
            fontSize: '0.78rem',
            borderColor: border,
            color: 'text.primary',
            bgcolor: isDark ? '#121212' : '#ffffff',
            '&:hover': { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.04) }
          }}
        >
          Sync Google Calendar
        </Button>
      </Box>

      {/* ── Metric Summary Strip ────────────────────────────────────── */}
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : (
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        {[
          { label: 'Upcoming Meetings', count: meetingCount, sub: meetingCount > 0 ? `${meetingCount} scheduled` : 'No meetings scheduled', icon: Users, color: brandTeal },
          { label: 'Pending Deadlines', count: deadlineCount, sub: deadlineCount > 0 ? `${deadlineCount} pending` : 'No pending deadlines', icon: AlertCircle, color: '#ef4444' },
          { label: 'Assigned Duties & Events', count: dutyCount, sub: dutyCount > 0 ? `${dutyCount} assigned` : 'No duties assigned', icon: Briefcase, color: '#0284c7' },
        ].map(({ label, count, sub, icon: Icon, color }) => (
          <Card
            key={label}
            sx={{
              p: 2.25,
              borderRadius: 2.5,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff',
              display: 'flex',
              alignItems: 'center',
              gap: 2
            }}
          >
            <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(color, 0.1), color }}>
              <Icon size={18} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: '1.4rem', color, lineHeight: 1, mb: 0.25 }}>
                {count}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', color: 'text.primary' }}>
                {label}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
                {sub}
              </Typography>
            </Box>
          </Card>
        ))}
      </Box>
      )}

      {/* ── Main Layout (Left: Activities List, Right: Sidebar) ─────── */}
      <Grid container spacing={2.5}>
        {/* Left Column: Filter Tabs & Activity Cards */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
            {/* Filter Tabs */}
            <Box sx={{ px: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
              <Tabs
                value={tabFilter}
                onChange={(_, v) => setTabFilter(v)}
                TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
                sx={{ minHeight: 38 }}
              >
                <Tab value="all" label={`All (${activities.length})`} sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'all' ? `${brandTeal} !important` : 'text.secondary' }} />
                <Tab value="Meeting" label="Meetings" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'Meeting' ? `${brandTeal} !important` : 'text.secondary' }} />
                <Tab value="Deadline" label="Deadlines" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'Deadline' ? `${brandTeal} !important` : 'text.secondary' }} />
                <Tab value="Duty" label="Duties" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'Duty' ? `${brandTeal} !important` : 'text.secondary' }} />
                <Tab value="Event" label="Events" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, color: tabFilter === 'Event' ? `${brandTeal} !important` : 'text.secondary' }} />
              </Tabs>
            </Box>

            {/* List */}
            <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <AnimatePresence mode="popLayout">
                {filtered.map((activity) => {
                  const badge = getPriorityBadge(activity.priority)

                  return (
                    <Box
                      key={activity.id}
                      component={motion.div}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      sx={{
                        p: 2,
                        borderRadius: 2,
                        border: '1px solid',
                        borderColor: border,
                        bgcolor: isDark ? '#18181b' : '#fafafa',
                        opacity: activity.isDone ? 0.6 : 1,
                        transition: 'all 0.15s ease',
                        '&:hover': { borderColor: alpha(brandTeal, 0.4) }
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                          <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9' }}>
                            {getTypeIcon(activity.type)}
                          </Box>
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: 600,
                              fontSize: '0.88rem',
                              color: 'text.primary',
                              textDecoration: activity.isDone ? 'line-through' : 'none'
                            }}
                          >
                            {activity.title}
                          </Typography>
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Chip
                            label={badge.label}
                            size="small"
                            sx={{
                              height: 20,
                              fontSize: '0.66rem',
                              fontWeight: 600,
                              borderRadius: 1,
                              bgcolor: badge.bg,
                              color: badge.color,
                              border: 'none'
                            }}
                          />
                          <Chip
                            label={activity.type}
                            size="small"
                            sx={{
                              height: 20,
                              fontSize: '0.66rem',
                              fontWeight: 500,
                              borderRadius: 1,
                              bgcolor: headerBg,
                              border: `1px solid ${border}`,
                              color: 'text.secondary'
                            }}
                          />
                        </Box>
                      </Box>

                      <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.8rem', mb: 1.5, pl: 0.5 }}>
                        {activity.desc}
                      </Typography>

                      {/* Info & Actions Strip */}
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, pt: 1, borderTop: `1px solid ${border}` }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
                            <Clock size={13} />
                            <Typography variant="caption" sx={{ fontSize: '0.74rem', fontWeight: 500 }}>
                              {activity.date} · {activity.time}
                            </Typography>
                          </Box>

                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary' }}>
                            <MapPin size={13} />
                            <Typography variant="caption" sx={{ fontSize: '0.74rem', fontWeight: 500 }}>
                              {activity.location}
                            </Typography>
                          </Box>
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {activity.actionLabel && (
                            <Button
                              size="small"
                              variant="outlined"
                              endIcon={<ArrowUpRight size={13} />}
                              onClick={() => {
                                if (activity.type === 'Meeting' || activity.actionLabel?.includes('Meet')) {
                                  handleOpenMeetDialog(activity.title)
                                } else {
                                  setSnack(`Navigating to ${activity.actionLabel}...`)
                                }
                              }}
                              sx={{
                                borderRadius: 1.5,
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                py: 0.3,
                                px: 1.5,
                                borderColor: border,
                                color: brandTeal,
                                '&:hover': { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.04) }
                              }}
                            >
                              {activity.actionLabel}
                            </Button>
                          )}

                          <Button
                            size="small"
                            variant={activity.isDone ? 'contained' : 'outlined'}
                            startIcon={<CheckCircle2 size={13} />}
                            onClick={() => handleMarkDone(activity.id)}
                            sx={{
                              borderRadius: 1.5,
                              fontSize: '0.72rem',
                              fontWeight: 500,
                              py: 0.3,
                              px: 1.25,
                              borderColor: border,
                              color: activity.isDone ? '#ffffff' : 'text.secondary',
                              bgcolor: activity.isDone ? '#10b981' : 'transparent',
                              '&:hover': { bgcolor: activity.isDone ? '#059669' : alpha('#fff', 0.04) }
                            }}
                          >
                            {activity.isDone ? 'Completed' : 'Mark Done'}
                          </Button>
                        </Box>
                      </Box>
                    </Box>
                  )
                })}
              </AnimatePresence>

              {filtered.length === 0 && (
                <Box sx={{ py: 6, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">
                    No activities found for this category.
                  </Typography>
                </Box>
              )}
            </Box>
          </Card>
        </Grid>

        {/* Right Column: Institutional Notices & Quick Links */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Quick Virtual Meeting Room */}
            <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, mb: 1, display: 'block' }}>
                Virtual Meeting Room
              </Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.85rem', mb: 0.5 }}>
                CSE Faculty Virtual Lounge
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 1.5 }}>
                Instant video meeting for departmental sync-ups and office hours.
              </Typography>
              <Button
                fullWidth
                variant="outlined"
                size="small"
                startIcon={<Video size={14} />}
                onClick={() => handleOpenMeetDialog('CSE Faculty Virtual Lounge')}
                sx={{
                  borderRadius: 1.5,
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  borderColor: border,
                  color: 'text.primary',
                  '&:hover': { borderColor: brandTeal, color: brandTeal }
                }}
              >
                Join Department Meet
              </Button>
            </Card>

            {/* Department Circulars */}
            <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Bell size={14} color={brandTeal} />
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                  Department Notices & Circulars
                </Typography>
              </Box>

              <List disablePadding>
                {departmentNotices.length === 0 ? (
                  <ListItem>
                    <ListItemText
                      primary="No notices"
                      secondary="No department notices at this time."
                      primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 600, color: 'text.secondary' }}
                      secondaryTypographyProps={{ fontSize: '0.72rem', color: 'text.secondary' }}
                    />
                  </ListItem>
                ) : (
                departmentNotices.map((n: any, idx: number) => (
                  <ListItem
                    key={n.id}
                    sx={{
                      px: 2,
                      py: 1.5,
                      borderBottom: idx !== departmentNotices.length - 1 ? '1px solid' : 'none',
                      borderColor: border
                    }}
                  >
                    <ListItemText
                      primary={n.title}
                      secondary={`${n.date} · ${n.desc}`}
                      primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 600, color: 'text.primary', mb: 0.25 }}
                      secondaryTypographyProps={{ fontSize: '0.72rem', color: 'text.secondary', lineHeight: 1.4 }}
                    />
                  </ListItem>
                ))
                )}
              </List>
            </Card>
          </Box>
        </Grid>
      </Grid>

      {/* ── Meeting Platform Selection Dialog ────────────────────────── */}
      <Dialog
        open={meetModalOpen}
        onClose={() => setMeetModalOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Select Meeting Platform
          </Typography>
          <IconButton onClick={() => setMeetModalOpen(false)} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
            Choose how you would like to connect to <strong>{selectedMeetingTitle}</strong>:
          </Typography>

          {/* Google Meet Option */}
          <Box
            onClick={handleJoinGoogleMeet}
            sx={{
              p: 2,
              borderRadius: 2,
              border: '1px solid',
              borderColor: border,
              bgcolor: headerBg,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              transition: 'all 0.15s ease',
              '&:hover': {
                borderColor: '#10b981',
                bgcolor: isDark ? alpha('#10b981', 0.08) : alpha('#10b981', 0.04),
                transform: 'translateY(-1px)'
              }
            }}
          >
            <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha('#10b981', 0.12), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Video size={20} color="#10b981" />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem', color: 'text.primary' }}>
                Google Meet
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Launch instantly via Google Meet in browser
              </Typography>
            </Box>
            <ArrowUpRight size={16} color={brandTeal} />
          </Box>

          {/* Zoom Option */}
          <Box
            onClick={handleJoinZoom}
            sx={{
              p: 2,
              borderRadius: 2,
              border: '1px solid',
              borderColor: border,
              bgcolor: headerBg,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              transition: 'all 0.15s ease',
              '&:hover': {
                borderColor: '#0284c7',
                bgcolor: isDark ? alpha('#0284c7', 0.08) : alpha('#0284c7', 0.04),
                transform: 'translateY(-1px)'
              }
            }}
          >
            <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha('#0284c7', 0.12), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Video size={20} color="#0284c7" />
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem', color: 'text.primary' }}>
                Zoom Video
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Connect via Zoom Web or Desktop client
              </Typography>
            </Box>
            <ArrowUpRight size={16} color="#0284c7" />
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setMeetModalOpen(false)} color="inherit" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack(null)} severity="success" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snack}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyActivities
