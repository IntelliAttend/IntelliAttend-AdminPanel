import React, { useState, useEffect, useMemo } from 'react'
import {
  Box,
  Typography,
  Card,
  Chip,
  Button,
  TextField,
  MenuItem,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  IconButton,
  Tooltip,
  Select,
  Tabs,
  Tab,
  alpha,
  useTheme,
  Avatar,
  Badge,
} from '@mui/material'
import {
  Plus,
  Eye,
  Trash2,
  Send,
  Archive,
  Radio,
  Megaphone,
  BookOpen,
  Users,
  Bell,
  Search,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  SendHorizonal,
  Layers,
  Building2,
  X,
  FileText
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useNotificationsList, useUpdateNotificationStatus, useNotificationMetrics } from '../hooks/useNotifications'
import { useNotificationStore } from '../store/notificationStore'
import type { NotificationMaster } from '../types'

const brandTeal = '#0d9488'

const DEFAULT_ADMIN_NOTIFICATIONS: NotificationMaster[] = [
  {
    id: 'notif-1',
    title: 'Mid-Term Examination Schedule Released',
    body: 'Odd semester mid-term exams will commence from September 15. All faculty must upload question papers by Friday.',
    priority: 'P2',
    notification_type: 'academic',
    source_type: 'admin',
    status: 'ACTIVE',
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    expires_at: new Date(Date.now() + 86400000 * 7).toISOString(),
    target_spec: { scope: 'institution' },
    requires_acknowledgement: true,
  },
  {
    id: 'notif-2',
    title: 'SmartBoard Firmware Update v2.4.1 Scheduled',
    body: 'Automated Over-the-Air firmware deployment will run across all smartboards on Saturday between 02:00 AM – 04:00 AM.',
    priority: 'P3',
    notification_type: 'system',
    source_type: 'admin',
    status: 'ACTIVE',
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    expires_at: new Date(Date.now() + 86400000 * 14).toISOString(),
    target_spec: { scope: 'institution' },
    requires_acknowledgement: false,
  },
  {
    id: 'notif-3',
    title: 'Emergency: Severe Weather Protocol Activated',
    body: 'Due to torrential rainfall, all evening laboratory sessions are suspended today. Students are advised to depart safely.',
    priority: 'P1',
    notification_type: 'emergency',
    source_type: 'admin',
    status: 'ACTIVE',
    created_at: new Date(Date.now() - 3600000 * 48).toISOString(),
    expires_at: new Date(Date.now() + 86400000 * 2).toISOString(),
    target_spec: { scope: 'institution' },
    requires_acknowledgement: true,
  },
  {
    id: 'notif-4',
    title: 'Campus Placement Drive: TCS Digital & Infosys',
    body: 'Final year CSE, AIML, and ECE students must report to Seminar Hall 1 at 09:00 AM with formal resumes.',
    priority: 'P2',
    notification_type: 'broadcast',
    source_type: 'admin',
    status: 'ACTIVE',
    created_at: new Date(Date.now() - 3600000 * 72).toISOString(),
    expires_at: new Date(Date.now() + 86400000 * 5).toISOString(),
    target_spec: { scope: 'department', refs: ['CSE', 'AIML', 'ECE'] },
    requires_acknowledgement: false,
  },
  {
    id: 'notif-5',
    title: 'Annual Sports & Cultural Fest Registration Open',
    body: 'Registrations are now open for inter-college tournaments and hackathons. Visit the Student Affairs portal to register.',
    priority: 'P3',
    notification_type: 'broadcast',
    source_type: 'admin',
    status: 'ACTIVE',
    created_at: new Date(Date.now() - 3600000 * 96).toISOString(),
    expires_at: new Date(Date.now() + 86400000 * 10).toISOString(),
    target_spec: { scope: 'institution' },
    requires_acknowledgement: false,
  }
]

const getStoredAdminNotifications = (): NotificationMaster[] => {
  try {
    const raw = localStorage.getItem('ia_notifications_store')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        const ids = new Set(parsed.map((n: any) => n.id))
        const unmerged = DEFAULT_ADMIN_NOTIFICATIONS.filter(n => !ids.has(n.id))
        return [...parsed, ...unmerged]
      }
    }
  } catch (e) {
    console.error('Failed to load stored admin notifications', e)
  }
  return DEFAULT_ADMIN_NOTIFICATIONS
}

const NotificationsList: React.FC = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [tabFilter, setTabFilter] = useState<'all' | 'ACTIVE' | 'P1' | 'DRAFT' | 'ARCHIVED'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [priorityFilter, setPriorityFilter] = useState('All')
  const [selectedNotif, setSelectedNotif] = useState<NotificationMaster | null>(null)
  const [localNotifications, setLocalNotifications] = useState<NotificationMaster[]>(getStoredAdminNotifications)

  const { data, isLoading } = useNotificationsList({
    page: page + 1,
    perPage: rowsPerPage,
  })

  useEffect(() => {
    const sync = () => setLocalNotifications(getStoredAdminNotifications())
    window.addEventListener('ia_notifications_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('ia_notifications_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const rawNotifications = useMemo(() => {
    return (data?.notifications && data.notifications.length > 0) ? data.notifications : localNotifications
  }, [data?.notifications, localNotifications])

  // KPIs
  const stats = useMemo(() => {
    const total = rawNotifications.length
    const active = rawNotifications.filter(n => n.status === 'ACTIVE').length
    const emergency = rawNotifications.filter(n => n.priority === 'P1').length
    const drafts = rawNotifications.filter(n => n.status === 'DRAFT').length
    const archived = rawNotifications.filter(n => n.status === 'ARCHIVED' || n.status === 'EXPIRED').length
    return { total, active, emergency, drafts, archived }
  }, [rawNotifications])

  const filteredNotifications = useMemo(() => {
    return rawNotifications.filter((n) => {
      // Tab filter
      if (tabFilter === 'ACTIVE' && n.status !== 'ACTIVE') return false
      if (tabFilter === 'P1' && n.priority !== 'P1') return false
      if (tabFilter === 'DRAFT' && n.status !== 'DRAFT') return false
      if (tabFilter === 'ARCHIVED' && n.status !== 'ARCHIVED' && n.status !== 'EXPIRED') return false

      // Dropdown filters
      if (typeFilter !== 'All' && n.notification_type.toLowerCase() !== typeFilter.toLowerCase()) return false
      if (priorityFilter !== 'All' && n.priority !== priorityFilter) return false

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchTitle = n.title?.toLowerCase().includes(q)
        const matchBody = n.body?.toLowerCase().includes(q)
        const matchType = n.notification_type?.toLowerCase().includes(q)
        if (!matchTitle && !matchBody && !matchType) return false
      }
      return true
    })
  }, [rawNotifications, tabFilter, typeFilter, priorityFilter, searchQuery])

  const paginatedNotifications = useMemo(() => {
    const start = page * rowsPerPage
    return filteredNotifications.slice(start, start + rowsPerPage)
  }, [filteredNotifications, page, rowsPerPage])

  const statusMutation = useUpdateNotificationStatus()
  const { clearUnread } = useNotificationStore()

  const handleChangeStatus = async (id: string, status: string) => {
    try {
      await statusMutation.mutateAsync({ id, status })
    } catch {
      // Local store update
      const updated = localNotifications.map(n => n.id === id ? { ...n, status: status as any } : n)
      setLocalNotifications(updated)
      localStorage.setItem('ia_notifications_store', JSON.stringify(updated))
    }
  }

  const handleDeleteNotification = (id: string) => {
    const updated = localNotifications.filter(n => n.id !== id)
    setLocalNotifications(updated)
    localStorage.setItem('ia_notifications_store', JSON.stringify(updated))
  }

  const getTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'emergency': return <ShieldAlert size={15} color="#ef4444" />
      case 'academic': return <BookOpen size={15} color="#0284c7" />
      case 'system': return <Radio size={15} color="#8b5cf6" />
      case 'broadcast': return <Megaphone size={15} color="#10b981" />
      default: return <Bell size={15} color={brandTeal} />
    }
  }

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case 'P1':
        return { label: 'P1 • Emergency', bg: alpha('#ef4444', 0.12), color: '#ef4444', border: alpha('#ef4444', 0.25) }
      case 'P2':
        return { label: 'P2 • Important', bg: alpha('#f59e0b', 0.12), color: '#f59e0b', border: alpha('#f59e0b', 0.25) }
      case 'P3':
      default:
        return { label: 'P3 • Standard', bg: alpha('#0284c7', 0.1), color: '#0284c7', border: alpha('#0284c7', 0.2) }
    }
  }

  const getStatusBadge = (s: string) => {
    switch (s) {
      case 'ACTIVE':
        return { label: 'Active', bg: alpha('#10b981', 0.12), color: '#10b981' }
      case 'DRAFT':
        return { label: 'Draft', bg: alpha('#64748b', 0.12), color: '#64748b' }
      case 'SCHEDULED':
        return { label: 'Scheduled', bg: alpha('#0284c7', 0.12), color: '#0284c7' }
      case 'EXPIRED':
      case 'ARCHIVED':
      default:
        return { label: s || 'Expired', bg: alpha('#64748b', 0.1), color: '#94a3b8' }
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
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
            <Box
              sx={{
                p: 0.85,
                borderRadius: 1.5,
                bgcolor: alpha(brandTeal, 0.1),
                color: brandTeal,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Bell size={22} />
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.45rem' }, letterSpacing: '-0.02em' }}>
              Campus Notifications & Broadcasts
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
            Draft, schedule, and dispatch emergency alerts and academic circulars to faculty and students.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="small"
          startIcon={<Plus size={15} />}
          onClick={() => {
            clearUnread()
            navigate('create')
          }}
          sx={{
            borderRadius: 2,
            px: 2.5,
            py: 0.85,
            fontSize: '0.82rem',
            fontWeight: 600,
            bgcolor: brandTeal,
            color: '#fff',
            boxShadow: '0 2px 8px rgba(13, 148, 136, 0.25)',
            '&:hover': { bgcolor: '#0f766e', boxShadow: '0 4px 12px rgba(13, 148, 136, 0.35)' }
          }}
        >
          New Notification
        </Button>
      </Box>

      {/* ── KPI Metric Strip ─────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Dispatched
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}>
              <FileText size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {stats.total}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Across all academic scopes
          </Typography>
        </Card>

        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Active Broadcasts
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#10b981', 0.12), color: '#10b981' }}>
              <CheckCircle2 size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: '#10b981' }}>
            {stats.active}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Currently live on mobile apps
          </Typography>
        </Card>

        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: stats.emergency > 0 ? alpha('#ef4444', 0.4) : border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              P1 Emergency Alerts
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444' }}>
              <ShieldAlert size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: stats.emergency > 0 ? '#ef4444' : 'inherit' }}>
            {stats.emergency}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            High-priority safety circulars
          </Typography>
        </Card>

        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Drafts & Queued
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#f59e0b', 0.12), color: '#f59e0b' }}>
              <Clock size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: '#f59e0b' }}>
            {stats.drafts}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Unpublished announcements
          </Typography>
        </Card>
      </Box>

      {/* ── Status Tabs (Flush With Bottom Border) ───────────────────── */}
      <Box sx={{ borderBottom: '1px solid', borderColor: border }}>
        <Tabs
          value={tabFilter}
          onChange={(_, val) => {
            setTabFilter(val)
            setPage(0)
          }}
          sx={{
            minHeight: 42,
            '& .MuiTabs-indicator': { bgcolor: brandTeal, height: 2.5 },
            '& .MuiTab-root': {
              minHeight: 42,
              py: 1,
              px: { xs: 1.5, sm: 2.5 },
              fontSize: '0.84rem',
              fontWeight: 500,
              textTransform: 'none',
              color: 'text.secondary',
              '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 }
            }
          }}
        >
          <Tab value="all" label={`All (${stats.total})`} />
          <Tab value="ACTIVE" label={`Active (${stats.active})`} />
          <Tab value="P1" label={`Emergency (${stats.emergency})`} />
          <Tab value="DRAFT" label={`Drafts (${stats.drafts})`} />
          <Tab value="ARCHIVED" label={`Archived (${stats.archived})`} />
        </Tabs>
      </Box>

      {/* ── Filter Toolbar ───────────────────────────────────────────── */}
      <Card
        sx={{
          borderRadius: 2,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          boxShadow: 'none',
          p: 1.5
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 1.5 }}>
          <TextField
            size="small"
            placeholder="Search circulars by title, keyword, body..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(0)
            }}
            slotProps={{
              input: {
                startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />,
                sx: { borderRadius: 2, fontSize: '0.8rem', minWidth: { xs: '100%', sm: 300 }, height: 36 }
              }
            }}
          />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Select
              size="small"
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value)
                setPage(0)
              }}
              displayEmpty
              sx={{
                minWidth: 150,
                height: 36,
                borderRadius: 2,
                fontSize: '0.8rem',
                bgcolor: isDark ? '#121212' : '#ffffff',
                border: '1px solid',
                borderColor: border,
                '& fieldset': { border: 'none' },
                '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
              }}
            >
              <MenuItem value="All" sx={{ fontSize: '0.8rem' }}>All Priorities</MenuItem>
              <MenuItem value="P1" sx={{ fontSize: '0.8rem' }}>P1 • Emergency</MenuItem>
              <MenuItem value="P2" sx={{ fontSize: '0.8rem' }}>P2 • Important</MenuItem>
              <MenuItem value="P3" sx={{ fontSize: '0.8rem' }}>P3 • Standard</MenuItem>
            </Select>

            <Select
              size="small"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value)
                setPage(0)
              }}
              displayEmpty
              sx={{
                minWidth: 150,
                height: 36,
                borderRadius: 2,
                fontSize: '0.8rem',
                bgcolor: isDark ? '#121212' : '#ffffff',
                border: '1px solid',
                borderColor: border,
                '& fieldset': { border: 'none' },
                '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
              }}
            >
              <MenuItem value="All" sx={{ fontSize: '0.8rem' }}>All Types</MenuItem>
              <MenuItem value="broadcast" sx={{ fontSize: '0.8rem' }}>Broadcast</MenuItem>
              <MenuItem value="academic" sx={{ fontSize: '0.8rem' }}>Academic</MenuItem>
              <MenuItem value="emergency" sx={{ fontSize: '0.8rem' }}>Emergency</MenuItem>
              <MenuItem value="system" sx={{ fontSize: '0.8rem' }}>System</MenuItem>
            </Select>
          </Box>
        </Box>
      </Card>

      {/* ── Main Data Table ──────────────────────────────────────────── */}
      <Card
        sx={{
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          boxShadow: 'none',
          overflow: 'hidden'
        }}
      >
        <TableContainer>
          <Table size="medium">
            <TableHead sx={{ bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                  CIRCULAR / TITLE
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                  TYPE
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                  PRIORITY
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                  STATUS
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                  AUDIENCE
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                  DISPATCHED ON
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary', pr: 3 }}>
                  ACTIONS
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedNotifications.map((notif) => {
                const priorityBadge = getPriorityBadge(notif.priority)
                const statusBadge = getStatusBadge(notif.status)
                const scopeLabel = notif.target_spec?.scope === 'department'
                  ? `Depts: ${(notif.target_spec as any)?.refs?.join(', ') || 'Department'}`
                  : notif.target_spec?.scope === 'section'
                  ? `Section: ${(notif.target_spec as any)?.refs?.join(', ') || 'Class'}`
                  : 'Campus-wide'

                return (
                  <TableRow
                    key={notif.id}
                    hover
                    sx={{
                      '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : alpha('#000', 0.015) },
                      '& td': { borderColor: border, py: 1.75 }
                    }}
                  >
                    {/* Title & Body Preview */}
                    <TableCell sx={{ maxWidth: 360 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                        <Box
                          sx={{
                            p: 0.8,
                            borderRadius: 1.5,
                            bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mt: 0.25,
                            flexShrink: 0
                          }}
                        >
                          {getTypeIcon(notif.notification_type)}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 600, fontSize: '0.84rem', color: 'text.primary', cursor: 'pointer', '&:hover': { color: brandTeal } }}
                            onClick={() => setSelectedNotif(notif)}
                          >
                            {notif.title || '(Untitled Notice)'}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              fontSize: '0.75rem',
                              display: '-webkit-box',
                              WebkitLineClamp: 1,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              mt: 0.25
                            }}
                          >
                            {notif.body}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Type */}
                    <TableCell>
                      <Chip
                        label={notif.notification_type}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                          borderRadius: 1,
                          bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9',
                          color: 'text.secondary'
                        }}
                      />
                    </TableCell>

                    {/* Priority */}
                    <TableCell>
                      <Chip
                        label={priorityBadge.label}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          borderRadius: 1,
                          bgcolor: priorityBadge.bg,
                          color: priorityBadge.color,
                          border: `1px solid ${priorityBadge.border}`
                        }}
                      />
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: statusBadge.color, flexShrink: 0 }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: statusBadge.color, fontSize: '0.74rem' }}>
                          {statusBadge.label}
                        </Typography>
                      </Box>
                    </TableCell>

                    {/* Audience */}
                    <TableCell>
                      <Chip
                        icon={<Users size={12} />}
                        label={scopeLabel}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          borderRadius: 1,
                          bgcolor: isDark ? alpha(brandTeal, 0.12) : alpha(brandTeal, 0.06),
                          color: brandTeal,
                          border: 'none',
                          '& .MuiChip-icon': { color: 'inherit' }
                        }}
                      />
                    </TableCell>

                    {/* Dispatched Date */}
                    <TableCell>
                      <Typography variant="body2" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
                        {new Date(notif.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                        {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Typography>
                    </TableCell>

                    {/* Actions */}
                    <TableCell align="right" sx={{ pr: 3 }}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="View Details">
                          <IconButton
                            size="small"
                            onClick={() => setSelectedNotif(notif)}
                            sx={{ color: 'text.secondary', '&:hover': { color: brandTeal, bgcolor: alpha(brandTeal, 0.08) } }}
                          >
                            <Eye size={16} />
                          </IconButton>
                        </Tooltip>

                        {notif.status === 'DRAFT' && (
                          <Tooltip title="Dispatch Broadcast Now">
                            <IconButton
                              size="small"
                              onClick={() => handleChangeStatus(notif.id, 'ACTIVE')}
                              sx={{ color: '#10b981', '&:hover': { bgcolor: alpha('#10b981', 0.08) } }}
                            >
                              <SendHorizonal size={16} />
                            </IconButton>
                          </Tooltip>
                        )}

                        {notif.status === 'ACTIVE' && (
                          <Tooltip title="Expire Notice">
                            <IconButton
                              size="small"
                              onClick={() => handleChangeStatus(notif.id, 'EXPIRED')}
                              sx={{ color: '#f59e0b', '&:hover': { bgcolor: alpha('#f59e0b', 0.08) } }}
                            >
                              <Archive size={16} />
                            </IconButton>
                          </Tooltip>
                        )}

                        <Tooltip title="Delete Notice">
                          <IconButton
                            size="small"
                            onClick={() => handleDeleteNotification(notif.id)}
                            sx={{ color: 'text.secondary', '&:hover': { color: '#ef4444', bgcolor: alpha('#ef4444', 0.08) } }}
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                )
              })}

              {filteredNotifications.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 8 }}>
                    <Box sx={{ p: 2, borderRadius: 3, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', display: 'inline-flex', mb: 1.5 }}>
                      <Bell size={32} color="#94a3b8" />
                    </Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                      No circulars match your current filter
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                      Try adjusting the search criteria or dispatch a new broadcast announcement.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {filteredNotifications.length > 0 && (
          <Box sx={{ borderTop: '1px solid', borderColor: border }}>
            <TablePagination
              component="div"
              count={filteredNotifications.length}
              page={page}
              onPageChange={(_, newPage) => setPage(newPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10))
                setPage(0)
              }}
              rowsPerPageOptions={[5, 10, 20]}
            />
          </Box>
        )}
      </Card>

      {/* ── Detail Modal ─────────────────────────────────────────────── */}
      <NotificationDetailModal
        notif={selectedNotif}
        onClose={() => setSelectedNotif(null)}
        onStatusChange={handleChangeStatus}
      />
    </Box>
  )
}

interface DetailModalProps {
  notif: NotificationMaster | null
  onClose: () => void
  onStatusChange: (id: string, status: string) => Promise<void>
}

const NotificationDetailModal: React.FC<DetailModalProps> = ({ notif, onClose, onStatusChange }) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  if (!notif) return null

  const scopeLabel = notif.target_spec?.scope === 'department'
    ? `Departments: ${(notif.target_spec as any)?.refs?.join(', ') || 'Department'}`
    : notif.target_spec?.scope === 'section'
    ? `Section: ${(notif.target_spec as any)?.refs?.join(', ') || 'Class'}`
    : 'All Enrolled Students & Faculty (Campus-wide)'

  return (
    <Dialog
      open={Boolean(notif)}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2.5,
          bgcolor: isDark ? '#121212' : '#ffffff',
          border: '1px solid',
          borderColor: border,
          boxShadow: '0 16px 40px rgba(0,0,0,0.12)'
        }
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2.5, borderBottom: '1px solid', borderColor: border }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box sx={{ p: 0.8, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
            <Bell size={18} />
          </Box>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.96rem' }}>
              Circular Overview
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
              Reference ID: {notif.id}
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <X size={16} />
        </IconButton>
      </Box>

      <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Title */}
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Announcement Title
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.05rem', mt: 0.5 }}>
            {notif.title || '(Untitled Notice)'}
          </Typography>
        </Box>

        {/* Metadata Grid */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5, p: 1.5, borderRadius: 2, bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc', border: '1px solid', borderColor: border }}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>Priority</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', color: notif.priority === 'P1' ? '#ef4444' : notif.priority === 'P2' ? '#f59e0b' : '#0284c7' }}>
              {notif.priority}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>Category</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', textTransform: 'capitalize' }}>
              {notif.notification_type}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>Status</Typography>
            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', color: notif.status === 'ACTIVE' ? '#10b981' : 'inherit' }}>
              {notif.status}
            </Typography>
          </Box>
        </Box>

        {/* Target Audience */}
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Target Audience & Scope
          </Typography>
          <Typography variant="body2" sx={{ fontSize: '0.84rem', mt: 0.5, fontWeight: 500 }}>
            {scopeLabel}
          </Typography>
        </Box>

        {/* Content Body */}
        <Box>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Circular Content
          </Typography>
          <Box
            sx={{
              mt: 0.75,
              p: 2,
              borderRadius: 2,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff'
            }}
          >
            <Typography variant="body2" sx={{ fontSize: '0.84rem', lineHeight: 1.6 }}>
              {notif.body}
            </Typography>
          </Box>
        </Box>

        {/* Timestamp */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Dispatched: {new Date(notif.created_at).toLocaleString()}
          </Typography>
          {notif.requires_acknowledgement && (
            <Chip
              label="Requires Student Acknowledgement"
              size="small"
              sx={{ height: 20, fontSize: '0.66rem', fontWeight: 600, bgcolor: alpha('#f59e0b', 0.12), color: '#f59e0b' }}
            />
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: border }}>
        <Button onClick={onClose} variant="outlined" size="small" sx={{ borderRadius: 1.5, fontSize: '0.8rem', color: 'text.secondary', borderColor: border }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default NotificationsList
