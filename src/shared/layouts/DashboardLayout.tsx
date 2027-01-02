import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@features/auth/store/authStore'
import { ErrorBoundary } from '@shared/components/ErrorBoundary'
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Button,
  Stack,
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
  Select,
  CircularProgress,
} from '@mui/material'
import { useApiHeartbeat } from '@shared/hooks/useApiHeartbeat'
import { isRouteAllowedByNavigation, findRouteModule, resolveNavPath } from '@shared/lib/navAccess'
import { isExamRole } from '@shared/lib/displayRole'
import { useEffectiveAxis, useMeContext, useMyOrgUnits, type NavItem } from '@hooks/useMeContext'
import { clearActiveScope, getActiveScope, setActiveScope } from '@config/scope'
import { clearActiveCampus, getActiveCampus, setActiveCampus } from '@config/campus'
import { getActiveInstitution, setActiveInstitution } from '@config/institution'
import { useCampuses } from '@features/structure/api/useStructure'
import { useActiveSupportSessions } from '@features/platform/api/usePlatform'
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
  CalendarDays,
  Clock,
  Fingerprint,
  Sun,
  Moon,
  ChevronDown,
  UserCircle,
  Bell,
  Monitor,
  FileUp,
  FileText,
  Database,
  Upload,
  Building2,
  Layers,
  ClipboardList,
  CalendarClock,
  Maximize2,
  Minimize2,
  UserX,
  HelpCircle,
  CreditCard,
  Radio,
  Settings2,
  GitBranch,
  ShieldCheck,
  FilePlus2,
  Table2,
  Wallet,
  ClipboardCheck,
  FileBadge,
  GraduationCap,
  Award,
  ShieldAlert,
  MessageSquare,
  KeyRound,
  Bus,
  FileSpreadsheet,
  Sparkles,
  Camera,
  ArrowLeftRight, BedDouble, Coffee, Fuel, IndianRupee, Package, ScanLine,
  ShoppingCart, TrendingUp, UserPlus, UtensilsCrossed,
} from 'lucide-react'
import { useNavigate, useLocation, Outlet, Link } from 'react-router-dom'
// animations removed
import logoSquare from '@assets/logo_square.png'
import { SessionNavBar } from '@/components/ui/sidebar'
import RecentsPanel from './RecentsPanel'
import SidebarSection, { type SidebarRoute } from './SidebarSection'
import {
  readRecents, filterRecents, pushRecent, clearRecents,
  readOpenSections, persistOpenSections,
} from '../lib/navRecents'


/** Maps backend `icon` keys from /me/context to the Lucide components in this bundle. */
const iconRegistry: Record<string, React.ElementType> = {
  'camera': Camera, 'award': Award, 'bar-chart3': BarChart3, 'bell': Bell, 'book-open': BookOpen,
  'building2': Building2, 'bus': Bus, 'calendar': Calendar, 'calendar-clock': CalendarClock,
  'calendar-days': CalendarDays, 'clipboard-check': ClipboardCheck, 'clipboard-list': ClipboardList,
  'clock': Clock, 'credit-card': CreditCard, 'database': Database, 'file-badge': FileBadge,
  'file-plus2': FilePlus2, 'file-spreadsheet': FileSpreadsheet, 'file-text': FileText,
  'file-up': FileUp, 'fingerprint': Fingerprint, 'git-branch': GitBranch,
  'graduation-cap': GraduationCap, 'help-circle': HelpCircle, 'history': History,
  'key-round': KeyRound, 'layers': Layers, 'layout-dashboard': LayoutDashboard,
  'message-square': MessageSquare, 'monitor': Monitor, 'radio': Radio, 'settings2': Settings2,
  'shield-alert': ShieldAlert, 'shield-check': ShieldCheck, 'sparkles': Sparkles,
  'table2': Table2, 'upload': Upload, 'user-square2': UserSquare2, 'user-x': UserX,
  'users': Users, 'wallet': Wallet,
  'arrow-left-right': ArrowLeftRight, 'bed-double': BedDouble, 'coffee': Coffee,
  'fuel': Fuel, 'indian-rupee': IndianRupee, 'package': Package, 'scan-line': ScanLine,
  'settings': Settings, 'shopping-cart': ShoppingCart, 'trending-up': TrendingUp,
  'user-plus': UserPlus, 'utensils-crossed': UtensilsCrossed,
}
const UnknownNavIcon = HelpCircle

interface SidebarItem {
  text: string
  icon: React.ReactNode
  path: string
  group?: string
}

const drawerWidth = 260

/**
 * The sidebar collapse state is persisted so it survives the layout remounting
 * (for example when entering the full-height template designer) and page
 * reloads. Without this the sidebar reverted to its default expanded layout.
 */
const SIDEBAR_COLLAPSED_KEY = 'ia.sidebar.collapsed'

function readSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function persistSidebarCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0')
  } catch {
    // Storage can be unavailable (private mode); the in-memory state still works.
  }
}


interface LayoutProps {
  children?: React.ReactNode
}


/**
 * Small in-content spinner — sidebar and appbar are completely unaffected.
 * Delayed 250ms: cached lazy chunks resolve near-instantly, and swapping
 * straight to a spinner made every navigation feel like a full refresh.
 * Only the content area ever shows this; the shell stays put.
 */
const ContentLoader = () => {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setShow(true), 250)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '60vh',
        width: '100%',
      }}
    >
      {show && <CircularProgress color="primary" size={36} thickness={4} />}
    </Box>
  )
}

/**
 * Branch/campus switcher — takes the header slot the screen-search box used
 * to occupy. The selection is persisted and sent as X-Campus-ID; switching
 * invalidates every query so campus-aware screens refetch for that branch.
 * Hidden when the tenant has no campuses (institution-wide behaviour).
 */
function CampusSwitcher({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient()
  const token = useAuthStore((s) => s.token)
  const { data } = useCampuses(enabled && !!token)
  const campuses = useMemo(() => data ?? [], [data])
  const [active, setActiveState] = useState<string>(getActiveCampus() ?? '')

  useEffect(() => {
    const sync = () => setActiveState(getActiveCampus() ?? '')
    window.addEventListener('ia_campus_changed', sync)
    return () => window.removeEventListener('ia_campus_changed', sync)
  }, [])

  // Cancel in-flight responses from the previous branch, then reset every
  // data query (cached values dropped → loading → fresh fetch for the new
  // X-Campus-ID). The campus list and /me keep their cache so the shell and
  // dropdown do not flicker.
  const refreshForBranch = useCallback(async () => {
    await queryClient.cancelQueries()
    await queryClient.resetQueries({
      predicate: (query) => {
        const key = query.queryKey
        if (key[0] === 'me') return false
        if (key[0] === 'admin' && key[1] === 'structure' && key[2] === 'campuses') return false
        return true
      },
    })
  }, [queryClient])

  // A campus remembered from another institution would be rejected by the
  // backend; drop it instead of sending a stale X-Campus-ID, then refetch.
  useEffect(() => {
    if (enabled && campuses.length > 0 && active && !campuses.some((c) => c.id === active)) {
      clearActiveCampus()
      void refreshForBranch()
    }
  }, [enabled, campuses, active, refreshForBranch])

  // A branch-scoped login with exactly one assigned campus is always in that
  // branch — reflect the backend's auto-selection in the dropdown.
  useEffect(() => {
    if (enabled && campuses.length === 1 && !active) {
      setActiveCampus(campuses[0].id)
    }
  }, [enabled, campuses, active])

  if (!enabled || campuses.length === 0) return null

  const handleChange = (nextId: string) => {
    setActiveCampus(nextId || null)
    setActiveState(nextId)
    void refreshForBranch()
  }

  return (
    <Select
      size="small"
      value={active}
      displayEmpty
      inputProps={{ 'aria-label': 'Active branch' }}
      onChange={(e) => handleChange(String(e.target.value || ''))}
      renderValue={(selected) => campuses.find((c) => c.id === selected)?.name ?? 'All branches'}
      sx={{ height: 32, minWidth: 170, fontSize: 12, mr: 0.5 }}
    >
      {campuses.length > 1 && <MenuItem value="">All branches</MenuItem>}
      {campuses.map((c) => (
        <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
      ))}
    </Select>
  )
}

export const DashboardLayout: React.FC<LayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readSidebarCollapsed)
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
  const [notificationDrawerOpen, setNotificationDrawerOpen] = useState(false)
  const [isNotificationFullScreen, setIsNotificationFullScreen] = useState(false)
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const { mode, toggleTheme } = useThemeMode()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, role, avatarUrl } = useAuthStore()
  const isConnected = useApiHeartbeat()

  // Super Admin uses the same layout shell as the institution admin. Platform
  // routes get their own axis so the sidebar shows platform navigation instead
  // of the infra tenant items.
  const isPlatformAxis = location.pathname.startsWith('/platform/id-cards')
  const effectiveAxis = useEffectiveAxis()
  const currentAxis = isPlatformAxis ? 'platform' : effectiveAxis
  const storedPermissions = useAuthStore((s) => s.permissions)
  // Faculty, Admin (academic) and Platform keep their sidebars persistently
  // expanded (15rem) — other axes keep the collapsible icon rail (3.05rem).
  const isFacultyAxis = currentAxis === 'faculty'
  const isPersistentAxis = isFacultyAxis || currentAxis === 'academic' || currentAxis === 'platform'
  const baseSidebarWidth = isPersistentAxis ? '15rem' : '3.05rem'
  const sidebarWidth = sidebarCollapsed ? '0px' : baseSidebarWidth
  // Toggle the sidebar and remember the choice, so a later remount restores the
  // same expanded/collapsed layout instead of falling back to the default.
  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((previous) => {
      const next = !previous
      persistSidebarCollapsed(next)
      return next
    })
  }
  const { data: meContext, isLoading: meLoading, isPending: mePending, isError: meError, refetch: refetchMe } = useMeContext()
  // Resolved permissions are the single authorization source. The store holds
  // the same resolved set (from /auth/permissions) and only bridges first paint.
  const permissions = meContext?.permissions ?? storedPermissions
  // An Examination Branch identity keeps its own Profile route. The academic
  // profile URL sits under the academic dashboard entry and inherits its
  // `report:view` requirement, which an Exam user does not hold.
  const profilePath = isExamRole(permissions)
    ? '/dashboard/examinations/profile'
    : currentAxis === 'infra'
      ? '/dashboard/infrastructure/profile'
      : currentAxis === 'academic'
        ? '/dashboard/academic/profile'
        : `/dashboard/${currentAxis}/profile`
  // Only the platform operator bypasses tenant permission checks. A tenant
  // role must never be privileged merely because its legacy users.role is
  // "admin" (e.g. an institution-defined exam_cell role).
  const isPlatformOperator = role === 'super_admin'
  const orgUnits = useMyOrgUnits()
  const supportSessions = useActiveSupportSessions(role === 'super_admin')
  const queryClient = useQueryClient()
  const [activeScope, setActiveScopeState] = useState<string>(getActiveScope() ?? '')
  const [activeInstitution, setActiveInstitutionState] = useState<string>(getActiveInstitution() ?? '')
  const [activeCampus, setActiveCampusState] = useState<string>(getActiveCampus() ?? '')
  useEffect(() => {
    const sync = () => setActiveScopeState(getActiveScope() ?? '')
    window.addEventListener('ia_scope_changed', sync)
    return () => window.removeEventListener('ia_scope_changed', sync)
  }, [])
  useEffect(() => {
    const sync = () => setActiveInstitutionState(getActiveInstitution() ?? '')
    window.addEventListener('ia_institution_changed', sync)
    return () => window.removeEventListener('ia_institution_changed', sync)
  }, [])
  useEffect(() => {
    const sync = () => setActiveCampusState(getActiveCampus() ?? '')
    window.addEventListener('ia_campus_changed', sync)
    return () => window.removeEventListener('ia_campus_changed', sync)
  }, [])
  const accessibleInstitutions = meContext?.accessible_institutions ?? []
  const handleInstitutionSwitch = (nextId: string) => {
    setActiveInstitution(nextId || null)
    setActiveInstitutionState(nextId)
    // A scope node or campus from the previous unit would 403 under the new tenant.
    clearActiveScope()
    clearActiveCampus()
    queryClient.clear()
    void refetchMe()
  }
  // New page, fresh top: without this the content area kept the previous
  // page's scroll position, which reads as a jarring full-screen jump.
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [location.pathname])
  // A pure Examination Branch identity has no generic academic dashboard. If
  // it reaches the academic index (stale session, bookmark, manual URL), send
  // it to its own workspace instead of rendering the institution dashboard.
  // The login and root redirects already do this; this closes the last gap.
  useEffect(() => {
    if (isExamRole(permissions) && location.pathname === '/dashboard/academic') {
      navigate('/dashboard/examinations', { replace: true })
    }
  }, [permissions, location.pathname, navigate])
  // Memoized: a fresh array identity every render made the sidebar re-render
  // (and flicker) on unrelated layout state changes such as heartbeats.
  const accessibleRoutes = useMemo(() => {
    // The server is the only source of truth: /me/context already filtered by
    // module, capability, resolved axis and permissions.
    const nav: NavItem[] = meContext?.navigation ?? []
    let routes: SidebarItem[] = nav.map((n) => {
      const Icon = iconRegistry[n.icon] ?? UnknownNavIcon
      return {
        text: n.label,
        icon: <Icon size={20} />,
        path: n.route,
        group: n.group || undefined,
      }
    })
    if (meContext?.organization?.org_role) {
      routes = [{ text: 'Group Overview', icon: <BarChart3 size={20} />, path: '/org/overview' }, ...routes]
    }
    // The platform operator switches between tenant (infra) and platform axes
    // by URL; keep that client-side projection so the correct shell is shown.
    routes = routes.filter((r) => {
      const item = nav.find((n) => n.route === r.path)
      const axes: string[] = item?.axes ?? []
      return axes.length === 0 || axes.includes(currentAxis)
    })
    routes = routes.filter((r) => r.path !== '/dashboard/academic/access' && r.path !== '/dashboard/academic/role-assignments')
    // Server nav (/api/v1/me/context) is the single source of truth for the
    // Access entry; do not inject a duplicate top-level item here.
    const canAccessConsole = (meContext?.permissions ?? []).some((p: string) => ['role:manage','access:assign','user:manage','user:view'].includes(p))
    void canAccessConsole
    if (isExamRole(permissions)) {
      return routes.filter((r) => r.path.startsWith('/dashboard/examinations'))
    }
    return routes
  }, [currentAxis, meContext, permissions])

  // Canonical feature paths (e.g. SmartBoards) resolve back to the caller's
  // axis-scoped nav entry so sidebar highlight, recents and the gate agree.
  const navPath = useMemo(
    () => resolveNavPath(location.pathname, meContext?.navigation),
    [location.pathname, meContext?.navigation],
  )

  // Only the most specific matching nav item is highlighted. Without this,
  // a parent like ID Cards stays highlighted alongside its child pages.
  const rootDashboardPaths = [
    '/dashboard/academic', '/dashboard/infrastructure', '/dashboard/faculty',
    '/dashboard/student', '/dashboard/hod', '/dashboard/oversight',
  ]
  const matchingNavPaths = accessibleRoutes
    .filter((item) => {
      if (rootDashboardPaths.includes(item.path)) {
        return navPath === item.path || navPath === `${item.path}/`
      }
      return navPath === item.path || navPath.startsWith(`${item.path}/`)
    })
    .map((item) => item.path)
    .sort((a, b) => b.length - a.length)
  const activeNavPath = matchingNavPaths[0] ?? ''

  // ── Recents + collapsible sidebar sections (UI-only, driven by /me/context) ──
  const navUserId = user?.uid || user?.email || 'anonymous'
  const allowedNavPaths = useMemo(
    () => new Set(accessibleRoutes.map((r) => r.path)),
    [accessibleRoutes],
  )
  const [recents, setRecents] = useState<ReturnType<typeof readRecents>>(() => readRecents(navUserId))
  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => readOpenSections(navUserId))

  // Sync localStorage-backed recents/sections when user or allowed routes change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecents(filterRecents(readRecents(navUserId), allowedNavPaths))
    setOpenSections(readOpenSections(navUserId))
  }, [navUserId, allowedNavPaths])

  const activeRoute = accessibleRoutes.find((r) => r.path === activeNavPath)
  useEffect(() => {
    if (!activeRoute) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecents(pushRecent(navUserId, {
      path: activeRoute.path,
      label: activeRoute.text,
      group: activeRoute.group,
    }, allowedNavPaths))
  }, [navUserId, activeNavPath, activeRoute?.path]) // eslint-disable-line react-hooks/exhaustive-deps

  const groupedRoutes = useMemo(() => {
    const groups = new Map<string, SidebarRoute[]>()
    accessibleRoutes.forEach((r) => {
      const title = r.group || 'General'
      const list = groups.get(title) || []
      list.push({ path: r.path, text: r.text, group: r.group, icon: r.icon })
      groups.set(title, list)
    })
    return Array.from(groups.entries())
  }, [accessibleRoutes])

  useEffect(() => {
    if (!activeRoute?.group) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenSections((prev) => {
      if (prev[activeRoute.group!] === true) return prev
      const next = { ...prev, [activeRoute.group!]: true }
      persistOpenSections(navUserId, next)
      return next
    })
  }, [navUserId, activeRoute?.group]) // eslint-disable-line react-hooks/exhaustive-deps

  const iconForPath = (path: string) => accessibleRoutes.find((r) => r.path === path)?.icon

  // The sidebar hides a link without permissions; the outlet must refuse the
  // same page when someone navigates by URL.
  // The signed-in person's own Profile is not a module feature. Without this
  // exemption the academic profile URL inherits `/dashboard/academic`'s
  // `report:view` requirement, so an Examination Branch user (who legitimately
  // lacks it) is shown "Page not available" for their own account page.
  const isPersonalProfileRoute = location.pathname.endsWith('/profile')

  // UI-034: distinguish the five gates instead of one generic message, and
  // never treat a failed/unresolved context fetch as "allowed".
  const gateReason = (() => {
    if (meLoading || mePending || !meContext) return 'loading'
    if (meError) return 'context-unavailable'
    // Once context has resolved, an empty navigation list fails closed —
    // only core setup/overview/profile routes remain reachable.
    const navigation = meContext.navigation as Array<{ route: string }> | undefined
    const requiredModule = findRouteModule(location.pathname, meContext?.route_modules)
    if (requiredModule && !(meContext.modules ?? []).includes(requiredModule)) return 'module'
    if (!navigation || navigation.length === 0) {
      const corePaths = [
        '/dashboard/academic',
        '/dashboard/academic/access',
        '/dashboard/academic/structure',
        '/dashboard/academic/academics',
        '/dashboard/academic/role-assignments',
        '/profile',
      ]
      return corePaths.some((r) => location.pathname === r || location.pathname.startsWith(`${r}/`))
        ? null
        : 'module'
    }
    if (location.pathname === '/dashboard' && navigation.some((n) => rootDashboardPaths.includes(n.route))) return null
    if (location.pathname === '/dashboard/academic/access') return null
    if (!isRouteAllowedByNavigation(navPath, navigation, rootDashboardPaths)) return 'permission'
    return null
  })()

  const gateMessage: Record<string, { title: string; body: string }> = {
    'context-unavailable': {
      title: 'Access information unavailable',
      body: 'We could not confirm your institution’s settings. Retry rather than assuming access is denied.',
    },
    module: {
      title: 'Module not enabled',
      body: 'Your institution has not purchased this module. Ask your institution admin to enable it.',
    },
    surface: {
      title: 'Surface switched off',
      body: 'Your institution admin has turned this surface off.',
    },
    'feature-flag': {
      title: 'Feature not enabled',
      body: 'This feature is part of an add-on that is not active for your institution.',
    },
    capability: {
      title: 'Capability disabled',
      body: 'Your platform operator has disabled this capability for your persona.',
    },
    permission: {
      title: 'Permission required',
      body: 'Your role does not include the permission needed for this page.',
    },
  }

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

    setDrawerNotifications([])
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
              // no transition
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
            {!['faculty', 'platform'].includes(currentAxis) && (
              <MenuItem
                component={Link}
                to={profilePath}
                onClick={handleProfileClose}
                sx={{ py: 1.5, px: 2, gap: 1.5 }}
              >
                <UserCircle size={18} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>My Profile</Typography>
              </MenuItem>
            )}
            {['infra', 'academic', 'hod', 'oversight'].includes(currentAxis) && (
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

      <Box sx={{ flexGrow: 1, overflowY: 'auto', px: 1.5, pb: 1 }}>
        <RecentsPanel
          entries={recents}
          iconForPath={iconForPath}
          collapsed={sidebarCollapsed}
          activePath={activeNavPath}
          onNavigate={(path) => { navigate(path); setMobileOpen(false) }}
          onClear={() => { clearRecents(navUserId); setRecents([]) }}
        />
        {recents.length > 0 && !sidebarCollapsed && <Divider sx={{ my: 0.75 }} />}
        {groupedRoutes.map(([title, items]) => (
          <SidebarSection
            key={title}
            title={title}
            items={items}
            collapsed={sidebarCollapsed}
            open={openSections[title] !== undefined ? openSections[title] : Boolean(activeRoute?.group === title)}
            onToggle={() => {
              setOpenSections((prev) => {
                const currentlyOpen = prev[title] !== undefined ? prev[title] : Boolean(activeRoute?.group === title)
                const next = { ...prev, [title]: !currentlyOpen }
                persistOpenSections(navUserId, next)
                return next
              })
            }}
            isActive={(path) => activeNavPath === path || (rootDashboardPaths.includes(path)
              ? location.pathname === path || location.pathname === `${path}/`
              : location.pathname === path || location.pathname.startsWith(`${path}/`))}
            onNavigate={(path) => { navigate(path); setMobileOpen(false) }}
          />
        ))}
      </Box>

      <Box sx={{ p: 1.5 }}>
        <Divider sx={{ mb: 1, borderColor: border }} />
        {['infra', 'academic', 'hod', 'oversight'].includes(currentAxis) && (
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
    <Box sx={{ display: 'flex', flexWrap: 'wrap', bgcolor: theme.palette.background.default, minHeight: '100vh', overflow: 'hidden' }}>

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
          // no transition
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 } }}>
          <IconButton aria-label="Open navigation menu" color="inherit" edge="start" onClick={handleDrawerToggle}
            sx={{ mr: 1, display: { sm: 'none' }, color: 'text.primary' }}>
            <MenuIcon size={22} />
          </IconButton>
          <IconButton
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            color="inherit"
            edge="start"
            onClick={toggleSidebarCollapsed}
            sx={{ mr: 1, display: { xs: 'none', sm: 'inline-flex' }, color: 'text.primary' }}
          >
            <MenuIcon size={22} />
          </IconButton>
          <Typography variant="h6" noWrap component="div" sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.1rem' }, maxW: { xs: 160, sm: 'none' } }}>
            {accessibleRoutes.find((item) => item.path === location.pathname)?.text || 'Institutional Portal'}
          </Typography>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, mr: 0.5 }}>
            <CampusSwitcher enabled={!isPlatformAxis && !['faculty', 'student', 'platform'].includes(currentAxis) && (storedPermissions.includes('report:view') || storedPermissions.includes('room:view'))} />
            {accessibleInstitutions.length > 1 && (
              <Tooltip title="Active institution — switch between your organization's units">
                <Select
                  size="small"
                  value={activeInstitution || meContext?.active_institution_id || ''}
                  displayEmpty
                  inputProps={{ 'aria-label': 'Active institution' }}
                  onChange={(e) => handleInstitutionSwitch(String(e.target.value || ''))}
                  sx={{ height: 32, minWidth: 160, fontSize: 12, mr: 0.5 }}
                >
                  {accessibleInstitutions.map((inst) => (
                    <MenuItem key={inst.id} value={inst.id}>
                      {inst.name}{inst.unit_type === 'central' ? ' (Central)' : ''}
                    </MenuItem>
                  ))}
                </Select>
              </Tooltip>
            )}
            {(orgUnits.data?.units?.length ?? 0) > 0 && (
              <Tooltip title="Active organizational scope — the backend re-checks authority for this node">
                <Select
                  size="small"
                  value={activeScope}
                  displayEmpty
                  inputProps={{ 'aria-label': 'Active organizational scope' }}
                  onChange={(e) => {
                    const value = String(e.target.value || '')
                    setActiveScope(value || null)
                    setActiveScopeState(value)
                  }}
                  sx={{ height: 32, minWidth: 140, fontSize: 12, mr: 0.5 }}
                >
                  <MenuItem value="">Institution (all)</MenuItem>
                  {(orgUnits.data?.units ?? []).map((u: any) => (
                    <MenuItem key={u.id} value={u.id}>
                      {u.name}{u.bound ? '  ●' : ''}
                    </MenuItem>
                  ))}
                </Select>
              </Tooltip>
            )}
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
                  // no transition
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

      {(supportSessions.data?.length ?? 0) > 0 && (
        <Box role="status" sx={{
          flex: '0 0 100%', width: '100%', alignSelf: 'flex-start', order: -1,
          bgcolor: 'warning.main', color: 'warning.contrastText', px: 2, py: 0.75,
          fontSize: 12.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1,
          position: 'relative', zIndex: (t) => t.zIndex.drawer + 2,
        }}>
          <span>⚠</span>
          <span>
            BREAK-GLASS SUPPORT SESSION ACTIVE — tenant {supportSessions.data?.[0]?.tenant ?? 'unknown'} ·
            read-only; financial mutations are blocked.
          </span>
        </Box>
      )}

      {/* ── Sidebar — NEVER re-renders on route change ── */}
      <Box component="nav" sx={{ width: { sm: sidebarWidth }, flexShrink: { sm: 0 }, overflow: 'hidden' }}>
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
            profilePath={profilePath}
            avatarUrl={avatarUrl}
            recents={recents}
            navUserId={navUserId}
            onClearRecents={() => { clearRecents(navUserId); setRecents([]) }}
            persistent={isPersistentAxis}
            hidden={sidebarCollapsed}
            hideBottomNav={currentAxis === 'platform'}
          />
        </Box>
      </Box>

      {/* ── Main content — ONLY this area changes on navigation ── */}
      <Box
        component="main"
        ref={mainRef}
        sx={{
          flexGrow: 1,
          p: { xs: 1.5, sm: 2.5, md: 3 },
          width: { xs: '100%', sm: `calc(100% - ${sidebarWidth})` },
          position: 'relative',
          height: '100vh',
          overflowY: 'auto',
          overflowX: 'hidden',
          // no transition
        }}
      >
        <Toolbar />
        <Suspense fallback={<ContentLoader />}>
          <Box key={activeCampus || 'all-campuses'} sx={{ maxWidth: { xs: '100%', xl: 1800 }, mx: 'auto', width: '100%', position: 'relative', zIndex: 1, pb: 4 }}>
            <ErrorBoundary resetKeys={[location.pathname, activeCampus]}>
              {children ?? (isPersonalProfileRoute || isPlatformOperator || gateReason === null ? <Outlet /> : gateReason === 'loading' ? (
                <Box p={4}><ContentLoader /></Box>
              ) : (
                <Box p={4}>
                  <Typography variant="h6" gutterBottom>
                    {gateMessage[gateReason]?.title ?? 'Page not available'}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {gateMessage[gateReason]?.body ?? 'This page is not available for your account.'}
                  </Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                    {gateReason === 'context-unavailable' && (
                      <Button variant="contained" onClick={() => void refetchMe()}>Retry</Button>
                    )}
                    <Button variant="outlined" onClick={() => navigate(profilePath)}>Back to dashboard</Button>
                  </Stack>
                </Box>
              ))}
            </ErrorBoundary>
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
                  // no transition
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
