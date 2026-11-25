import React, { useState, useEffect, Suspense } from 'react'
import { useAuthStore, mapRoleToAxis } from '@features/auth/store/authStore'
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Button,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  useTheme,
  Avatar,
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
  ClipboardList,
  ClipboardCheck,
  UserPlus,
  FileSpreadsheet,
  CalendarClock,
  Maximize2,
  Minimize2,
  UserX,
  HelpCircle,
  ShieldCheck,
  BedDouble,
  Package,
  ShoppingCart,
  TrendingUp,
  Coffee,
} from 'lucide-react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import logoSquare from '@assets/logo_square.png'
import { SessionNavBar } from '@/components/ui/sidebar'

const drawerWidth = 260

interface SidebarRoute {
  text: string
  icon: React.ReactNode
  path: string
  allowedAxes: string[]
  /** If set, user must have ALL of these permissions to see this route */
  requiredPermissions?: string[]
  /** Contextual kitchen capabilities from /api/v1/access/me. */
  requiredCapabilities?: string[]
  /** Show the route when at least one of these capabilities is present. */
  requiredCapabilitiesAny?: string[]
}

const masterSidebarConfig: SidebarRoute[] = [
  // --- Infrastructure (Super Admins) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/infrastructure',                       allowedAxes: ['infra'] },
  { text: 'Infrastructure',     icon: <Building2 size={20} />,          path: '/dashboard/infrastructure/rooms',                 allowedAxes: ['infra'], requiredPermissions: ['room:view'] },
  { text: 'Board Assignment',   icon: <Layers size={20} />,             path: '/dashboard/infrastructure/boards',                allowedAxes: ['infra'], requiredPermissions: ['smartboard:view'] },
  { text: 'Security',           icon: <Fingerprint size={20} />,        path: '/dashboard/infrastructure/security',               allowedAxes: ['infra'], requiredPermissions: ['audit:view'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/infrastructure/smartboards',            allowedAxes: ['infra'], requiredPermissions: ['smartboard:view'] },
  { text: 'Updates',            icon: <Upload size={20} />,             path: '/dashboard/infrastructure/updates',                allowedAxes: ['infra'], requiredPermissions: ['smartboard:manage'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/infrastructure/notifications',          allowedAxes: ['infra'], requiredPermissions: ['notification:send'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/infrastructure/timetable',              allowedAxes: ['infra'] },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/infrastructure/slot-definitions',       allowedAxes: ['infra'] },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/infrastructure/resources',              allowedAxes: ['infra'] },
  { text: 'Storage',            icon: <Database size={20} />,           path: '/dashboard/infrastructure/storage',                 allowedAxes: ['infra'] },

  // --- Academic (Admins) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/academic',                              allowedAxes: ['academic'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/academic/smartboards',                  allowedAxes: ['academic'], requiredPermissions: ['smartboard:view'] },
  { text: 'Classes',            icon: <BookOpen size={20} />,           path: '/dashboard/academic/classes',                      allowedAxes: ['academic'] },
  { text: 'Students',           icon: <Users size={20} />,              path: '/dashboard/academic/students',                     allowedAxes: ['academic'], requiredPermissions: ['student:view'] },
  { text: 'Faculty',            icon: <UserSquare2 size={20} />,        path: '/dashboard/academic/faculty',                      allowedAxes: ['academic'], requiredPermissions: ['faculty:view'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/academic/curriculum',                   allowedAxes: ['academic'], requiredPermissions: ['curriculum:view'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/academic/timetable',                    allowedAxes: ['academic'] },
  { text: 'Slots',              icon: <Clock size={20} />,              path: '/dashboard/academic/slot-definitions',             allowedAxes: ['academic'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/academic/sessions',                     allowedAxes: ['academic'], requiredPermissions: ['session:view'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/academic/attendance',                   allowedAxes: ['academic'], requiredPermissions: ['attendance:view'] },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/academic/leave',                        allowedAxes: ['academic'] },
  { text: 'Reports',            icon: <FileSpreadsheet size={20} />,    path: '/dashboard/academic/reports',                      allowedAxes: ['academic'], requiredPermissions: ['report:view'] },
  { text: 'Role Assignments',   icon: <ShieldCheck size={20} />,        path: '/dashboard/academic/role-assignments',              allowedAxes: ['academic'], requiredPermissions: ['user:update'] },

  // --- Hostel seat inventory (warden) ---
  { text: 'Overview',           icon: <BedDouble size={20} />,          path: '/dashboard/hostel',                                allowedAxes: ['hostel'] },
  { text: 'Masters',            icon: <ClipboardList size={20} />,      path: '/dashboard/hostel/masters',                        allowedAxes: ['hostel'] },
  { text: 'Availability',       icon: <BarChart3 size={20} />,          path: '/dashboard/hostel/availability',                   allowedAxes: ['hostel'] },
  { text: 'Allocations',        icon: <History size={20} />,            path: '/dashboard/hostel/allocations',                    allowedAxes: ['hostel'] },
  { text: 'Joining Package',    icon: <ShoppingCart size={20} />,       path: '/dashboard/hostel/joining',                       allowedAxes: ['hostel'] },
  { text: 'Attendance',         icon: <ClipboardCheck size={20} />,     path: '/dashboard/hostel/attendance',                    allowedAxes: ['hostel'] },
  { text: 'Guest Beds',         icon: <UserPlus size={20} />,           path: '/dashboard/hostel/guests',                        allowedAxes: ['hostel'] },

  // --- Hostel kitchen, food inventory & consumption ---
  { text: 'Kitchen Overview',   icon: <LayoutDashboard size={20} />,   path: '/dashboard/kitchen',                                allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.view'] },
  { text: 'Sessions',           icon: <Coffee size={20} />,             path: '/dashboard/kitchen/snacks',                         allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.view', 'kitchen.menu.manage', 'kitchen.recipe.manage'] },
  { text: 'Kitchen Masters',    icon: <ClipboardList size={20} />,      path: '/dashboard/kitchen/masters',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.ingredient.manage'] },
  { text: 'Members & Counts',   icon: <Users size={20} />,              path: '/dashboard/kitchen/members',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.member.manage', 'kitchen.view'] },
  { text: 'Menus',              icon: <BookOpen size={20} />,           path: '/dashboard/kitchen/menus',                          allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.menu.manage', 'kitchen.view'] },
  { text: 'Recipes',            icon: <Package size={20} />,            path: '/dashboard/kitchen/recipes',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.recipe.manage', 'kitchen.view'] },
  { text: 'Daily Planning',     icon: <TrendingUp size={20} />,         path: '/dashboard/kitchen/planning',                       allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.plan.manage', 'kitchen.plan.approve', 'kitchen.view'] },
  { text: 'Stock & Ledger',     icon: <Database size={20} />,           path: '/dashboard/kitchen/stock',                          allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.stock.view'] },
  { text: 'Purchases',          icon: <ShoppingCart size={20} />,       path: '/dashboard/kitchen/purchases',                      allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.purchase.manage', 'kitchen.purchase.approve', 'kitchen.view'] },
  { text: 'Kitchen Operations', icon: <FileUp size={20} />,             path: '/dashboard/kitchen/operations',                     allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.issue.post', 'kitchen.consumption.post', 'kitchen.wastage.post', 'kitchen.view'] },
  { text: 'Reports & Audit',    icon: <FileSpreadsheet size={20} />,    path: '/dashboard/kitchen/reports',                        allowedAxes: ['kitchen', 'academic'], requiredCapabilitiesAny: ['kitchen.report.view'] },

  // --- Faculty Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/faculty',                               allowedAxes: ['faculty'] },
  { text: 'My Students',        icon: <Users size={20} />,              path: '/dashboard/faculty/students',                      allowedAxes: ['faculty'] },
  { text: 'Absentees',          icon: <UserX size={20} />,              path: '/dashboard/faculty/absentees',                     allowedAxes: ['faculty'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/faculty/timetable',                     allowedAxes: ['faculty'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/faculty/sessions',                      allowedAxes: ['faculty'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/attendance',                    allowedAxes: ['faculty'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/faculty/curriculum',                    allowedAxes: ['faculty'] },
  { text: 'My Resources',       icon: <FileUp size={20} />,             path: '/dashboard/faculty/resources',                     allowedAxes: ['faculty'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/faculty/reports',                       allowedAxes: ['faculty'] },
  { text: 'Apply Leave',        icon: <CalendarClock size={20} />,      path: '/dashboard/faculty/leave',                         allowedAxes: ['faculty'] },
  { text: 'Support',             icon: <HelpCircle size={20} />,          path: '/dashboard/faculty/support',                       allowedAxes: ['faculty'] },

  // --- Student Self-Service ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/student',                               allowedAxes: ['student'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/student/curriculum',                    allowedAxes: ['student'] },
  { text: 'Resources',          icon: <FileUp size={20} />,             path: '/dashboard/student/resources',                     allowedAxes: ['student'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/student/timetable',                     allowedAxes: ['student'] },
  { text: 'Attendance',         icon: <BarChart3 size={20} />,           path: '/dashboard/student/attendance',                    allowedAxes: ['student'] },
  { text: 'Apply Leave',        icon: <CalendarClock size={20} />,      path: '/dashboard/student/leave',                         allowedAxes: ['student'] },
  { text: 'Notifications',      icon: <Bell size={20} />,               path: '/dashboard/student/notifications',                  allowedAxes: ['student'] },
  { text: 'Progress',           icon: <BarChart3 size={20} />,           path: '/dashboard/student/progress',                      allowedAxes: ['student'] },

  // --- HOD (Head of Department) ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/hod',                                   allowedAxes: ['hod'] },
  { text: 'Department Students',icon: <Users size={20} />,              path: '/dashboard/hod/students',                          allowedAxes: ['hod'], requiredPermissions: ['student:view'] },
  { text: 'Department Faculty', icon: <UserSquare2 size={20} />,        path: '/dashboard/hod/faculty',                           allowedAxes: ['hod'], requiredPermissions: ['faculty:view'] },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/hod/leave',                             allowedAxes: ['hod'], requiredPermissions: ['leave:approve'] },
  { text: 'Allocation',         icon: <ClipboardList size={20} />,      path: '/dashboard/hod/allocation',                        allowedAxes: ['hod'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/hod/sessions',                          allowedAxes: ['hod'], requiredPermissions: ['session:view'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/hod/reports',                           allowedAxes: ['hod'], requiredPermissions: ['report:view'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,           path: '/dashboard/hod/curriculum',                        allowedAxes: ['hod'], requiredPermissions: ['curriculum:view'] },
  { text: 'Timetable',          icon: <Calendar size={20} />,           path: '/dashboard/hod/timetable',                         allowedAxes: ['hod'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/hod/notifications',                     allowedAxes: ['hod'], requiredPermissions: ['notification:send'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/hod/smartboards',                       allowedAxes: ['hod'], requiredPermissions: ['smartboard:view'] },

  // --- Principal / Oversight ---
  { text: 'Dashboard',          icon: <LayoutDashboard size={20} />,    path: '/dashboard/oversight',                             allowedAxes: ['oversight'] },
  { text: 'All Departments',    icon: <Building2 size={20} />,          path: '/dashboard/oversight/departments',                 allowedAxes: ['oversight'], requiredPermissions: ['department:view'] },
  { text: 'All Faculty',        icon: <UserSquare2 size={20} />,        path: '/dashboard/oversight/faculty',                     allowedAxes: ['oversight'], requiredPermissions: ['faculty:view'] },
  { text: 'Leave Approvals',    icon: <CalendarClock size={20} />,      path: '/dashboard/oversight/leave',                       allowedAxes: ['oversight'], requiredPermissions: ['leave:approve'] },
  { text: 'All Students',       icon: <Users size={20} />,              path: '/dashboard/oversight/students',                    allowedAxes: ['oversight'], requiredPermissions: ['student:view'] },
  { text: 'Sessions',           icon: <History size={20} />,            path: '/dashboard/oversight/sessions',                    allowedAxes: ['oversight'], requiredPermissions: ['session:view'] },
  { text: 'Reports',            icon: <BarChart3 size={20} />,          path: '/dashboard/oversight/reports',                     allowedAxes: ['oversight'], requiredPermissions: ['report:view'] },
  { text: 'Classes',            icon: <Layers size={20} />,            path: '/dashboard/oversight/classes',                     allowedAxes: ['oversight'] },
  { text: 'Curriculum',         icon: <BookOpen size={20} />,          path: '/dashboard/oversight/curriculum',                  allowedAxes: ['oversight'], requiredPermissions: ['curriculum:view'] },
  { text: 'Allocation',         icon: <ClipboardList size={20} />,     path: '/dashboard/oversight/allocation',                  allowedAxes: ['oversight'] },
  { text: 'SmartBoards',        icon: <Monitor size={20} />,            path: '/dashboard/oversight/smartboards',                 allowedAxes: ['oversight'], requiredPermissions: ['smartboard:view'] },
  { text: 'Security Events',    icon: <Fingerprint size={20} />,        path: '/dashboard/oversight/security',                    allowedAxes: ['oversight'], requiredPermissions: ['security:view'] },
  { text: 'Push Notifications', icon: <Bell size={20} />,               path: '/dashboard/oversight/notifications',               allowedAxes: ['oversight'], requiredPermissions: ['notification:send'] },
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false)
  const [isNotificationFullScreen, setIsNotificationFullScreen] = useState(false)
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const { mode, toggleTheme } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, role, claims, avatarUrl } = useAuthStore()
  const isConnected = useApiHeartbeat()

  const currentAxis = ((claims?.clearance_axis as string) || mapRoleToAxis(role)) as string
  const permissions = useAuthStore((s) => s.permissions)
  const capabilities = useAuthStore((s) => s.capabilities)
  // Faculty and Admin (academic) keep their sidebars persistently expanded
  // (15rem, the SessionNavBar open width) — other axes keep the collapsible
  // icon rail (3.05rem).
  const isFacultyAxis = currentAxis === 'faculty'
  const isPersistentAxis = isFacultyAxis || currentAxis === 'academic'
  const baseSidebarWidth = isPersistentAxis ? '15rem' : '3.05rem'
  const sidebarWidth = sidebarCollapsed ? '0px' : baseSidebarWidth
  // If the server doesn't have a /permissions endpoint, admins see everything
  const isAdminRole = role === 'admin' || role === 'super_admin'
  const hasPermissions = permissions.length > 0
  const accessibleRoutes = masterSidebarConfig.filter((r) => {
    if (!r.allowedAxes.includes(currentAxis)) return false
    if (r.requiredCapabilities && r.requiredCapabilities.length > 0) {
      if (!r.requiredCapabilities.every((capability) => capabilities.includes(capability))) return false
    }
    if (r.requiredCapabilitiesAny && r.requiredCapabilitiesAny.length > 0) {
      if (!r.requiredCapabilitiesAny.some((capability) => capabilities.includes(capability))) return false
    }
    if (r.requiredPermissions && r.requiredPermissions.length > 0) {
      if (hasPermissions) return r.requiredPermissions.every((p) => permissions.includes(p))
      if (isAdminRole) return true
      return false
    }
    return true
  })

  const [drawerNotifications, setDrawerNotifications] = useState<any[]>([])

  const loadDrawerNotifs = () => {
    try {
      if (currentAxis === 'faculty') {
        const raw = localStorage.getItem('ia_faculty_notifications')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrawerNotifications(parsed.slice(0, 10))
            return
          }
        }
      } else if (currentAxis === 'student') {
        const raw = localStorage.getItem('ia_student_notifications')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrawerNotifications(parsed.slice(0, 10))
            return
          }
        }
      } else {
        const raw = localStorage.getItem('ia_notifications_store')
        if (raw) {
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDrawerNotifications(parsed.slice(0, 10))
            return
          }
        }
      }
    } catch (e) {
      console.error('Failed to load drawer notifications', e)
    }

    setDrawerNotifications([
      { id: '1', title: 'Mid-Term Exam Schedule Released', message: 'The mid-term exam schedule has been published for all departments.', time: '2m ago', priority: 'P2' },
      { id: '2', title: 'SmartBoard Firmware Update v2.4.1', message: 'System maintenance scheduled on Saturday 2:00 AM – 4:00 AM.', time: '1d ago', priority: 'P3' },
      { id: '3', title: 'Severe Weather Warning', message: 'All evening laboratories are suspended due to heavy rain advisory.', time: '3d ago', priority: 'P1' }
    ])
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDrawerNotifs()
    window.addEventListener('ia_notifications_updated', loadDrawerNotifs)
    window.addEventListener('ia_faculty_notifications_updated', loadDrawerNotifs)
    window.addEventListener('ia_student_notifications_updated', loadDrawerNotifs)
    window.addEventListener('storage', loadDrawerNotifs)
    return () => {
      window.removeEventListener('ia_notifications_updated', loadDrawerNotifs)
      window.removeEventListener('ia_faculty_notifications_updated', loadDrawerNotifs)
      window.removeEventListener('ia_student_notifications_updated', loadDrawerNotifs)
      window.removeEventListener('storage', loadDrawerNotifs)
    }
  }, [currentAxis])

  const handleDrawerToggle = () => setMobileOpen(!mobileOpen)
  const handleProfileClick = (e: React.MouseEvent<HTMLElement>) => setAnchorEl(e.currentTarget)
  const handleProfileClose = () => setAnchorEl(null)

  const handleLogout = async () => {
    handleProfileClose()
    useAuthStore.getState().logout()
    try { await auth.signOut() } catch { /* ignore */ }
    navigate('/login')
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
              px: 2.5,
              py: 1.5,
              mx: 1.5,
              my: 1,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              cursor: 'pointer',
              borderRadius: 3,
              bgcolor: alpha(theme.palette.divider, 0.04),
              border: `1px solid ${theme.palette.divider}`,
              transition: 'background-color 0.2s',
              '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.08) },
            }}
          >
            <Avatar src={avatarUrl || undefined} sx={{ bgcolor: '#14B8A6', color: '#fff', width: 38, height: 38, fontWeight: 700, flexShrink: 0 }}>
              {!avatarUrl && (user.displayName ? user.displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 3) : user.email?.[0].toUpperCase() || 'U')}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                {user.displayName || user.email?.split('@')[0] || 'User'}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.72rem' }}>
                {user.email}
              </Typography>
            </Box>
            <ChevronDown size={16} color={theme.palette.text.secondary} />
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
            {currentAxis !== 'faculty' && (
              <MenuItem
                component={Link}
                to={currentAxis === 'infra' ? '/dashboard/infrastructure/profile' : currentAxis === 'academic' ? '/dashboard/academic/profile' : `/dashboard/${currentAxis}/profile`}
                onClick={handleProfileClose}
                sx={{ py: 1.5, px: 2, gap: 1.5 }}
              >
                <UserCircle size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>My Profile</Typography>
              </MenuItem>
            )}
            {['infra', 'academic', 'hod', 'oversight', 'higher_auth'].includes(currentAxis) && (
              <MenuItem
                component={Link}
                to={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
                onClick={handleProfileClose}
                sx={{ py: 1.5, px: 2, gap: 1.5, display: { xs: 'none', sm: 'flex' } }}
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

      <List component="div" sx={{ px: 1.5, flexGrow: 1, overflowY: 'auto' }}>
        {accessibleRoutes.map((item, index) => {
          const isRootDashboard = [
            '/dashboard/academic',
            '/dashboard/infrastructure',
            '/dashboard/faculty',
            '/dashboard/student',
            '/dashboard/hod',
            '/dashboard/oversight'
          ].includes(item.path)

          const isActive = isRootDashboard
            ? location.pathname === item.path || location.pathname === `${item.path}/`
            : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)

          const isEmergency = item.text === 'Emergency Alert'
          const brandTeal = '#0d9488'
          const defaultColor = isEmergency ? theme.palette.error.main : (theme.palette.mode === 'dark' ? '#cbd5e1' : '#334155')
          const activeBg = isEmergency
            ? alpha(theme.palette.error.main, 0.12)
            : (theme.palette.mode === 'dark' ? alpha(brandTeal, 0.15) : alpha(brandTeal, 0.08))
          const activeColor = isEmergency ? theme.palette.error.main : brandTeal
          const hoverBg = isEmergency
            ? alpha(theme.palette.error.main, 0.18)
            : (isActive ? activeBg : (theme.palette.mode === 'dark' ? alpha('#fff', 0.04) : alpha('#000', 0.04)))

          return (
            <Reveal key={`${item.text}-${item.path}`} as="div" delay={0.05 + index * 0.09} y={9}>
              <ListItem disablePadding sx={{ mb: 0.4 }}>
              <ListItemButton
                component={Link}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                sx={{
                  borderRadius: 2,
                  justifyContent: 'flex-start',
                  px: 1.8,
                  py: 0.9,
                  transition: 'all 0.18s ease',
                  bgcolor: isActive ? activeBg : 'transparent',
                  color: isActive ? activeColor : defaultColor,
                  '&:hover': {
                    bgcolor: hoverBg,
                    color: isActive ? activeColor : (theme.palette.mode === 'dark' ? '#ffffff' : '#0f172a'),
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    color: isActive ? activeColor : (theme.palette.mode === 'dark' ? '#94a3b8' : '#64748b'),
                    minWidth: 34,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    '& svg': {
                      width: 18,
                      height: 18,
                      strokeWidth: isActive ? 2.2 : 1.8
                    }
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
                    letterSpacing: '-0.01em'
                  }}
                />
              </ListItemButton>
            </ListItem>
            </Reveal>
          )
        })}
      </List>

      <Box sx={{ p: 1.5 }}>
        <Divider sx={{ mb: 1, borderColor: border }} />
        {['infra', 'academic', 'hod', 'oversight', 'higher_auth'].includes(currentAxis) && (
          <ListItem disablePadding sx={{ mb: 0.4 }}>
            <ListItemButton
              component={Link}
              to={currentAxis === 'academic'
                ? '/dashboard/academic/profile'
                : `/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
              onClick={() => setMobileOpen(false)}
              sx={{
                borderRadius: 2,
                justifyContent: 'flex-start',
                px: 1.8,
                py: 0.9,
                bgcolor: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings')
                  ? (theme.palette.mode === 'dark' ? alpha('#0d9488', 0.15) : alpha('#0d9488', 0.08))
                  : 'transparent',
                color: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings')
                  ? '#0d9488'
                  : (theme.palette.mode === 'dark' ? '#cbd5e1' : '#334155'),
                '&:hover': {
                  bgcolor: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings')
                    ? (theme.palette.mode === 'dark' ? alpha('#0d9488', 0.2) : alpha('#0d9488', 0.12))
                    : (theme.palette.mode === 'dark' ? alpha('#fff', 0.04) : alpha('#000', 0.04)),
                }
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 34,
                  color: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings') ? '#0d9488' : (theme.palette.mode === 'dark' ? '#94a3b8' : '#64748b'),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-start',
                  '& svg': { width: 18, height: 18, strokeWidth: 1.8 }
                }}
              >
                {currentAxis === 'academic' ? <UserCircle size={18} /> : <Settings size={18} />}
              </ListItemIcon>
              <ListItemText
                primary={currentAxis === 'academic' ? 'Profile' : 'Settings'}
                primaryTypographyProps={{
                  variant: 'body2',
                  fontWeight: location.pathname.includes(currentAxis === 'academic' ? '/profile' : '/settings') ? 600 : 500,
                  fontSize: '0.86rem',
                  letterSpacing: '-0.01em'
                }}
              />
            </ListItemButton>
          </ListItem>
        )}
        <ListItem disablePadding>
          <ListItemButton
            onClick={handleLogout}
            sx={{
              borderRadius: 2,
              color: theme.palette.error.main,
              justifyContent: 'flex-start',
              px: 1.8,
              py: 0.9,
              '&:hover': {
                bgcolor: alpha(theme.palette.error.main, 0.08)
              }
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
          width: { xs: '100%', sm: `calc(100% - ${sidebarWidth})` },
          ml: { xs: 0, sm: sidebarWidth },
          bgcolor: alpha(theme.palette.background.paper, 0.8),
          backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${theme.palette.divider}`,
          zIndex: (t) => t.zIndex.drawer + 1,
          transition: 'width 0.3s ease, margin-left 0.3s ease',
        }}
      >
        <Reveal as="div" delay={0.05} duration={0.45} y={-8} blur={2}>
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 } }}>
          <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { sm: 'none' }, color: 'text.primary' }}>
            <MenuIcon size={22} />
          </IconButton>
          <IconButton
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            color="inherit"
            edge="start"
            onClick={() => setSidebarCollapsed((v) => !v)}
            sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' }, color: 'text.primary' }}
          >
            <MenuIcon size={22} />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.1rem' }, maxW: { xs: 160, sm: 'none' } }}>
            {accessibleRoutes.find((item) => item.path === location.pathname)?.text || 'Institutional Portal'}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, mr: 0.5 }}>
            <NotificationBell onClick={() => setNotificationDrawerOpen(true)} />
            <Tooltip title={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}>
              <IconButton aria-label={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}
                onClick={toggleTheme} color="inherit" sx={{ color: 'text.secondary', p: { xs: 0.75, sm: 1 } }}>
                {mode === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </IconButton>
            </Tooltip>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: { xs: 0.5, sm: 1 } }}>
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
        </Reveal>
      </AppBar>

      {/* ── Sidebar — NEVER re-renders on route change ── */}
      <Box component="nav" sx={{ width: { sm: sidebarWidth }, flexShrink: { sm: 0 }, transition: 'width 0.3s ease', overflow: 'hidden' }}>
        <Drawer
          variant="temporary" open={mobileOpen} onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{ display: { xs: 'block', sm: 'none' }, '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth, border: 'none' } }}
        >
          {drawer}
        </Drawer>
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <SessionNavBar 
            routes={accessibleRoutes} 
            userEmail={user?.email || ''} 
            userName={user?.displayName || user?.email?.split('@')[0] || 'User'} 
            onLogout={handleLogout} 
            settingsPath={`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/settings`}
            profilePath={currentAxis === 'infra' ? '/dashboard/infrastructure/profile' : currentAxis === 'academic' ? '/dashboard/academic/profile' : `/dashboard/${currentAxis}/profile`}
            avatarUrl={avatarUrl}
            persistent={isPersistentAxis}
            hidden={sidebarCollapsed}
          />
        </Box>
      </Box>

      {/* ── Main content — ONLY this area changes on navigation ── */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 1.5, sm: 2.5, md: 3 },
          width: { xs: '100%', sm: `calc(100% - ${sidebarWidth})` },
          position: 'relative',
          height: '100vh',
          overflowY: 'auto',
          overflowX: 'hidden',
          transition: 'width 0.3s ease',
        }}
      >
        <Toolbar />
        <Suspense fallback={<ContentLoader />}>
          <Box sx={{ maxWidth: { xs: '100%', xl: 1800 }, mx: 'auto', width: '100%', position: 'relative', zIndex: 1, pb: 4 }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
              >
                {children ?? <Outlet />}
              </motion.div>
            </AnimatePresence>
          </Box>
        </Suspense>
      </Box>

      {/* Notification Drawer Panel */}
      <Drawer
        anchor="right"
        open={notificationDrawerOpen}
        onClose={() => setNotificationDrawerOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: isNotificationFullScreen ? '100%' : 400 }, p: 0, bgcolor: 'background.default', transition: 'width 0.3s ease-in-out' } }}
        sx={{ zIndex: 1400 }}
      >
        <Box sx={{ p: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
          <Typography variant="h6" fontWeight="bold">Notifications</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title={isNotificationFullScreen ? "Exit Full Screen" : "Full Screen"}>
              <IconButton onClick={() => setIsNotificationFullScreen(!isNotificationFullScreen)} size="small" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
                {isNotificationFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Close">
              <IconButton onClick={() => setNotificationDrawerOpen(false)} size="small">
                <LogOut size={20} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        <List sx={{ p: 0 }}>
          {drawerNotifications.map((notif, idx) => {
            const priorityColor = notif.priority === 'P1' || notif.priority === 'high'
              ? '#ef4444'
              : notif.priority === 'P2' || notif.priority === 'medium'
              ? '#f59e0b'
              : '#0d9488'

            return (
              <ListItem
                key={notif.id || idx}
                divider
                sx={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  p: 2.5,
                  bgcolor: idx === 0 ? alpha('#0d9488', 0.04) : 'transparent',
                  transition: 'background-color 0.15s ease',
                  '&:hover': { bgcolor: alpha('#0d9488', 0.08) },
                  cursor: 'pointer'
                }}
                onClick={() => {
                  if (currentAxis === 'faculty') {
                    setNotificationDrawerOpen(false)
                    navigate('/dashboard/faculty/notifications')
                  }
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75, width: '100%' }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: priorityColor, flexShrink: 0 }} />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, flexGrow: 1, fontSize: '0.86rem' }} noWrap>
                    {notif.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', flexShrink: 0 }}>
                    {notif.time || 'Recent'}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ ml: 2, fontSize: '0.8rem', lineHeight: 1.4 }}>
                  {notif.message || notif.body}
                </Typography>
              </ListItem>
            )
          })}
          {drawerNotifications.length === 0 && (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                No notifications right now.
              </Typography>
            </Box>
          )}
        </List>
        <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', position: 'sticky', bottom: 0 }}>
          <Button
            fullWidth
            variant="outlined"
            onClick={() => {
              setNotificationDrawerOpen(false);
              navigate(`/dashboard/${currentAxis === 'infra' ? 'infrastructure' : currentAxis === 'academic' ? 'academic' : currentAxis}/notifications`);
            }}
          >
            Manage Notifications
          </Button>
        </Box>
      </Drawer>

    </Box>
  )
}
