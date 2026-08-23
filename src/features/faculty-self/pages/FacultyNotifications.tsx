import { useState, useEffect } from 'react'
import {
  Box, Typography, Card, Button, Stack, alpha, useTheme, Chip, Tabs, Tab,
  IconButton, Tooltip, Snackbar, Alert, Dialog, DialogContent, DialogActions,
  TextField, MenuItem
} from '@mui/material'
import {
  Bell, CheckCircle2, AlertCircle, Clock, FileText, UserCheck, Trash2,
  CheckCheck, Send, ShieldAlert, BookOpen, X, Info
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface FacultyNotification {
  id: string
  title: string
  category: 'Attendance' | 'Approval' | 'Department' | 'System'
  message: string
  time: string
  read: boolean
  priority: 'high' | 'medium' | 'low'
  actionLabel?: string
  actionPath?: string
}

const INITIAL_NOTIFICATIONS: FacultyNotification[] = [
  {
    id: 'n1',
    title: 'Low Attendance Alert: CS401 — Advanced Algorithms',
    category: 'Attendance',
    message: '3 students in Section A have dropped below the 75% minimum mandatory attendance threshold.',
    time: '20 mins ago',
    read: false,
    priority: 'high',
    actionLabel: 'View Defaulters'
  },
  {
    id: 'n2',
    title: 'Leave Request Approved: Casual Leave (CL)',
    category: 'Approval',
    message: 'Your leave application for Aug 25 – Aug 26 (2 days) has been approved by the Head of Department.',
    time: '2 hours ago',
    read: false,
    priority: 'low',
    actionLabel: 'View Leave Details'
  },
  {
    id: 'n3',
    title: 'Substitute Lecture Assignment: DS302',
    category: 'Approval',
    message: 'You have been assigned as substitute faculty for Prof. Alan Turing for DS302 on Friday Period 3.',
    time: 'Yesterday',
    read: true,
    priority: 'medium',
    actionLabel: 'Check Timetable'
  },
  {
    id: 'n4',
    title: 'Mid-Term Exam Question Paper Submission',
    category: 'Department',
    message: 'Reminder: Question papers for odd-semester mid-term exams must be uploaded to the portal by Friday.',
    time: '2 days ago',
    read: true,
    priority: 'high',
    actionLabel: 'Exam Portal'
  },
  {
    id: 'n5',
    title: 'Lab 4 SmartBoard Calibration Completed',
    category: 'System',
    message: 'Infrastructure IT team has recalibrated interactive stylus and camera sensors in Lab 4.',
    time: '3 days ago',
    read: true,
    priority: 'low'
  }
]

const getStoredFacultyNotifications = (): FacultyNotification[] => {
  try {
    const raw = localStorage.getItem('ia_faculty_notifications')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        const ids = new Set(parsed.map(n => n.id))
        const unmerged = INITIAL_NOTIFICATIONS.filter(n => !ids.has(n.id))
        return [...parsed, ...unmerged]
      }
    }
  } catch (e) {
    console.error('Failed to load faculty notifications', e)
  }
  return INITIAL_NOTIFICATIONS
}

const FacultyNotifications = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [notifications, setNotifications] = useState<FacultyNotification[]>(getStoredFacultyNotifications)
  const [tabFilter, setTabFilter] = useState<'all' | 'Attendance' | 'Approval' | 'Department'>('all')
  const [snack, setSnack] = useState<string | null>(null)

  useEffect(() => {
    const sync = () => setNotifications(getStoredFacultyNotifications())
    window.addEventListener('ia_faculty_notifications_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('ia_faculty_notifications_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  // Broadcast Modal State
  const [broadcastOpen, setBroadcastOpen] = useState(false)
  const [targetCourse, setTargetCourse] = useState('CS401')
  const [announcementMsg, setAnnouncementMsg] = useState('')

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const unreadCount = notifications.filter(n => !n.read).length
  const attendanceAlertsCount = notifications.filter(n => n.category === 'Attendance' && !n.read).length
  const approvalCount = notifications.filter(n => n.category === 'Approval').length

  const filtered = notifications.filter(n => {
    if (tabFilter === 'all') return true
    return n.category === tabFilter
  })

  const handleMarkAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    setSnack('All notifications marked as read.')
  }

  const handleToggleRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: !n.read } : n))
  }

  const handleDeleteNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
    setSnack('Notification removed.')
  }

  const handleSendAnnouncement = () => {
    if (!announcementMsg.trim()) {
      setSnack('Please write a message before sending.')
      return
    }
    setBroadcastOpen(false)
    setAnnouncementMsg('')
    setSnack(`Announcement broadcasted to enrolled students in ${targetCourse}.`)
  }

  const getCategoryIcon = (cat: FacultyNotification['category']) => {
    switch (cat) {
      case 'Attendance': return <ShieldAlert size={16} color="#ef4444" />
      case 'Approval': return <UserCheck size={16} color="#10b981" />
      case 'Department': return <BookOpen size={16} color="#0284c7" />
      case 'System': return <Info size={16} color="#8b5cf6" />
      default: return <Bell size={16} color={brandTeal} />
    }
  }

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
            Notifications & Alerts
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Attendance warnings, leave approval status, department circulars, and course memos.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          {unreadCount > 0 && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<CheckCheck size={14} />}
              onClick={handleMarkAllRead}
              sx={{
                borderRadius: 2,
                fontWeight: 600,
                fontSize: '0.78rem',
                borderColor: border,
                color: 'text.primary',
                bgcolor: isDark ? '#121212' : '#ffffff',
                '&:hover': { borderColor: brandTeal }
              }}
            >
              Mark all as read
            </Button>
          )}

          <Button
            variant="contained"
            size="small"
            startIcon={<Send size={14} />}
            onClick={() => setBroadcastOpen(true)}
            sx={{
              borderRadius: 2,
              fontWeight: 600,
              fontSize: '0.78rem',
              px: 2,
              bgcolor: brandTeal,
              '&:hover': { bgcolor: '#0f766e' }
            }}
          >
            Post Class Announcement
          </Button>
        </Box>
      </Box>

      {/* ── Metric Summary Strip ────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        {[
          { label: 'Unread Notifications', count: unreadCount, sub: `${notifications.length} total messages`, icon: Bell, color: unreadCount > 0 ? '#f59e0b' : brandTeal },
          { label: 'Attendance Warnings', count: attendanceAlertsCount, sub: 'Threshold breaches (<75%)', icon: ShieldAlert, color: '#ef4444' },
          { label: 'Leave & Approvals', count: approvalCount, sub: 'Approvals & substitute duties', icon: UserCheck, color: '#10b981' },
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

      {/* ── Notification Feed Card ──────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        {/* Filter Tabs */}
        <Box sx={{ px: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
          <Tabs
            value={tabFilter}
            onChange={(_, v) => setTabFilter(v)}
            TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
            sx={{ minHeight: 38 }}
          >
            <Tab value="all" label={`All (${notifications.length})`} sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'all' ? `${brandTeal} !important` : 'text.secondary' }} />
            <Tab value="Attendance" label="Attendance Alerts" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'Attendance' ? `${brandTeal} !important` : 'text.secondary' }} />
            <Tab value="Approval" label="Leave & Duties" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1, color: tabFilter === 'Approval' ? `${brandTeal} !important` : 'text.secondary' }} />
            <Tab value="Department" label="Department Circulars" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, color: tabFilter === 'Department' ? `${brandTeal} !important` : 'text.secondary' }} />
          </Tabs>
        </Box>

        {/* Notifications List */}
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <AnimatePresence mode="popLayout">
            {filtered.map((item) => {
              return (
                <Box
                  key={item.id}
                  component={motion.div}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: item.read ? border : alpha(brandTeal, 0.4),
                    bgcolor: item.read ? (isDark ? '#18181b' : '#fafafa') : (isDark ? alpha(brandTeal, 0.08) : alpha(brandTeal, 0.03)),
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1
                  }}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
                      {/* Unread Indicator Dot */}
                      <Box
                        sx={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          bgcolor: item.read ? 'transparent' : brandTeal,
                          flexShrink: 0
                        }}
                      />

                      <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9', flexShrink: 0 }}>
                        {getCategoryIcon(item.category)}
                      </Box>

                      <Typography
                        variant="subtitle2"
                        sx={{
                          fontWeight: item.read ? 600 : 700,
                          fontSize: '0.86rem',
                          color: 'text.primary'
                        }}
                      >
                        {item.title}
                      </Typography>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Chip
                        label={item.category}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: '0.66rem',
                          fontWeight: 600,
                          borderRadius: 1,
                          bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                          color: 'text.secondary',
                          border: 'none'
                        }}
                      />
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                        {item.time}
                      </Typography>
                    </Box>
                  </Box>

                  <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.8rem', pl: 3.5 }}>
                    {item.message}
                  </Typography>

                  {/* Actions Strip */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pl: 3.5, pt: 0.75, borderTop: `1px solid ${border}` }}>
                    <Box>
                      {item.actionLabel && (
                        <Button
                          size="small"
                          onClick={() => setSnack(`Navigating to ${item.actionLabel}...`)}
                          sx={{
                            p: 0,
                            minWidth: 0,
                            fontSize: '0.74rem',
                            fontWeight: 600,
                            color: brandTeal,
                            textTransform: 'none',
                            '&:hover': { textDecoration: 'underline', bgcolor: 'transparent' }
                          }}
                        >
                          {item.actionLabel} →
                        </Button>
                      )}
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Tooltip title={item.read ? 'Mark as unread' : 'Mark as read'}>
                        <IconButton size="small" onClick={() => handleToggleRead(item.id)} sx={{ color: 'text.secondary' }}>
                          <CheckCircle2 size={15} color={item.read ? theme.palette.text.disabled : brandTeal} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete notification">
                        <IconButton size="small" onClick={() => handleDeleteNotification(item.id)} sx={{ color: 'text.secondary', '&:hover': { color: '#ef4444' } }}>
                          <Trash2 size={15} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>
                </Box>
              )
            })}
          </AnimatePresence>

          {filtered.length === 0 && (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No notifications in this category.
              </Typography>
            </Box>
          )}
        </Box>
      </Card>

      {/* ── Post Class Announcement Dialog ───────────────────────────── */}
      <Dialog
        open={broadcastOpen}
        onClose={() => setBroadcastOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Post Class Announcement
          </Typography>
          <IconButton onClick={() => setBroadcastOpen(false)} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}>
              Target Course Section
            </Typography>
            <TextField
              select
              size="small"
              value={targetCourse}
              onChange={(e) => setTargetCourse(e.target.value)}
              fullWidth
              slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
            >
              <MenuItem value="CS401" sx={{ fontSize: '0.85rem' }}>CS401 — Advanced Algorithms (Sec A)</MenuItem>
              <MenuItem value="DS302" sx={{ fontSize: '0.85rem' }}>DS302 — Data Structures & ML (Sec B)</MenuItem>
              <MenuItem value="EC201" sx={{ fontSize: '0.85rem' }}>EC201 — Digital Electronics (Sec A)</MenuItem>
              <MenuItem value="ALL" sx={{ fontSize: '0.85rem' }}>All Enrolled Students (All Sections)</MenuItem>
            </TextField>
          </Box>

          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}>
              Announcement Message
            </Typography>
            <TextField
              size="small"
              multiline
              rows={4}
              value={announcementMsg}
              onChange={(e) => setAnnouncementMsg(e.target.value)}
              placeholder="e.g. Tomorrow's lecture will begin at 09:15 AM in Lab 3..."
              fullWidth
              slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setBroadcastOpen(false)} color="inherit" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSendAnnouncement}
            sx={{ borderRadius: 2, fontSize: '0.8rem', fontWeight: 600, bgcolor: brandTeal }}
          >
            Broadcast to Students
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3000}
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

export default FacultyNotifications
