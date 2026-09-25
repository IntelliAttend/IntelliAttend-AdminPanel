import { useState, useMemo, useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Box,
  Typography,
  Card,
  Tabs,
  Tab,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  Chip,
  IconButton,
  alpha,
  useTheme,
  CircularProgress,
  Tooltip,
  Snackbar,
  Alert,
} from '@mui/material'
import {
  Bell,
  X,
  Clock,
  BookOpen,
  Radio,
  Megaphone,
  ShieldAlert,
  CheckCheck,
  MailOpen,
  Info,
  ChevronDown,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useInbox, useMarkRead } from '@features/notifications/hooks/useNotifications'
import type { NotificationInboxItem } from '@features/notifications/types'
import { Reveal } from '@shared/components/Reveal'

const brandTeal = '#0d9488'

const StudentNotifications: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'

  const [tabFilter, setTabFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [selectedNotif, setSelectedNotif] = useState<NotificationInboxItem | null>(null)
  const [snack, setSnack] = useState<string | null>(null)
  const [listExpanded, setListExpanded] = useState(false)

  const queryClient = useQueryClient()
  const inboxParams = useMemo(() => ({ perPage: 50, unreadFirst: true }), [])
  const { data, isLoading } = useInbox(inboxParams)
  const markRead = useMarkRead()

  const notifications = useMemo(() => data?.notifications || [], [data?.notifications])
  const unreadCount = data?.unread_count ?? 0
  const readCount = useMemo(() => notifications.length - unreadCount, [notifications.length, unreadCount])

  const filteredNotifications = useMemo(() => {
    if (tabFilter === 'unread') return notifications.filter((n) => !n.read)
    if (tabFilter === 'read') return notifications.filter((n) => n.read)
    return notifications
  }, [notifications, tabFilter])

  const refetchInbox = useCallback(() => {
    queryClient.refetchQueries({ queryKey: ['inbox', inboxParams] })
  }, [queryClient, inboxParams])

  const handleNotifClick = useCallback(
    async (notif: NotificationInboxItem) => {
      setSelectedNotif(notif)
      if (!notif.read) {
        try {
          await markRead.mutateAsync(notif.id)
          refetchInbox()
        } catch {
          /* mark-read failed — leave notification as unread */
        }
      }
    },
    [markRead, refetchInbox],
  )

  const handleMarkAllRead = useCallback(async () => {
    const unreadItems = notifications.filter((n) => !n.read)
    for (const n of unreadItems) {
      try {
        await markRead.mutateAsync(n.id)
      } catch {
        /* continue */
      }
    }
    refetchInbox()
    setSnack('All notifications marked as read.')
  }, [notifications, markRead, refetchInbox])

  const getTypeIcon = (type: string | null) => {
    switch (type?.toLowerCase()) {
      case 'emergency':
        return <ShieldAlert size={16} color="#ef4444" />
      case 'academic':
        return <BookOpen size={16} color="#0284c7" />
      case 'system':
        return <Radio size={16} color="#8b5cf6" />
      case 'broadcast':
        return <Megaphone size={16} color="#10b981" />
      case 'attendance':
        return <Info size={16} color="#f59e0b" />
      default:
        return <Bell size={16} color={brandTeal} />
    }
  }

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 1) return 'Just now'
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHr = Math.floor(diffMin / 60)
    if (diffHr < 24) return `${diffHr}h ago`
    const diffDay = Math.floor(diffHr / 24)
    if (diffDay < 7) return `${diffDay}d ago`
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              p: 0.85,
              borderRadius: 1.5,
              bgcolor: alpha(brandTeal, 0.1),
              color: brandTeal,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bell size={22} />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.45rem' }, letterSpacing: '-0.02em' }}>
              Notifications
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
              Stay updated with campus announcements and alerts.
            </Typography>
          </Box>
        </Box>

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
              '&:hover': { borderColor: brandTeal },
            }}
          >
            Mark all as read
          </Button>
        )}
      </Box>
      </Reveal>

      {/* ── Metric Summary Strip ────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        {[
          { label: 'All Notifications', count: notifications.length, icon: MailOpen, color: brandTeal },
          { label: 'Unread', count: unreadCount, icon: Bell, color: unreadCount > 0 ? '#f59e0b' : brandTeal },
          { label: 'Read', count: readCount, icon: CheckCheck, color: '#10b981' },
        ].map(({ label, count, icon: Icon, color }) => (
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
              gap: 2,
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
            </Box>
          </Card>
        ))}
      </Box>
      </Reveal>

      {/* ── Notification Feed Card ──────────────────────────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
      <Card
        sx={{
          borderRadius: 2.5,
          boxShadow: 'none',
          border: '1px solid',
          borderColor: border,
          overflow: 'hidden',
          bgcolor: isDark ? '#121212' : '#ffffff',
        }}
      >
        {/* Tabs */}
        <Box
          onClick={() => setListExpanded((prev) => !prev)}
          sx={{ px: 2, borderBottom: listExpanded ? '1px solid' : 'none', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', cursor: 'pointer' }}
        >
          <Tabs
            value={tabFilter}
            onChange={(e, val) => { e.stopPropagation(); setTabFilter(val); setListExpanded(true) }}
            TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
            sx={{ minHeight: 38, flex: 1 }}
          >
            <Tab
              value="all"
              label={`All (${notifications.length})`}
              sx={{
                minHeight: 38,
                fontSize: '0.78rem',
                fontWeight: 600,
                textTransform: 'none',
                px: 1,
                mr: 1,
                color: tabFilter === 'all' ? `${brandTeal} !important` : 'text.secondary',
              }}
            />
            <Tab
              value="unread"
              label={`Unread (${unreadCount})`}
              sx={{
                minHeight: 38,
                fontSize: '0.78rem',
                fontWeight: 600,
                textTransform: 'none',
                px: 1,
                mr: 1,
                color: tabFilter === 'unread' ? `${brandTeal} !important` : 'text.secondary',
              }}
            />
            <Tab
              value="read"
              label={`Read (${readCount})`}
              sx={{
                minHeight: 38,
                fontSize: '0.78rem',
                fontWeight: 600,
                textTransform: 'none',
                px: 1,
                color: tabFilter === 'read' ? `${brandTeal} !important` : 'text.secondary',
              }}
            />
          </Tabs>
          <Tooltip title={listExpanded ? 'Collapse list' : 'Expand list'}>
            <IconButton
              size="small"
              onClick={(e) => { e.stopPropagation(); setListExpanded((prev) => !prev) }}
              sx={{
                ml: 0.5,
                color: 'text.secondary',
                '&:hover': { color: brandTeal },
              }}
            >
              <Box
                component={motion.div}
                animate={{ rotate: listExpanded ? 180 : 0 }}
                transition={{ duration: 0.2 }}
                sx={{ display: 'flex' }}
              >
                <ChevronDown size={18} />
              </Box>
            </IconButton>
          </Tooltip>
        </Box>

        {/* Notifications List */}
        <AnimatePresence initial={false}>
          {listExpanded && (
            <motion.div
              key="notif-list"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              style={{ overflow: 'hidden' }}
            >
              <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {isLoading ? (
                  <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
                    <CircularProgress size={28} />
                  </Box>
                ) : (
                  <AnimatePresence mode="popLayout">
                    {filteredNotifications.map((notif) => (
                      <Box
                        key={notif.id}
                        component={motion.div}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => handleNotifClick(notif)}
                        sx={{
                          p: 2,
                          borderRadius: 2,
                          border: '1px solid',
                          borderColor: notif.read ? border : alpha(brandTeal, 0.4),
                          bgcolor: notif.read
                            ? isDark
                              ? '#18181b'
                              : '#fafafa'
                            : isDark
                              ? alpha(brandTeal, 0.08)
                              : alpha(brandTeal, 0.03),
                          transition: 'all 0.15s ease',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 1,
                          '&:hover': {
                            borderColor: notif.read
                              ? isDark
                                ? alpha('#fff', 0.15)
                                : '#cbd5e1'
                              : alpha(brandTeal, 0.6),
                            bgcolor: notif.read
                              ? isDark
                                ? alpha('#fff', 0.04)
                                : '#f1f5f9'
                              : isDark
                                ? alpha(brandTeal, 0.12)
                                : alpha(brandTeal, 0.06),
                          },
                        }}
                      >
                        {/* Top row: icon + title + meta */}
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, flex: 1 }}>
                            {/* Unread dot */}
                            <Box
                              sx={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                bgcolor: notif.read ? 'transparent' : brandTeal,
                                flexShrink: 0,
                              }}
                            />

                            {/* Type icon */}
                            <Box
                              sx={{
                                p: 0.75,
                                borderRadius: 1.5,
                                bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                                flexShrink: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {getTypeIcon(notif.notification_type)}
                            </Box>

                            {/* Title */}
                            <Typography
                              variant="subtitle2"
                              sx={{
                                fontWeight: notif.read ? 600 : 700,
                                fontSize: '0.86rem',
                                color: 'text.primary',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {notif.title || '(Untitled Notification)'}
                            </Typography>
                          </Box>

                          {/* Right meta */}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                            {notif.priority && (
                              <Chip
                                label={notif.priority}
                                size="small"
                                sx={{
                                  height: 20,
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  borderRadius: 1,
                                  bgcolor:
                                    notif.priority === 'P1'
                                      ? alpha('#ef4444', 0.12)
                                      : notif.priority === 'P2'
                                        ? alpha('#f59e0b', 0.12)
                                        : alpha('#0284c7', 0.1),
                                  color:
                                    notif.priority === 'P1'
                                      ? '#ef4444'
                                      : notif.priority === 'P2'
                                        ? '#f59e0b'
                                        : '#0284c7',
                                  border: 'none',
                                }}
                              />
                            )}
                            {notif.notification_type && (
                              <Chip
                                label={notif.notification_type}
                                size="small"
                                sx={{
                                  height: 20,
                                  fontSize: '0.66rem',
                                  fontWeight: 600,
                                  textTransform: 'capitalize',
                                  borderRadius: 1,
                                  bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                                  color: 'text.secondary',
                                  border: 'none',
                                }}
                              />
                            )}
                            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                              {formatTime(notif.created_at)}
                            </Typography>
                          </Box>
                        </Box>

                        {/* Body preview */}
                        <Typography
                          variant="body2"
                          sx={{
                            color: 'text.secondary',
                            fontSize: '0.8rem',
                            pl: 3.5,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            lineHeight: 1.5,
                          }}
                        >
                          {notif.body}
                        </Typography>

                        {/* Bottom strip */}
                        {notif.requires_acknowledgement && (
                          <Box sx={{ pl: 3.5 }}>
                            <Chip
                              label="Requires Acknowledgement"
                              size="small"
                              sx={{
                                height: 20,
                                fontSize: '0.66rem',
                                fontWeight: 600,
                                bgcolor: alpha('#f59e0b', 0.12),
                                color: '#f59e0b',
                                border: 'none',
                              }}
                            />
                          </Box>
                        )}
                      </Box>
                    ))}
                  </AnimatePresence>
                )}

                {!isLoading && filteredNotifications.length === 0 && (
                  <Box sx={{ py: 8, textAlign: 'center' }}>
                    <Box
                      sx={{
                        p: 2,
                        borderRadius: 3,
                        bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc',
                        display: 'inline-flex',
                        mb: 1.5,
                      }}
                    >
                      <Bell size={32} color="#94a3b8" />
                    </Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                      {tabFilter === 'unread' ? "You're all caught up!" : 'No notifications yet'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {tabFilter === 'unread'
                        ? 'All notifications have been read.'
                        : tabFilter === 'read'
                          ? 'No read notifications to show.'
                          : 'Notifications will appear here when you receive them.'}
                    </Typography>
                  </Box>
                )}
              </Box>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
      </Reveal>

      {/* ── Detail Dialog ───────────────────────────────────────────── */}
      <Dialog
        open={Boolean(selectedNotif)}
        onClose={() => setSelectedNotif(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2.5,
            bgcolor: isDark ? '#121212' : '#ffffff',
            border: '1px solid',
            borderColor: border,
            boxShadow: '0 16px 40px rgba(0,0,0,0.12)',
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            p: 2.5,
            borderBottom: '1px solid',
            borderColor: border,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Box sx={{ p: 0.8, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
              <Bell size={18} />
            </Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.96rem' }}>
              Notification Details
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setSelectedNotif(null)}>
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
              {selectedNotif?.title || '(Untitled Notification)'}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', gap: 1.5 }}>
            {selectedNotif?.priority && (
              <Chip
                label={selectedNotif.priority}
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  borderRadius: 1,
                  bgcolor:
                    selectedNotif.priority === 'P1'
                      ? alpha('#ef4444', 0.12)
                      : selectedNotif.priority === 'P2'
                        ? alpha('#f59e0b', 0.12)
                        : alpha('#0284c7', 0.1),
                  color:
                    selectedNotif.priority === 'P1'
                      ? '#ef4444'
                      : selectedNotif.priority === 'P2'
                        ? '#f59e0b'
                        : '#0284c7',
                }}
              />
            )}
            {selectedNotif?.notification_type && (
              <Chip
                label={selectedNotif.notification_type}
                size="small"
                sx={{
                  height: 22,
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  textTransform: 'capitalize',
                  borderRadius: 1,
                  bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9',
                  color: 'text.secondary',
                }}
              />
            )}
          </Box>

          <Box
            sx={{
              p: 2,
              borderRadius: 2,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
            }}
          >
            <Typography variant="body2" sx={{ fontSize: '0.84rem', lineHeight: 1.7 }}>
              {selectedNotif?.body}
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: 0.5 }}
            >
              <Clock size={12} />
              {selectedNotif?.created_at ? new Date(selectedNotif.created_at).toLocaleString() : ''}
            </Typography>
            {selectedNotif?.requires_acknowledgement && (
              <Chip
                label="Requires Acknowledgement"
                size="small"
                sx={{
                  height: 20,
                  fontSize: '0.66rem',
                  fontWeight: 600,
                  bgcolor: alpha('#f59e0b', 0.12),
                  color: '#f59e0b',
                }}
              />
            )}
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: border }}>
          <Button
            onClick={() => setSelectedNotif(null)}
            variant="outlined"
            size="small"
            sx={{
              borderRadius: 1.5,
              fontSize: '0.8rem',
              color: 'text.secondary',
              borderColor: border,
            }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Snackbar ─────────────────────────────────────────────────── */}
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

export default StudentNotifications
