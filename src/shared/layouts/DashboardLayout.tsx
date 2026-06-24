import { useAuthStore, type UserRole } from '@features/auth/store/authStore'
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
} from '@mui/material'
import { useFirestoreHeartbeat } from '@shared/hooks/useFirestoreHeartbeat'
import { auth } from '@shared/lib/firebase'
import { useThemeMode } from '@shared/theme/ThemeContext'
import { NotificationBell } from '@features/notifications/components/NotificationBell'
import {
  Menu as MenuIcon,
  LayoutDashboard,
  Users,
  UserSquare2,
  BookOpen,
  History,
  MapPin,
  ShieldAlert,
  Settings,
  LogOut,
  Calendar,
  BarChart3,
  Activity,
  Zap,
  ShieldCheck,
  ClipboardCheck,
  ZapOff,
  Clock,
  Fingerprint,
  Sun,
  Moon,
  ChevronDown,
  UserCircle,
  Bell,
} from 'lucide-react'
import React, { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

const drawerWidth = 260

interface SidebarRoute {
  text: string
  icon: React.ReactNode
  path: string
  allowedAxes: string[]
}

const masterSidebarConfig: SidebarRoute[] = [
  // --- Executive (Higher Authorities) ---
  {
    text: 'Institutional Analytics',
    icon: <BarChart3 size={20} />,
    path: '/dashboard/executive',
    allowedAxes: ['higher_auth'],
  },
  {
    text: 'Department Rankings',
    icon: <Activity size={20} />,
    path: '/dashboard/executive/rankings',
    allowedAxes: ['higher_auth'],
  },
  {
    text: 'Security Threat Logs',
    icon: <ShieldAlert size={20} />,
    path: '/dashboard/executive/threat-logs',
    allowedAxes: ['higher_auth'],
  },
  {
    text: 'Compliance Audits',
    icon: <ClipboardCheck size={20} />,
    path: '/dashboard/executive/audits',
    allowedAxes: ['higher_auth'],
  },

  // --- Infrastructure (Super Admins) ---
  {
    text: 'System Health',
    icon: <Zap size={20} />,
    path: '/dashboard/infrastructure',
    allowedAxes: ['infra'],
  },
  {
    text: 'Server Metrics',
    icon: <Activity size={20} />,
    path: '/dashboard/infrastructure/metrics',
    allowedAxes: ['infra'],
  },
  {
    text: 'Poison Pill Feed',
    icon: <ZapOff size={20} />,
    path: '/dashboard/infrastructure/poison-pill',
    allowedAxes: ['infra'],
  },
  {
    text: 'Anomaly Logs',
    icon: <ShieldAlert size={20} />,
    path: '/dashboard/infrastructure/anomalies',
    allowedAxes: ['infra'],
  },
  {
    text: 'Security Overrides',
    icon: <Fingerprint size={20} />,
    path: '/dashboard/infrastructure/security',
    allowedAxes: ['infra'],
  },
  {
    text: 'Notifications',
    icon: <Bell size={20} />,
    path: '/dashboard/infrastructure/notifications',
    allowedAxes: ['infra'],
  },
  {
    text: 'Timetable Master',
    icon: <Calendar size={20} />,
    path: '/dashboard/infrastructure/timetable',
    allowedAxes: ['infra'],
  },
  {
    text: 'Slot Definitions',
    icon: <Clock size={20} />,
    path: '/dashboard/infrastructure/slot-definitions',
    allowedAxes: ['infra'],
  },

  // --- Academic (Admins) ---
  {
    text: 'Dashboard',
    icon: <LayoutDashboard size={20} />,
    path: '/dashboard/academic',
    allowedAxes: ['academic'],
  },
  {
    text: 'Course Directory',
    icon: <BookOpen size={20} />,
    path: '/dashboard/academic/classes',
    allowedAxes: ['academic'],
  },
  {
    text: 'Student Profiles',
    icon: <Users size={20} />,
    path: '/dashboard/academic/students',
    allowedAxes: ['academic'],
  },
  {
    text: 'Faculty Profiles',
    icon: <UserSquare2 size={20} />,
    path: '/dashboard/academic/faculty',
    allowedAxes: ['academic'],
  },
  {
    text: 'Timetable Master',
    icon: <Calendar size={20} />,
    path: '/dashboard/academic/timetable',
    allowedAxes: ['academic'],
  },
  {
    text: 'Slot Definitions',
    icon: <Clock size={20} />,
    path: '/dashboard/academic/slot-definitions',
    allowedAxes: ['academic'],
  },
  {
    text: 'Lecture Sessions',
    icon: <History size={20} />,
    path: '/dashboard/academic/sessions',
    allowedAxes: ['academic'],
  },
  {
    text: 'Room Mapping',
    icon: <MapPin size={20} />,
    path: '/dashboard/academic/rooms',
    allowedAxes: ['academic'],
  },
  {
    text: 'Notifications',
    icon: <Bell size={20} />,
    path: '/dashboard/academic/notifications',
    allowedAxes: ['academic'],
  },

  // --- Faculty ---
  {
    text: 'My Lectures',
    icon: <Calendar size={20} />,
    path: '/dashboard/faculty',
    allowedAxes: ['faculty'],
  },
  {
    text: 'Teaching Schedule',
    icon: <Clock size={20} />,
    path: '/dashboard/faculty/timetable',
    allowedAxes: ['faculty'],
  },
  {
    text: 'Audit Quarantine',
    icon: <ShieldCheck size={20} />,
    path: '/dashboard/faculty/quarantine',
    allowedAxes: ['faculty'],
  },
  {
    text: 'Session History',
    icon: <History size={20} />,
    path: '/dashboard/faculty/sessions',
    allowedAxes: ['faculty'],
  },

  // --- Students ---
  {
    text: 'Attendance Health',
    icon: <Activity size={20} />,
    path: '/dashboard/student',
    allowedAxes: ['student'],
  },
  {
    text: 'Academic Calendar',
    icon: <Calendar size={20} />,
    path: '/dashboard/student/calendar',
    allowedAxes: ['student'],
  },
  {
    text: 'Leave & OD Requests',
    icon: <ClipboardCheck size={20} />,
    path: '/dashboard/student/leaves',
    allowedAxes: ['student'],
  },
  {
    text: 'My Timetable',
    icon: <Clock size={20} />,
    path: '/dashboard/student/timetable',
    allowedAxes: ['student'],
  },
  {
    text: 'Live Sessions',
    icon: <Zap size={20} />,
    path: '/dashboard/student/sessions',
    allowedAxes: ['student'],
  },
  {
    text: 'Attendance History',
    icon: <History size={20} />,
    path: '/dashboard/student/attendance',
    allowedAxes: ['student'],
  },
  {
    text: 'Faculty Directory',
    icon: <Users size={20} />,
    path: '/dashboard/student/faculty',
    allowedAxes: ['student'],
  },
  {
    text: 'Progress Tracking',
    icon: <BarChart3 size={20} />,
    path: '/dashboard/student/progress',
    allowedAxes: ['student'],
  },
  {
    text: 'Leave Simulator',
    icon: <BookOpen size={20} />,
    path: '/dashboard/student/simulator',
    allowedAxes: ['student'],
  },
]

interface LayoutProps {
  children: React.ReactNode
}

function mapRoleToAxis(role: UserRole | null): string {
  if (!role) return 'unknown'
  switch (role) {
    case 'student':
      return 'student'
    case 'faculty':
      return 'faculty'
    case 'admin':
      return 'academic'
    case 'super_admin':
      return 'infra'
    case 'higher_auth':
      return 'higher_auth'
    default:
      return 'unknown'
  }
}

export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const theme = useTheme()
  const { mode, toggleTheme } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, role, claims } = useAuthStore()
  const isConnected = useFirestoreHeartbeat()

  const currentAxis = claims?.clearance_axis || mapRoleToAxis(role)

  const accessibleRoutes = masterSidebarConfig.filter((route) =>
    route.allowedAxes.includes(currentAxis),
  )

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen)
  }

  const handleProfileClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget)
  }

  const handleProfileClose = () => {
    setAnchorEl(null)
  }

  const handleNavigateToProfile = () => {
    handleProfileClose()
    if (currentAxis === 'infra') navigate('/dashboard/infrastructure/profile')
    else if (currentAxis === 'academic') navigate('/dashboard/academic/profile')
    else if (currentAxis === 'higher_auth') navigate('/dashboard/executive/profile')
    else navigate(`/dashboard/${currentAxis}/profile`)
  }

  const handleNavigateToSettings = () => {
    handleProfileClose()
    // Assuming settings is available on infra, academic, higher_auth. Adjust if needed for students/faculty.
    if (['infra', 'academic', 'higher_auth'].includes(currentAxis)) {
      navigate(
        `/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : 'executive'}/settings`,
      )
    }
  }

  const handleLogout = async () => {
    handleProfileClose()
    useAuthStore.getState().logout()
    try {
      await auth.signOut()
    } catch {
      // ignore logout err
    }
    navigate('/login')
  }

  const roleLabels: Record<string, string> = {
    higher_auth: 'Higher Authority',
    super_admin: 'Super Admin',
    admin: 'Administrator',
    faculty: 'Faculty Member',
    student: 'Student',
  }

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Toolbar sx={{ px: 3, py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: 1,
              bgcolor: theme.palette.primary.main,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 900,
              fontSize: '1rem',
            }}
          >
            IA
          </Box>
          <Typography
            variant="h6"
            sx={{
              fontWeight: 900,
              color: theme.palette.primary.main,
              letterSpacing: '-0.04em',
              fontSize: '1.25rem',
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
              px: 3,
              py: 2.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              cursor: 'pointer',
              transition: 'background-color 0.2s',
              '&:hover': {
                bgcolor: alpha(theme.palette.primary.main, 0.05),
              },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, width: '100%' }}>
              <Avatar sx={{ bgcolor: theme.palette.primary.main, width: 40, height: 40 }}>
                {user.email?.[0].toUpperCase()}
              </Avatar>
              <Box sx={{ overflow: 'hidden', flexGrow: 1 }}>
                <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                  {user.displayName || 'User'}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  sx={{ display: 'block' }}
                >
                  {user.email}
                </Typography>
              </Box>
              <ChevronDown size={16} color={theme.palette.text.secondary} />
            </Box>
            {role && (
              <Box sx={{ display: 'flex' }}>
                <Chip
                  label={roleLabels[role] || 'User'}
                  size="small"
                  color="primary"
                  variant="outlined"
                  sx={{ mt: 1, fontWeight: 600, fontSize: '0.65rem', textTransform: 'uppercase' }}
                />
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
                width: 220,
                mt: 1,
                borderRadius: 3,
                boxShadow:
                  theme.palette.mode === 'dark'
                    ? '0 8px 32px rgba(0,0,0,0.6)'
                    : '0 8px 32px rgba(0,0,0,0.1)',
                border: `1px solid ${theme.palette.divider}`,
              },
            }}
          >
            <Box sx={{ px: 2, py: 1.5, mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Signed in as
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {user.email}
              </Typography>
            </Box>
            <MenuItem onClick={handleNavigateToProfile} sx={{ py: 1.5, px: 2, gap: 1.5 }}>
              <UserCircle size={18} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                My Profile
              </Typography>
            </MenuItem>
            {['infra', 'academic', 'higher_auth'].includes(currentAxis) && (
              <MenuItem onClick={handleNavigateToSettings} sx={{ py: 1.5, px: 2, gap: 1.5 }}>
                <Settings size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Account Settings
                </Typography>
              </MenuItem>
            )}
            <Divider sx={{ my: 1 }} />
            <MenuItem
              onClick={handleLogout}
              sx={{ py: 1.5, px: 2, gap: 1.5, color: theme.palette.error.main }}
            >
              <LogOut size={18} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                Sign out
              </Typography>
            </MenuItem>
          </Menu>
        </>
      )}

      <Divider sx={{ mb: 1 }} />

      <List sx={{ px: 2, flexGrow: 1, overflowY: 'auto' }}>
        {accessibleRoutes.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (location.pathname.startsWith(item.path) && item.path !== `/dashboard/${currentAxis}`)
          return (
            <ListItem key={`${item.text}-${item.path}`} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={() => navigate(item.path)}
                sx={{
                  borderRadius: 2,
                  bgcolor: isActive ? alpha(theme.palette.primary.main, 0.1) : 'transparent',
                  color: isActive ? theme.palette.primary.main : 'inherit',
                  '&:hover': {
                    bgcolor: isActive
                      ? alpha(theme.palette.primary.main, 0.15)
                      : theme.palette.action.hover,
                  },
                }}
              >
                <ListItemIcon
                  sx={{ color: isActive ? theme.palette.primary.main : 'inherit', minWidth: 40 }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{ fontWeight: isActive ? 700 : 500, variant: 'body2' }}
                />
              </ListItemButton>
            </ListItem>
          )
        })}
      </List>

      <Box sx={{ p: 2 }}>
        <Divider sx={{ mb: 1 }} />
        {['infra', 'academic', 'higher_auth'].includes(currentAxis) && (
          <ListItem disablePadding>
            <ListItemButton
              onClick={() =>
                navigate(
                  `/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : 'executive'}/settings`,
                )
              }
              sx={{
                borderRadius: 2,
                bgcolor: location.pathname.includes('/settings')
                  ? alpha(theme.palette.primary.main, 0.1)
                  : 'transparent',
                color: location.pathname.includes('/settings')
                  ? theme.palette.primary.main
                  : 'inherit',
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 40,
                  color: location.pathname.includes('/settings')
                    ? theme.palette.primary.main
                    : 'inherit',
                }}
              >
                <Settings size={20} />
              </ListItemIcon>
              <ListItemText
                primary="Settings"
                primaryTypographyProps={{
                  variant: 'body2',
                  fontWeight: location.pathname.includes('/settings') ? 700 : 400,
                }}
              />
            </ListItemButton>
          </ListItem>
        )}
        <ListItem disablePadding>
          <ListItemButton
            onClick={handleLogout}
            sx={{ borderRadius: 2, color: theme.palette.error.main }}
          >
            <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
              <LogOut size={20} />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
            />
          </ListItemButton>
        </ListItem>
      </Box>
    </Box>
  )

  return (
    <Box
      sx={{
        display: 'flex',
        bgcolor: theme.palette.background.default,
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
          bgcolor: alpha(theme.palette.background.paper, 0.8),
          backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${theme.palette.divider}`,
          zIndex: (theme) => theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' }, color: 'text.primary' }}
          >
            <MenuIcon />
          </IconButton>
          <Typography
            variant="h6"
            noWrap
            component="div"
            sx={{ color: 'text.primary', fontWeight: 700, fontSize: '1.1rem' }}
          >
            {accessibleRoutes.find((item) => item.path === location.pathname)?.text ||
              'Institutional Portal'}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 2 }}>
            <NotificationBell
              onClick={() =>
                navigate(
                  `/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : 'executive'}/notifications`,
                )
              }
            />
            <Tooltip title={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}>
              <IconButton onClick={toggleTheme} color="inherit" sx={{ color: 'text.secondary' }}>
                {mode === 'light' ? <Moon size={20} /> : <Sun size={20} />}
              </IconButton>
            </Tooltip>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, ml: 1 }}>
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: isConnected ? '#00A36C' : '#EA5455',
                  boxShadow: isConnected ? '0 0 8px #00A36C' : 'none',
                  transition: 'all 0.3s ease',
                }}
              />
              <Typography
                variant="caption"
                color={isConnected ? 'success.main' : 'error.main'}
                sx={{ fontWeight: 600, userSelect: 'none' }}
              >
                {isConnected ? 'LIVE SYSTEMS' : 'OFFLINE'}
              </Typography>
            </Box>
          </Box>
        </Toolbar>
      </AppBar>
      <Box component="nav" sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}>
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, border: 'none' },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
              borderRight: `1px solid ${theme.palette.divider}`,
            },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          mt: '64px',
          position: 'relative',
          height: 'calc(100vh - 64px)',
          overflowY: 'auto',
          overflowX: 'hidden',
        }}
      >
        <Box sx={{ position: 'relative', zIndex: 1 }}>{children}</Box>
      </Box>
    </Box>
  )
}
