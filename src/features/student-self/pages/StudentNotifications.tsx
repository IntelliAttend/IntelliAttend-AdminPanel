import React, { useState, useMemo } from 'react'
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
} from '@mui/material'
import { Bell, X, Clock, BookOpen, Radio, Megaphone, ShieldAlert } from 'lucide-react'
import { motion } from 'framer-motion'
import { useInbox, useMarkRead } from '@features/notifications/hooks/useNotifications'
import type { NotificationInboxItem } from '@features/notifications/types'

const brandTeal = '#0d9488'

const StudentNotifications: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const [tabFilter, setTabFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [selectedNotif, setSelectedNotif] = useState<NotificationInboxItem | null>(null)

  const { data, isLoading } = useInbox({ perPage: 50, unreadFirst: true })
  const markRead = useMarkRead()

  const notifications = useMemo(() => data?.notifications || [], [data?.notifications])
  const unreadCount = data?.unread_count ?? 0

  const filteredNotifications = useMemo(() => {
    if (tabFilter === 'unread') return notifications.filter((n) => !n.read)
    if (tabFilter === 'read') return notifications.filter((n) => n.read)
    return notifications
  }, [notifications, tabFilter])

  const handleNotifClick = (notif: NotificationInboxItem) => {
    setSelectedNotif(notif)
    if (!notif.read) {
      markRead.mutate(notif.id)
    }
  }

  const getTypeIcon = (type: string | null) => {
    switch (type?.toLowerCase()) {
      case 'emergency': return <ShieldAlert size={15} color="#ef4444" />
      case 'academic': return <BookOpen size={15} color="#0284c7" />
      case 'system': return <Radio size={15} color="#8b5cf6" />
      case 'broadcast': return <Megaphone size={15} color="#10b981" />
      default: return <Bell size={15} color={brandTeal} />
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
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* Page Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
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
          <Chip
            label={`${unreadCount} unread`}
            size="small"
            sx={{
              bgcolor: alpha('#ef4444', 0.1),
              color: '#ef4444',
              fontWeight: 700,
              fontSize: '0.76rem',
              border: `1px solid ${alpha('#ef4444', 0.25)}`,
            }}
          />
        )}
      </Box>

      {/* Tabs */}
      <Box sx={{ borderBottom: '1px solid', borderColor: border }}>
        <Tabs
          value={tabFilter}
          onChange={(_, val) => setTabFilter(val)}
          sx={{
            minHeight: 42,
            '& .MuiTabs-indicator': { bgcolor: brandTeal, height: 2.5 },
            '& .MuiTab-root': {
              minHeight: 42,
              py: 1,
              px: 2.5,
              fontSize: '0.84rem',
              fontWeight: 500,
              textTransform: 'none',
              color: 'text.secondary',
              '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 },
            },
          }}
        >
          <Tab value="all" label={`All (${notifications.length})`} />
          <Tab value="unread" label={`Unread (${unreadCount})`} />
          <Tab value="read" label={`Read (${notifications.length - unreadCount})`} />
        </Tabs>
      </Box>

      {/* Notification List */}
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <Card
          sx={{
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none',
            overflow: 'hidden',
          }}
        >
          {filteredNotifications.map((notif) => (
            <Box
              key={notif.id}
              onClick={() => handleNotifClick(notif)}
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 1.5,
                px: 2.5,
                py: 2,
                borderBottom: '1px solid',
                borderColor: border,
                cursor: 'pointer',
                bgcolor: !notif.read ? alpha(brandTeal, 0.04) : 'transparent',
                transition: 'background-color 0.15s',
                '&:hover': { bgcolor: isDark ? alpha('#fff', 0.04) : alpha('#000', 0.02) },
                '&:last-child': { borderBottom: 'none' },
              }}
            >
              <Box
                sx={{
                  p: 0.8,
                  borderRadius: 1.5,
                  bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mt: 0.25,
                  flexShrink: 0,
                }}
              >
                {getTypeIcon(notif.notification_type)}
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: notif.read ? 500 : 700,
                      fontSize: '0.86rem',
                      color: 'text.primary',
                      flex: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {notif.title || '(Untitled Notification)'}
                  </Typography>
                  {!notif.read && (
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: brandTeal, flexShrink: 0 }} />
                  )}
                </Box>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    fontSize: '0.76rem',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    lineHeight: 1.5,
                  }}
                >
                  {notif.body}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', mt: 0.5, display: 'block' }}>
                  {formatTime(notif.created_at)}
                </Typography>
              </Box>
            </Box>
          ))}

          {filteredNotifications.length === 0 && (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Box sx={{ p: 2, borderRadius: 3, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', display: 'inline-flex', mb: 1.5 }}>
                <Bell size={32} color="#94a3b8" />
              </Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                No notifications
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {tabFilter === 'unread' ? "You're all caught up!" : 'Nothing here yet.'}
              </Typography>
            </Box>
          )}
        </Card>
      )}

      {/* Detail Dialog */}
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2.5, borderBottom: '1px solid', borderColor: border }}>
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
                  bgcolor: selectedNotif.priority === 'P1' ? alpha('#ef4444', 0.12) : selectedNotif.priority === 'P2' ? alpha('#f59e0b', 0.12) : alpha('#0284c7', 0.1),
                  color: selectedNotif.priority === 'P1' ? '#ef4444' : selectedNotif.priority === 'P2' ? '#f59e0b' : '#0284c7',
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
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Clock size={12} />
              {selectedNotif?.created_at ? new Date(selectedNotif.created_at).toLocaleString() : ''}
            </Typography>
            {selectedNotif?.requires_acknowledgement && (
              <Chip
                label="Requires Acknowledgement"
                size="small"
                sx={{ height: 20, fontSize: '0.66rem', fontWeight: 600, bgcolor: alpha('#f59e0b', 0.12), color: '#f59e0b' }}
              />
            )}
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: border }}>
          <Button onClick={() => setSelectedNotif(null)} variant="outlined" size="small" sx={{ borderRadius: 1.5, fontSize: '0.8rem', color: 'text.secondary', borderColor: border }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default StudentNotifications
