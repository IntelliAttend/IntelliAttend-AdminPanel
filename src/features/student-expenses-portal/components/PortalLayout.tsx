import { useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Avatar,
  Box,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import {
  BarChart3,
  BedDouble,
  ClipboardList,
  Coffee,
  FileSpreadsheet,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  Moon,
  ReceiptText,
  ScanLine,
  Settings,
  Sun,
  UserCog,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { signOut } from '@firebase/auth'
import { auth } from '@config/firebase'
import { useAuthStore } from '@features/auth/store/authStore'
import { useMeContext } from '@hooks/useMeContext'
import { useThemeMode } from '@shared/theme/ThemeContext'
import { useApiHeartbeat } from '@shared/hooks/useApiHeartbeat'
import { NotificationBell } from '@features/notifications/components/NotificationBell'
import { useInbox, useMarkRead } from '@features/notifications/hooks/useNotifications'
import logoSquare from '@assets/logo_square.png'
import ProfileSettingsDialog from './ProfileSettingsDialog'
import { usePortalAccess } from '../hooks/usePortalAccess'

interface PortalNavItem { text: string; path: string; icon: React.ReactNode }
interface PortalNavGroup { label: string; items: PortalNavItem[] }

const NAV_GROUPS: PortalNavGroup[] = [
  {
    label: 'STUDENT EXPENSES',
    items: [
      { text: 'Dashboard', path: '/student-expenses/dashboard', icon: <LayoutDashboard size={18} /> },
      { text: 'Students View', path: '/student-expenses/students', icon: <Users size={18} /> },
    ],
  },
  {
    label: 'DEPOSITS',
    items: [
      { text: 'Deposit Entry', path: '/student-expenses/deposit-entry', icon: <ReceiptText size={18} /> },
      { text: 'Deposit Receipts', path: '/student-expenses/deposit-receipts', icon: <ClipboardList size={18} /> },
    ],
  },
  {
    label: 'CAFETERIA',
    items: [
      { text: 'Cafeteria Entry', path: '/student-expenses/cafeteria-entry', icon: <Coffee size={18} /> },
      { text: 'Cafeteria View', path: '/student-expenses/cafeteria-view', icon: <ClipboardList size={18} /> },
    ],
  },
  {
    label: 'HOSTEL',
    items: [
      { text: 'Hostel Entry', path: '/student-expenses/hostel-entry', icon: <BedDouble size={18} /> },
      { text: 'Hostel View', path: '/student-expenses/hostel-view', icon: <ClipboardList size={18} /> },
    ],
  },
  {
    label: 'MESS',
    items: [
      { text: 'Mess Entry', path: '/student-expenses/mess-entry', icon: <UtensilsCrossed size={18} /> },
      { text: 'Mess View', path: '/student-expenses/mess-view', icon: <ClipboardList size={18} /> },
      { text: 'Mess Attendance', path: '/student-expenses/mess-attendance', icon: <ScanLine size={18} /> },
      { text: 'Mess Attendance Automatic', path: '/student-expenses/mess-attendance-automatic', icon: <ScanLine size={18} /> },
    ],
  },
  {
    label: 'PAYBACKS',
    items: [
      { text: 'Payback Entry', path: '/student-expenses/payback-entry', icon: <IndianRupee size={18} /> },
      { text: 'Payback View', path: '/student-expenses/payback-view', icon: <ClipboardList size={18} /> },
    ],
  },
  {
    label: 'REPORTS',
    items: [
      { text: 'Student Expenses Report', path: '/student-expenses/reports', icon: <FileSpreadsheet size={18} /> },
      { text: 'Monthly Student Expenses', path: '/student-expenses/monthly-reports', icon: <FileSpreadsheet size={18} /> },
      { text: 'Mess Attendance Report', path: '/student-expenses/mess-attendance-reports', icon: <BarChart3 size={18} /> },
    ],
  },
]

const DRAWER_WIDTH = 260
const BRAND_TEAL = '#0d9488'

export default function StudentExpensesPortalLayout() {
  const theme = useTheme()
  const { user, authReady, allowed } = usePortalAccess()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const me = useMeContext()
  const { mode, toggleTheme } = useThemeMode()
  const isConnected = useApiHeartbeat()
  const notifications = useInbox({ perPage: 20 })
  const markRead = useMarkRead()

  const institutionName = (me.data as { institution?: { display_name?: string; name?: string } } | undefined)?.institution?.display_name
    || (me.data as { institution?: { name?: string } } | undefined)?.institution?.name
    || 'Student Expenses Portal'

  const showUsers = (me.data?.permissions ?? []).some((p: string) =>
    p === 'student-expenses:manage' || p === 'user:manage' || p === 'access:assign'
  )
  const groups = useMemo(() => {
    const base = [...NAV_GROUPS]
    if (showUsers) {
      base.push({
        label: 'ADMINISTRATION',
        items: [{ text: 'Portal Users', path: '/student-expenses/users', icon: <UserCog size={18} /> }],
      })
    }
    return base
  }, [showUsers])

  const pageTitle = useMemo(() => {
    for (const group of groups) {
      const hit = group.items.find((i) => i.path === location.pathname)
      if (hit) return hit.text
    }
    return 'Dashboard'
  }, [groups, location.pathname])

  if (!authReady) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <CircularProgress />
      </Box>
    )
  }
  if (!user) {
    return <Navigate to="/student-expenses/login" replace state={{ from: location.pathname }} />
  }
  if (!allowed) {
    return <Navigate to="/student-expenses/login" replace state={{ denied: true }} />
  }

  const handleLogout = async () => {
    useAuthStore.getState().logout()
    try { await signOut(auth) } catch { /* ignore */ }
    navigate('/student-expenses/login', { replace: true })
  }

  const displayName = user.displayName || user.email?.split('@')[0] || 'User'
  const initials = user.displayName
    ? user.displayName.split(' ').map((n) => n[0]).join('').slice(0, 3)
    : user.email?.[0].toUpperCase() || 'U'

  const dark = theme.palette.mode === 'dark'
  const defaultColor = dark ? '#cbd5e1' : '#334155'
  const activeBg = dark ? alpha(BRAND_TEAL, 0.15) : alpha(BRAND_TEAL, 0.08)
  const hoverBg = dark ? alpha('#fff', 0.04) : alpha('#000', 0.04)

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ px: 3, py: 2, justifyContent: 'flex-start' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box component="img" src={logoSquare} alt="Logo" sx={{ width: 36, height: 36, objectFit: 'contain', flexShrink: 0 }} />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 900, color: 'primary.main', letterSpacing: '-0.04em', fontSize: '1.25rem', lineHeight: 1.15 }}>
              IntelliAttend
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600 }}>
              Student Expenses Portal
            </Typography>
          </Box>
        </Box>
      </Toolbar>
      <Divider />

      <List component="div" sx={{ px: 1.5, flexGrow: 1, overflowY: 'auto' }}>
        {groups.map((group) => (
          <Box key={group.label} sx={{ mt: 2, mb: 0.5 }}>
            <Typography variant="overline" sx={{ px: 1.5, display: 'block', fontWeight: 700, fontSize: '0.72rem', letterSpacing: '0.08em', color: dark ? '#94a3b8' : '#94a3b8' }}>
              {group.label}
            </Typography>
            {group.items.map((item) => {
              const isActive = location.pathname === item.path
              return (
                <ListItem key={item.path} disablePadding sx={{ mb: 0.4 }}>
                  <ListItemButton
                    onClick={() => { navigate(item.path); setMobileOpen(false) }}
                    sx={{
                      borderRadius: 2,
                      justifyContent: 'flex-start',
                      px: 1.8,
                      py: 0.9,
                      transition: 'all 0.18s ease',
                      bgcolor: isActive ? activeBg : 'transparent',
                      color: isActive ? BRAND_TEAL : defaultColor,
                      '&:hover': {
                        bgcolor: isActive ? activeBg : hoverBg,
                        color: isActive ? BRAND_TEAL : (dark ? '#ffffff' : '#0f172a'),
                      },
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        color: isActive ? BRAND_TEAL : (dark ? '#94a3b8' : '#64748b'),
                        minWidth: 34,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-start',
                        '& svg': { width: 18, height: 18, strokeWidth: isActive ? 2.2 : 1.8 },
                      }}
                    >
                      {item.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={item.text}
                      primaryTypographyProps={{
                        fontWeight: isActive ? 600 : 500,
                        variant: 'body2',
                        fontSize: '0.86rem',
                        letterSpacing: '-0.01em',
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              )
            })}
          </Box>
        ))}
      </List>

      <Box sx={{ p: 1.5 }}>
        <Divider sx={{ mb: 1 }} />
        <ListItem disablePadding sx={{ mb: 0.4 }}>
          <ListItemButton
            onClick={() => { setMobileOpen(false); setProfileOpen(true) }}
            sx={{
              borderRadius: 2, justifyContent: 'flex-start', px: 1.8, py: 0.9,
              color: defaultColor,
              '&:hover': { bgcolor: hoverBg, color: dark ? '#ffffff' : '#0f172a' },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: dark ? '#94a3b8' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', '& svg': { width: 18, height: 18, strokeWidth: 1.8 } }}>
              <Settings size={18} />
            </ListItemIcon>
            <ListItemText
              primary="Profile Settings"
              primaryTypographyProps={{ variant: 'body2', fontWeight: 500, fontSize: '0.86rem', letterSpacing: '-0.01em' }}
            />
          </ListItemButton>
        </ListItem>
        <ListItem disablePadding sx={{ mb: 0.4 }}>
          <ListItemButton
            onClick={() => void handleLogout()}
            sx={{
              borderRadius: 2, color: 'error.main', justifyContent: 'flex-start', px: 1.8, py: 0.9,
              '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.08) },
            }}
          >
            <ListItemIcon sx={{ minWidth: 34, color: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
              <LogOut size={18} />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              primaryTypographyProps={{ variant: 'body2', fontWeight: 600, fontSize: '0.86rem', letterSpacing: '-0.01em' }}
            />
          </ListItemButton>
        </ListItem>

        <Box
          onClick={() => setProfileOpen(true)}
          sx={{
            px: 2, py: 1.5, mt: 1, display: 'flex', alignItems: 'center', gap: 1.5,
            cursor: 'pointer', borderRadius: 3, bgcolor: alpha(theme.palette.divider, 0.04),
            border: '1px solid', borderColor: 'divider', transition: 'background-color 0.2s',
            '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08) },
          }}
        >
          <Avatar sx={{ bgcolor: '#14B8A6', color: '#fff', width: 38, height: 38, fontWeight: 700, flexShrink: 0 }}>
            {initials}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
              {displayName}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.72rem' }}>
              {user.email}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.72rem' }}>
              {institutionName}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  )

  const notificationItems = notifications.data?.notifications ?? []

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', bgcolor: 'background.default', minHeight: '100vh', overflowX: 'hidden', fontFamily: '"Inter", "Roboto", "system-ui", sans-serif' }}>
      {/* ── Sidebar (in flow, sticky) ── */}
      <Box component="nav" sx={{ flexShrink: 0 }}>
        <Drawer
          variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH, border: 'none' } }}
        >
          {drawer}
        </Drawer>
        <Box sx={{ display: { xs: 'none', md: collapsed ? 'none' : 'block' }, width: DRAWER_WIDTH, position: 'sticky', top: 0, height: '100vh', borderRight: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
          {drawer}
        </Box>
      </Box>

      {/* ── Main content ── */}
      <Box
        component="main"
        sx={{
          flex: '1 1 0%',
          minWidth: 0,
          p: 0,
          position: 'relative',
          height: '100vh',
          maxHeight: '100dvh',
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        <AppBar
          position="sticky"
          elevation={0}
          sx={{
            top: 0,
            bgcolor: alpha(theme.palette.background.paper, 0.8),
            backdropFilter: 'blur(8px)',
            borderBottom: '1px solid',
            borderColor: 'divider',
            zIndex: (t) => t.zIndex.drawer + 1,
          }}
        >
          <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 } }}>
            <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={() => setMobileOpen(true)}
              sx={{ mr: 1, display: { md: 'none' }, color: 'text.primary' }}>
              <MenuIcon size={22} />
            </IconButton>
            <IconButton aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} color="inherit" edge="start"
              onClick={() => setCollapsed((v) => !v)}
              sx={{ mr: 1, display: { xs: 'none', md: 'inline-flex' }, color: 'text.primary' }}>
              <MenuIcon size={22} />
            </IconButton>
            <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.1rem' }, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {pageTitle}
            </Typography>
            <Box sx={{ flexGrow: 1 }} />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, mr: 0.5 }}>
              <NotificationBell onClick={() => setNotificationsOpen(true)} />
              <Tooltip title={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}>
                <IconButton aria-label={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}
                  onClick={toggleTheme} color="inherit" sx={{ color: 'text.secondary', p: { xs: 0.75, sm: 1 } }}>
                  {mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
                </IconButton>
              </Tooltip>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: { xs: 0.5, sm: 1 } }}>
                <Box sx={{
                  width: 8, height: 8, borderRadius: '50%',
                  bgcolor: isConnected ? '#00A36C' : '#EA5455',
                  boxShadow: isConnected ? '0 0 8px #00A36C' : 'none',
                  transition: 'all 0.3s ease', flexShrink: 0,
                }} />
                <Typography variant="caption" color={isConnected ? 'success.main' : 'error.main'}
                  sx={{ fontWeight: 600, userSelect: 'none', display: { xs: 'none', sm: 'inline' } }}>
                  {isConnected ? 'LIVE SYSTEMS' : 'OFFLINE'}
                </Typography>
              </Box>
            </Box>
          </Toolbar>
        </AppBar>

        <Box sx={{ maxWidth: { xs: '100%', xl: 1800 }, mx: 'auto', width: '100%', position: 'relative', zIndex: 1, p: { xs: 1.5, sm: 2.5, md: 3 }, pb: 4 }}>
          <Outlet />
        </Box>
      </Box>

      {/* ── Notifications drawer ── */}
      <Drawer
        anchor="right"
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 400 }, p: 0, bgcolor: 'background.default' } }}
        sx={{ zIndex: 1400 }}
      >
        <Box sx={{ p: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
          <Typography variant="h6" fontWeight="bold">Notifications</Typography>
          <IconButton size="small" onClick={() => setNotificationsOpen(false)}><X size={18} /></IconButton>
        </Box>
        <Box sx={{ p: 2, overflowY: 'auto' }}>
          {notifications.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={22} /></Box>
          ) : notificationItems.length === 0 ? (
            <Typography color="text.secondary" variant="body2" sx={{ py: 3, textAlign: 'center' }}>
              No notifications yet.
            </Typography>
          ) : (
            notificationItems.map((n) => (
              <Box
                key={n.id}
                onClick={() => { if (!n.read) markRead.mutate(n.id) }}
                sx={{ p: 2, mb: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: n.read ? 'background.paper' : 'action.hover', cursor: n.read ? 'default' : 'pointer' }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{n.title || 'Notification'}</Typography>
                {n.body && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{n.body}</Typography>}
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>{new Date(n.created_at).toLocaleString()}</Typography>
              </Box>
            ))
          )}
        </Box>
      </Drawer>

      <ProfileSettingsDialog open={profileOpen} onClose={() => setProfileOpen(false)} email={user.email} />
    </Box>
  )
}
