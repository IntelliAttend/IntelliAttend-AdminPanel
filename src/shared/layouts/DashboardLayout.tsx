import { useAuthStore, mapRoleToAxis } from '@features/auth/store/authStore'
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useTheme,
  Avatar,
  Chip,
  alpha,
  Tooltip,
  Menu,
  MenuItem,
  CircularProgress,
} from '@mui/material'
import { useApiHeartbeat } from '@shared/hooks/useApiHeartbeat'
import { auth } from '@shared/lib/firebase'
import { useThemeMode } from '@shared/theme/ThemeContext'
import { NotificationBell } from '@features/notifications/components/NotificationBell'
import {
  BarChart3,
  Menu as MenuIcon,
  LayoutDashboard,
  Users,
  UserSquare2,
  BookOpen,
  History,
  Settings,
  LogOut,
  Calendar,
  Clock,
  Fingerprint,
  Sun,
  Moon,
  ChevronDown,
  UserCircle,
  Bell,
  Monitor,
  FileUp,
  Database,
  Upload,
  Building2,
  Layers,
  Megaphone,
  AlertTriangle,
  ClipboardList,
  Download,
  Image,
} from 'lucide-react'
import React, { useState, Suspense } from 'react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
import logoSquare from '@assets/logo_square.png'

const drawerWidth = 260

interface SidebarRoute {
  text: string
  icon: React.ReactNode
  path: string
  allowedAxes: string[]
}

const masterSidebarConfig: SidebarRoute[] = [
  // --- Infrastructure (Super Admins) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/infrastructure',                       allowedAxes: ['infra'] },
  { text: 'Infrastructure',     icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/rooms',                 allowedAxes: ['infra'] },
  { text: 'Board Assignment',   icon: <Layers size={20} />,             path: '/dashboard/infrastructure/boards',                allowedAxes: ['infra'] },
  { text: 'Security',           icon: <Fingerprint size={20} />,        path: '/dashboard/infrastructure/security',               allowedAxes: ['infra'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/infrastructure/smartboards',            allowedAxes: ['infra'] },
  { text: 'Updates',            icon: <Upload size={20} />,             path: '/dashboard/infrastructure/updates',                allowedAxes: ['infra'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/infrastructure/notifications',          allowedAxes: ['infra'] },
  { text: 'Board Broadcasts',   icon: <Megaphone size={20} />,          path: '/dashboard/infrastructure/smartboards/notify',     allowedAxes: ['infra'] },
  { text: 'Media Push',         icon: <Image size={20} />,              path: '/dashboard/infrastructure/smartboards/media-push', allowedAxes: ['infra'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/infrastructure/timetable',              allowedAxes: ['infra'] },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/infrastructure/slot-definitions',       allowedAxes: ['infra'] },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/infrastructure/resources',              allowedAxes: ['infra'] },
  { text: 'Storage',            icon: <Database size={20} />,           path: '/dashboard/infrastructure/storage',                 allowedAxes: ['infra'] },

  // --- Academic (Admins) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/academic',                              allowedAxes: ['academic'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/academic/curriculum',                   allowedAxes: ['academic'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/academic/notifications',                allowedAxes: ['academic'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/academic/smartboards',                  allowedAxes: ['academic'] },
  { text: 'Download Software', icon: <Download size={20} />,        path: '/dashboard/academic/smartboards/download',  allowedAxes: ['academic'] },
  { text: 'Board Broadcasts',   icon: <Megaphone size={20} />,          path: '/dashboard/academic/smartboards/notify',           allowedAxes: ['academic'] },
  { text: 'Media Push',         icon: <Image size={20} />,              path: '/dashboard/academic/smartboards/media-push',       allowedAxes: ['academic'] },
  { text: 'Classes',            icon: <BookOpen size={20} />,           path: '/dashboard/academic/classes',                      allowedAxes: ['academic'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/academic/sessions',                     allowedAxes: ['academic'] },
  { text: 'Students',           icon: <Users size={20} />,              path: '/dashboard/academic/students',                     allowedAxes: ['academic'] },
  { text: 'Faculty',            icon: <UserSquare2 size={20} />,        path: '/dashboard/academic/faculty',                      allowedAxes: ['academic'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/academic/timetable',                    allowedAxes: ['academic'] },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/academic/slot-definitions',             allowedAxes: ['academic'] },

  // --- Faculty Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/faculty',                               allowedAxes: ['faculty'] },
  { text: 'My Students',        icon: <Users size={20} />,              path: '/dashboard/faculty/students',                      allowedAxes: ['faculty'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/attendance',                    allowedAxes: ['faculty'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/faculty/sessions',                      allowedAxes: ['faculty'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/reports',                       allowedAxes: ['faculty'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/faculty/timetable',                     allowedAxes: ['faculty'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/faculty/curriculum',                    allowedAxes: ['faculty'] },
  { text: 'My Resources',       icon: <FileUp size={20} />,             path: '/dashboard/faculty/resources',                     allowedAxes: ['faculty'] },
  { text: 'Notifications',      icon: <Bell size={20} />,               path: '/dashboard/faculty/notifications',                 allowedAxes: ['faculty'] },

  // --- Student Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/student',                               allowedAxes: ['student'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/student/curriculum',                    allowedAxes: ['student'] },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/student/resources',                     allowedAxes: ['student'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/student/timetable',                     allowedAxes: ['student'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,           path: '/dashboard/student/attendance',                    allowedAxes: ['student'] },

  // --- HOD (Head of Department) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/hod',                                   allowedAxes: ['hod'] },
  { text: 'Department Students',icon: <Users size={20} />,              path: '/dashboard/hod/students',                          allowedAxes: ['hod'] },
  { text: 'Department Faculty', icon: <UserSquare2 size={20} />,        path: '/dashboard/hod/faculty',                           allowedAxes: ['hod'] },
  { text: 'Allocation',         icon: <ClipboardList size={20} />,      path: '/dashboard/hod/allocation',                        allowedAxes: ['hod'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/hod/sessions',                          allowedAxes: ['hod'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/hod/curriculum',                        allowedAxes: ['hod'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/hod/timetable',                         allowedAxes: ['hod'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/hod/notifications',                     allowedAxes: ['hod'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/hod/smartboards',                       allowedAxes: ['hod'] },

  // --- Principal / Oversight ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/oversight',                             allowedAxes: ['oversight'] },
  { text: 'All Departments',    icon: <Building2 size={20} />,          path: '/dashboard/oversight/departments',                 allowedAxes: ['oversight'] },
  { text: 'All Faculty',        icon: <UserSquare2 size={20} />,        path: '/dashboard/oversight/faculty',                     allowedAxes: ['oversight'] },
  { text: 'All Students',       icon: <Users size={20} />,              path: '/dashboard/oversight/students',                    allowedAxes: ['oversight'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/oversight/sessions',                    allowedAxes: ['oversight'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/oversight/reports',                     allowedAxes: ['oversight'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/oversight/smartboards',                 allowedAxes: ['oversight'] },
  { text: 'Emergency',          icon: <AlertTriangle size={20} />,      path: '/dashboard/oversight/smartboards/emergency',        allowedAxes: ['oversight'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/oversight/notifications',               allowedAxes: ['oversight'] },
]

interface LayoutProps {
  children?: React.ReactNode
}


/** Small in-content spinner — sidebar and appbar are completely unaffected */
const ContentLoader = () => (
  <Box
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '60vh',
      width: '100%',
    }}
  >
    <CircularProgress color="primary" size={36} thickness={4} />
  </Box>
)

export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const theme = useTheme()
  const { mode, toggleTheme } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, role, claims } = useAuthStore()
  const isConnected = useApiHeartbeat()

  const currentAxis = ((claims?.clearance_axis as string) || mapRoleToAxis(role)) as string
  const accessibleRoutes = masterSidebarConfig.filter((r) => r.allowedAxes.includes(currentAxis))

  const handleDrawerToggle = () => setMobileOpen(!mobileOpen)
  const handleProfileClick = (e: React.MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)
  const handleProfileClose = () => setAnchorEl(null)



  const handleLogout = async () => {
    handleProfileClose()
    useAuthStore.getState().logout()
    try { await auth.signOut() } catch { /* ignore */ }
    navigate('/login')
  }

  const roleLabels: Record<string, string> = {
    higher_auth: 'Higher Authority',
    super_admin:  'Super Admin',
    admin:        'Administrator',
    faculty:      'Faculty Member',
    student:      'Student',
    hod:          'Head of Department',
    principal:    'Principal',
  }

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ px: { xs: 2, sm: 1.5, md: 3 }, py: 2, justifyContent: { xs: 'flex-start', sm: 'center', md: 'flex-start' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box component="img" src={logoSquare} alt="Logo" sx={{ width: 36, height: 36, objectFit: 'contain', flexShrink: 0 }} />
          <Typography
            variant="h6"
            sx={{
              fontWeight: 900,
              color: theme.palette.primary.main,
              letterSpacing: '-0.04em',
              fontSize: '1.25rem',
              display: { xs: 'block', sm: 'none', md: 'block' },
            }}
          >
            IntelliAttend
          </Typography>
        </Box>
      </Toolbar>
      <Divider />

      {user && (
        <>
          <Box
            onClick={handleProfileClick}
            sx={{
              px: { xs: 3, sm: 1.5, md: 3 },
              py: 2.5,
              display: 'flex',
              flexDirection: 'column',
              alignItems: { xs: 'flex-start', sm: 'center', md: 'flex-start' },
              gap: 1,
              cursor: 'pointer',
              transition: 'background-color 0.2s',
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.05) },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%', justifyContent: { xs: 'flex-start', sm: 'center', md: 'flex-start' } }}>
              <Avatar sx={{ bgcolor: theme.palette.primary.main, width: 40, height: 40, flexShrink: 0 }}>
                {user.email?.[0].toUpperCase()}
              </Avatar>
              <Box sx={{ overflow: 'hidden', flexGrow: 1, display: { xs: 'block', sm: 'none', md: 'block' } }}>
                <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>{user.displayName || 'User'}</Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{user.email}</Typography>
              </Box>
              <Box sx={{ display: { xs: 'block', sm: 'none', md: 'block' } }}>
                <ChevronDown size={16} color={theme.palette.text.secondary} />
              </Box>
            </Box>
            {role && (
              <Box sx={{ display: { xs: 'flex', sm: 'none', md: 'flex' } }}>
                <Chip label={roleLabels[role] || 'User'} size="small" color="primary" variant="outlined"
                  sx={{ mt: 1, fontWeight: 600, fontSize: '0.65rem', textTransform: 'uppercase' }} />
              </Box>
            )}
          </Box>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={handleProfileClose}
            transformOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'top' }}
            PaperProps={{
              sx: {
                width: 220, mt: 1, borderRadius: 3,
                boxShadow: theme.palette.mode === 'dark' ? '0 8px 32px rgba(0,0,0,0.6)' : '0 8px 32px rgba(0,0,0,0.1)',
                border: `1px solid ${theme.palette.divider}`,
              },
            }}
          >
            <Box sx={{ px: 2, py: 1.5, mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Signed in as</Typography>
              <Typography variant="body2" color="text.secondary" noWrap>{user.email}</Typography>
            </Box>
            <MenuItem
              component={Link}
              to={currentAxis === 'infra' ? '/dashboard/infrastructure/profile' : currentAxis === 'academic' ? '/dashboard/academic/profile' : `/dashboard/${currentAxis}/profile`}
              onClick={handleProfileClose}
              sx={{ py: 1.5, px: 2, gap: 1.5 }}
            >
              <UserCircle size={18} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>My Profile</Typography>
            </MenuItem>
            {['infra', 'academic', 'hod', 'oversight', 'higher_auth'].includes(currentAxis) && (
              <MenuItem
                component={Link}
                to={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
                onClick={handleProfileClose}
                sx={{ py: 1.5, px: 2, gap: 1.5 }}
              >
                <Settings size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>Account Settings</Typography>
              </MenuItem>
            )}
            <Divider sx={{ my: 1 }} />
            <MenuItem onClick={handleLogout} sx={{ py: 1.5, px: 2, gap: 1.5, color: theme.palette.error.main }}>
              <LogOut size={18} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Sign out</Typography>
            </MenuItem>
          </Menu>
        </>
      )}

      <Divider sx={{ mb: 1 }} />

      <List sx={{ px: { xs: 2, sm: 1, md: 2 }, flexGrow: 1, overflowY: 'auto' }}>
        {accessibleRoutes.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (location.pathname.startsWith(item.path) && item.path !== `/dashboard/${currentAxis}`)
          const isEmergency = item.text === 'Emergency Alert'
          const defaultColor = isEmergency ? theme.palette.error.main : 'inherit'
          const activeBg = isEmergency ? alpha(theme.palette.error.main, 0.15) : alpha(theme.palette.primary.main, 0.1)
          const hoverBg = isEmergency ? alpha(theme.palette.error.main, 0.2) : (isActive ? alpha(theme.palette.primary.main, 0.15) : theme.palette.action.hover)

          return (
            <ListItem key={`${item.text}-${item.path}`} disablePadding sx={{ mb: 0.5 }}>
              <Tooltip title={item.text} placement="right" disableHoverListener={Boolean(mobileOpen)}>
                <ListItemButton
                  component={Link}
                  to={item.path}
                  sx={{
                    borderRadius: 2,
                    justifyContent: { xs: 'flex-start', sm: 'center', md: 'flex-start' },
                    px: { xs: 2, sm: 1.5, md: 2 },
                    transition: 'background-color 0.15s ease, color 0.15s ease',
                    bgcolor: isActive ? activeBg : 'transparent',
                    color: isActive ? (isEmergency ? theme.palette.error.main : theme.palette.primary.main) : defaultColor,
                    '&:hover': {
                      bgcolor: hoverBg,
                    },
                  }}
                >
                  <ListItemIcon sx={{ color: isActive ? (isEmergency ? theme.palette.error.main : theme.palette.primary.main) : defaultColor, minWidth: { xs: 40, sm: 0, md: 40 }, justifyContent: 'center' }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.text}
                    primaryTypographyProps={{ fontWeight: isActive ? 700 : 500, variant: 'body2' }}
                    sx={{ display: { xs: 'block', sm: 'none', md: 'block' } }}
                  />
                </ListItemButton>
              </Tooltip>
            </ListItem>
          )
        })}
      </List>

      <Box sx={{ p: { xs: 2, sm: 1, md: 2 } }}>
        <Divider sx={{ mb: 1 }} />
        {['infra', 'academic', 'hod', 'oversight', 'higher_auth'].includes(currentAxis) && (
          <ListItem disablePadding>
            <Tooltip title="Settings" placement="right">
              <ListItemButton
                component={Link}
                to={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
                sx={{
                  borderRadius: 2,
                  justifyContent: { xs: 'flex-start', sm: 'center', md: 'flex-start' },
                  px: { xs: 2, sm: 1.5, md: 2 },
                  bgcolor: location.pathname.includes('/settings') ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                  color: location.pathname.includes('/settings') ? theme.palette.primary.main : 'inherit',
                }}
              >
                <ListItemIcon sx={{ minWidth: { xs: 40, sm: 0, md: 40 }, color: location.pathname.includes('/settings') ? theme.palette.primary.main : 'inherit', justifyContent: 'center' }}>
                  <Settings size={20} />
                </ListItemIcon>
                <ListItemText
                  primary="Settings"
                  primaryTypographyProps={{ variant: 'body2', fontWeight: location.pathname.includes('/settings') ? 700 : 400 }}
                  sx={{ display: { xs: 'block', sm: 'none', md: 'block' } }}
                />
              </ListItemButton>
            </Tooltip>
          </ListItem>
        )}
        <ListItem disablePadding>
          <Tooltip title="Logout" placement="right">
            <ListItemButton onClick={handleLogout} sx={{ borderRadius: 2, color: theme.palette.error.main, justifyContent: { xs: 'flex-start', sm: 'center', md: 'flex-start' }, px: { xs: 2, sm: 1.5, md: 2 } }}>
              <ListItemIcon sx={{ minWidth: { xs: 40, sm: 0, md: 40 }, color: 'inherit', justifyContent: 'center' }}><LogOut size={20} /></ListItemIcon>
              <ListItemText primary="Logout" primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }} sx={{ display: { xs: 'block', sm: 'none', md: 'block' } }} />
            </ListItemButton>
          </Tooltip>
        </ListItem>
      </Box>
    </Box>
  )

  return (
    <Box sx={{ display: 'flex', bgcolor: theme.palette.background.default, minHeight: '100vh', overflow: 'hidden' }}>

      {/* ── Top AppBar — NEVER re-renders on route change ── */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { sm: `calc(100% - 72px)`, md: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: '72px', md: `${drawerWidth}px` },
          bgcolor: alpha(theme.palette.background.paper, 0.8),
          backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${theme.palette.divider}`,
          zIndex: (t) => t.zIndex.drawer + 1,
        }}
      >
        <Toolbar>
          <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' }, color: 'text.primary' }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: '1.1rem' }}>
            {accessibleRoutes.find((item) => item.path === location.pathname)?.text || 'Institutional Portal'}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 1 }}>
            <Link
              to={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/notifications`}
              style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex' }}
            >
              <NotificationBell onClick={() => {}} />
            </Link>
            <Tooltip title={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}>
              <IconButton aria-label={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}
                onClick={toggleTheme} color="inherit" sx={{ color: 'text.secondary' }}>
                {mode === 'light' ? <Moon size={20} /> : <Sun size={20} />}
              </IconButton>
            </Tooltip>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 1 }}>
              <Box
                sx={{
                  width: 8, height: 8, borderRadius: '50%',
                  bgcolor: isConnected ? '#00A36C' : '#EA5455',
                  boxShadow: isConnected ? '0 0 8px #00A36C' : 'none',
                  transition: 'all 0.3s ease',
                  flexShrink: 0
                }}
              />
              <Typography variant="caption" color={isConnected ? 'success.main' : 'error.main'}
                sx={{ fontWeight: 600, userSelect: 'none', display: { xs: 'none', sm: 'inline' } }}>
                {isConnected ? 'LIVE SYSTEMS' : 'OFFLINE'}
              </Typography>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>

      {/* ── Sidebar — NEVER re-renders on route change ── */}
      <Box component="nav" sx={{ width: { sm: 72, md: drawerWidth }, flexShrink: { sm: 0 } }}>
        <Drawer
          variant="temporary" open={mobileOpen} onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: 'block', sm: 'none' }, '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, border: 'none' } }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: { sm: 72, md: drawerWidth },
              borderRight: `1px solid ${theme.palette.divider}`,
              overflowX: 'hidden'
            }
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      {/* ── Main content — ONLY this area changes on navigation ── */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2, sm: 3 },
          width: { sm: `calc(100% - 72px)`, md: `calc(100% - ${drawerWidth}px)` },
          position: 'relative',
          height: '100vh',
          overflowY: 'auto',
        }}
      >
        <Toolbar />
        <Suspense fallback={<ContentLoader />}>
          <Box sx={{ maxWidth: 1440, mx: 'auto', width: '100%', position: 'relative', zIndex: 1 }}>
            {children ?? <Outlet />}
          </Box>
        </Suspense>
      </Box>
    </Box>
  )
}
