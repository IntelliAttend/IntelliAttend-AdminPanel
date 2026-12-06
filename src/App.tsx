import { useAuthStore, mapRoleToAxis, mapPersonaToAxis } from '@features/auth/store/authStore'
import { API_BASE_URL } from '@config/apiClient'
import { useEffectiveAxis } from '@hooks/useMeContext'
import { CssBaseline, Box, CircularProgress, Typography, useTheme } from '@mui/material'
import { ProtectedRoute, ErrorBoundary, Forbidden403, NotFound404, SessionExpiredGuard } from '@shared/components'
import { DashboardLayout } from '@shared/layouts'
import { auth } from '@shared/lib/firebase'
import WebSocketService from '@shared/services/websocketService'
import { ThemeContextProvider } from '@shared/theme/ThemeContext'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './config/queryClient'
import { onIdTokenChanged, getIdTokenResult } from '@firebase/auth'
import { useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'

// ─── Static page imports ────────────────────────────────────────────────────────
import Login from '@features/auth/pages/Login'
import Dashboard from '@features/dashboard/pages/Dashboard'
import Access from '@features/access/pages/Access'
import PlatformConsole from '@features/platform/pages/PlatformConsole'
import SetupWizard from '@features/platform/pages/SetupWizard'
import R2StorageScreen from '@features/platform/pages/R2StorageScreen'
import Admissions from '@features/admissions/pages/Admissions'
import Fees from '@features/fees/pages/Fees'
import Exams from '@features/exams/pages/Exams'
import ExitRequests from '@features/exit/pages/ExitRequests'
import Progression from '@features/progression/pages/Progression'
import Academics from '@features/academics/pages/Academics'
import Discipline from '@features/discipline/pages/Discipline'
import Messaging from '@features/messaging/pages/Messaging'
import Transport from '@features/transport/pages/Transport'
import Integrations from '@features/integrations/pages/Integrations'
import ReportCatalog from '@features/reports/pages/ReportCatalog'
import Students from '@features/students/pages/Students'
import StudentDetail from '@features/students/pages/StudentDetail'
import Faculty from '@features/faculty/pages/Faculty'
import FacultyDetail from '@features/faculty/pages/FacultyDetail'
import Classes from '@features/classes/pages/Classes'
import SectionDetail from '@features/classes/pages/SectionDetail'
import Timetable from '@features/classes/pages/Timetable'
import AcademicCalendar from '@features/calendar/pages/Calendar'
import AuthorityDocuments from '@features/calendar/pages/AuthorityDocuments'
import ExamSeries from '@features/calendar/pages/ExamSeries'
import ExamSessions from '@features/calendar/pages/ExamSessions'
import ScheduledActions from '@features/calendar/pages/ScheduledActions'
import PlanningGrids from '@features/calendar/pages/PlanningGrids'
import SlotDefinitions from '@features/classes/pages/SlotDefinitions'
import Sessions from '@features/sessions/pages/Sessions'
import SessionDetail from '@features/sessions/pages/SessionDetail'
import AdminAttendance from '@features/sessions/pages/AdminAttendance'
import Security from '@features/security/pages/Security'
import Settings from '@features/settings/pages/Settings'
import Profile from '@features/profile/pages/Profile'
import NotificationsList from '@features/notifications/pages/NotificationsList'
import NotificationCreate from '@features/notifications/pages/NotificationCreate'
import NotificationPreferences from '@features/notifications/pages/NotificationPreferences'
import SmartBoards from '@features/smartboards/pages/SmartBoards'
import SmartBoardDetail from '@features/smartboards/pages/SmartBoardDetail'
import SmartBoardNotify from '@features/smartboards/pages/SmartBoardNotify'
import SmartBoardDownload from '@features/smartboards/pages/SmartBoardDownload'
import EmergencyDispatch from '@features/smartboards/pages/EmergencyDispatch'
import MediaPush from '@features/media-push/pages/MediaPush'
import UpdateManagement from '@features/updates/pages/UpdateManagement'
import Resources from '@features/resources/pages/FacultyResources'
import Storage from '@features/resources/pages/Storage'
import InfrastructureDashboard from '@features/infrastructure/pages/InfrastructureDashboard'
import RoomManagement from '@features/infrastructure/pages/RoomManagement'
import BoardAssignment from '@features/infrastructure/pages/BoardAssignment'
import PlatformDashboard from '@features/platform/pages/PlatformDashboard'
import InstitutionsPage from '@features/platform/pages/InstitutionsPage'
import InstitutionDetailPage from '@features/platform/pages/InstitutionDetailPage'
import OnboardingWizard from '@features/platform/pages/OnboardingWizard'
import CatalogPage from '@features/platform/pages/CatalogPage'
import AuditPage from '@features/platform/pages/AuditPage'
import FacultyDashboard from '@features/faculty-self/pages/FacultyDashboard'
import FacultyResourcesSelf from '@features/faculty-self/pages/FacultyResources'
import FacultyTimetable from '@features/faculty-self/pages/FacultyTimetable'
import FacultySessions from '@features/faculty-self/pages/FacultySessions'
import FacultyStudents from '@features/faculty-self/pages/FacultyStudents'
import FacultyAttendance from '@features/faculty-self/pages/FacultyAttendance'
import FacultyAbsentees from '@features/faculty-self/pages/FacultyAbsentees'
import FacultyCourseReport from '@features/faculty-self/pages/FacultyCourseReport'
import FacultyReports from '@features/faculty-self/pages/FacultyReports'
import FacultyLeave from '@features/faculty-self/pages/FacultyLeave'
import FacultyNotifications from '@features/faculty-self/pages/FacultyNotifications'
import FacultyCurriculum from '@features/faculty-self/pages/FacultyCurriculum'
import FacultySupport from '@features/faculty-self/pages/FacultySupport'
import StudentDashboard from '@features/student-self/pages/StudentDashboard'
import StudentResourcesSelf from '@features/student-self/pages/StudentResources'
import StudentTimetable from '@features/student-self/pages/StudentTimetable'
import StudentAttendance from '@features/student-self/pages/StudentAttendance'
import StudentLeave from '@features/student-self/pages/StudentLeave'
import StudentNotifications from '@features/student-self/pages/StudentNotifications'
import StudentProgress from '@features/student-self/pages/StudentProgress'
import Curriculum from '@features/curriculum/pages/Curriculum'
import Allocation from '@features/allocation/pages/Allocation'
import Reports from '@features/reports/pages/Reports'
import LeaveApprovals from '@features/leaves/pages/LeaveApprovals'
import RoleAssignments from '@features/access/pages/RoleAssignments'
import HostelOverview from '@features/hostel/pages/HostelOverview'
import HostelAttendance from '@features/hostel/pages/HostelAttendance'
import HostelGuestBeds from '@features/hostel/pages/HostelGuestBeds'
import HostelJoining from '@features/hostel/pages/HostelJoining'
import HostelPlans from '@features/hostel/pages/HostelPlans'
import HostelMasters from '@features/hostel/pages/HostelMasters'
import HostelAvailability from '@features/hostel/pages/HostelAvailability'
import HostelAllocations from '@features/hostel/pages/HostelAllocations'
import KitchenDashboard from '@features/kitchen/pages/KitchenDashboard'
import KitchenMasters from '@features/kitchen/pages/KitchenMasters'
import KitchenMembers from '@features/kitchen/pages/KitchenMembers'
import KitchenMenus from '@features/kitchen/pages/KitchenMenus'
import KitchenRecipes from '@features/kitchen/pages/KitchenRecipes'
import KitchenPlanning from '@features/kitchen/pages/KitchenPlanning'
import KitchenStock from '@features/kitchen/pages/KitchenStock'
import KitchenPurchases from '@features/kitchen/pages/KitchenPurchases'
import KitchenOperations from '@features/kitchen/pages/KitchenOperations'
import KitchenReports from '@features/kitchen/pages/KitchenReports'
import KitchenSnacks from '@features/kitchen/pages/KitchenSnacks'
import AccountsDashboard from '@features/accounts/pages/AccountsDashboard'
import AccountsChart from '@features/accounts/pages/AccountsChart'
import Vouchers from '@features/accounts/pages/Vouchers'
import ManageVouchers from '@features/accounts/pages/ManageVouchers'
import VoucherEntry from '@features/accounts/pages/VoucherEntry'
import VoucherForm from '@features/accounts/pages/VoucherForm'
import VoucherDetail from '@features/accounts/pages/VoucherDetail'
import Ledger from '@features/accounts/pages/Ledger'
import Vehicles from '@features/accounts/pages/Vehicles'
import VehicleExpensesEntry from '@features/accounts/pages/VehicleExpensesEntry'
import Fuel from '@features/accounts/pages/Fuel'
import FuelEntry from '@features/accounts/pages/FuelEntry'
import ManageFuel from '@features/accounts/pages/ManageFuel'
import Cheques from '@features/accounts/pages/Cheques'
import AccountsReports from '@features/accounts/pages/Reports'
import AccountsSettings from '@features/accounts/pages/Settings'
import AccountsAudit from '@features/accounts/pages/Audit'
import type { SmartBoardRecord } from '@hooks/useApi'

// ─── HOD feature imports ───────────────────────────────────────────────────
import HodDashboard from '@features/hod/pages/HodDashboard'
import DepartmentStudents from '@features/hod/pages/DepartmentStudents'
import DepartmentFaculty from '@features/hod/pages/DepartmentFaculty'
import DepartmentFacultyDetail from '@features/hod/pages/DepartmentFacultyDetail'
import PrincipalSecurity from '@features/principal/pages/PrincipalSecurity'
import PageFlipDemo from './pages/PageFlipDemo'
import DepartmentAllocation from '@features/hod/pages/DepartmentAllocation'
import DepartmentSessions from '@features/hod/pages/DepartmentSessions'
import DepartmentSessionDetail from '@features/hod/pages/DepartmentSessionDetail'
import DepartmentTimetable from '@features/hod/pages/DepartmentTimetable'
import DepartmentReports from '@features/hod/pages/DepartmentReports'

// ─── Principal feature imports ─────────────────────────────────────────────
import PrincipalDashboard from '@features/principal/pages/PrincipalDashboard'
import AllDepartments from '@features/principal/pages/AllDepartments'
import DepartmentDetail from '@features/principal/pages/DepartmentDetail'
import AllFaculty from '@features/principal/pages/AllFaculty'
import AllStudents from '@features/principal/pages/AllStudents'
import CollegeReports from '@features/principal/pages/CollegeReports'

// ─── Full-screen loader — used during initial auth handshake ─────────────────
const GlobalLoader = () => {
  const theme = useTheme()
  return (
    <Box
      sx={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        backgroundColor: theme.palette.background.default,
      }}
    >
      <CircularProgress size={40} sx={{ color: '#0d9488' }} thickness={4} />
      <Typography variant="body2" sx={{ color: '#64748b', fontWeight: 500, letterSpacing: '0.02em' }}>
        Initializing IntelliAttend...
      </Typography>
    </Box>
  )
}

// ─── Auth bootstrapper ────────────────────────────────────────────────────────
const AuthBootloader = ({ children }: { children: React.ReactNode }) => {
  const { setUser, setToken, setRole, setClaims, setPermissions, setContextualAccess, setLoading, setAuthReady, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const locationRef = useRef(location.pathname)

  useEffect(() => {
    locationRef.current = location.pathname
  }, [location.pathname])

  useEffect(() => {
    setLoading(true)

    // DEV BYPASS
    if (import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')) {
      setTimeout(() => {
        setLoading(false)
        setAuthReady(true)
        // Set mock permissions for dev bypass
        const existingPerms = JSON.parse(localStorage.getItem('ia_admin_permissions') || '[]')
        if (existingPerms.length === 0) {
          setPermissions([
            'tenant:view', 'tenant:create', 'tenant:update',
            'config:view', 'config:update',
            'audit:view',
            'department:view', 'department:create', 'department:update',
            'user:view', 'user:create', 'user:update', 'user:delete',
            'student:view', 'student:create', 'student:update',
            'faculty:view', 'faculty:create', 'faculty:update',
            'room:provision', 'room:lock', 'room:view',
            'course:create', 'course:view',
            'curriculum:view', 'curriculum:update',
            'session:create', 'session:view',
            'attendance:override', 'attendance:view',
            'report:view', 'report:department', 'report:institution',
            'notification:send', 'notification:view',
            'gatepass:issue',
            'perimeter:scan', 'perimeter:sync', 'perimeter:lookup', 'perimeter:manual_exit',
            'smartboard:view', 'smartboard:manage', 'smartboard:dispatch',
            'leave:approve', 'leave:view',
            'admission:submit', 'admission:fee', 'admission:approve', 'admission:enrol',
            'fee:view', 'fee:manage', 'fee:collect',
            'refund:submit', 'refund:approve', 'refund:pay',
            'promotion:approve', 'withdrawal:view', 'withdrawal:approve',
            'tc:submit', 'tc:clear', 'tc:approve', 'tc:issue',
            'exam:view', 'exam:manage', 'exam:schedule', 'exam:approve',
            'exam:conduct', 'exam:evaluate', 'exam:publish',
            'academic:view', 'academic:manage',
            'discipline:view', 'discipline:manage',
            'integration:view', 'integration:manage',
            'report:manage', 'report:export',
            'workflow:view', 'workflow:act', 'workflow:admin',
          ])
        }
        if (!localStorage.getItem('ia_admin_user') && locationRef.current !== '/login' && locationRef.current !== '/') {
          logout()
          navigate('/login')
        }
      }, 100)
      return;
    }

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (user) {
        try {
          const tokenResult = await getIdTokenResult(user)
          const claims = tokenResult.claims as Record<string, unknown>
          setToken(tokenResult.token)
          setUser(user)

          // Try to get role from Firebase claims first
          let role = (claims.role as string) || ''

          // If no role in claims, fetch from backend
          if (!role) {
            try {
              const res = await fetch(`${API_BASE_URL}/api/v1/auth/status`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: tokenResult.token }),
              })
              if (res.ok) {
                const data = await res.json()
                role = data.role || ''
              }
            } catch (error) {
              // Backend unreachable: fall back to Firebase claims.
              if (import.meta.env.DEV) console.warn('[auth] role lookup failed', error)
            }
          }

          // Contextual role wins over the legacy users.role: one email has one
          // active persona + scope, assigned by the institution.
          let effectiveRole = role
          let effectiveAxis = (claims.clearance_axis as string) || mapRoleToAxis(role)
          try {
            const accessRes = await fetch(`${API_BASE_URL}/api/v1/access/me`, {
              headers: { Authorization: `Bearer ${tokenResult.token}` },
            })
            if (accessRes.ok) {
              const access = await accessRes.json()
              setContextualAccess({
                persona: access.persona || null,
                hostelId: access.hostel_id || null,
                stockLocationId: access.stock_location_id || null,
                capabilities: access.capabilities || [],
              })
              const personaAxis = mapPersonaToAxis(access.persona)
              if (personaAxis) {
                effectiveRole = access.persona
                effectiveAxis = personaAxis
              }
            }
          } catch (error) {
            // Access lookup is best-effort at login; the pages re-check via API.
            if (import.meta.env.DEV) console.warn('[auth] access lookup failed', error)
          }

          if (effectiveRole) setRole(effectiveRole as never)
          setClaims({ ...claims, role: effectiveRole, clearance_axis: effectiveAxis })

          // Fetch granular permissions from the backend
          try {
            const permRes = await fetch(`${API_BASE_URL}/api/v1/auth/permissions`, {
              method: 'GET',
              headers: { Authorization: `Bearer ${tokenResult.token}` },
            })
            if (permRes.ok) {
              const permData = await permRes.json()
              setPermissions(permData.permissions || [])
            } else if (permRes.status === 404 && (role === 'admin' || role === 'super_admin')) {
              // Server doesn't have permissions endpoint — grant all permissions to admins
              setPermissions([
                'tenant:view', 'tenant:create', 'tenant:update',
                'config:view', 'config:update',
                'audit:view',
                'department:view', 'department:create', 'department:update',
                'user:view', 'user:create', 'user:update', 'user:delete',
                'student:view', 'student:create', 'student:update',
                'faculty:view', 'faculty:create', 'faculty:update',
                'room:provision', 'room:lock', 'room:view',
                'course:create', 'course:view',
                'curriculum:view', 'curriculum:update',
                'session:create', 'session:view',
                'attendance:override', 'attendance:view',
                'report:view', 'report:department', 'report:institution',
                'notification:send', 'notification:view',
                'gatepass:issue',
                'perimeter:scan', 'perimeter:sync', 'perimeter:lookup', 'perimeter:manual_exit',
                'smartboard:view', 'smartboard:manage', 'smartboard:dispatch',
                'leave:approve', 'leave:view',
                'admission:submit', 'admission:fee', 'admission:approve', 'admission:enrol',
                'fee:view', 'fee:manage', 'fee:collect',
                'refund:submit', 'refund:approve', 'refund:pay',
                'promotion:approve', 'withdrawal:view', 'withdrawal:approve',
                'tc:submit', 'tc:clear', 'tc:approve', 'tc:issue',
                'exam:view', 'exam:manage', 'exam:schedule', 'exam:approve',
                'exam:conduct', 'exam:evaluate', 'exam:publish',
                'academic:view', 'academic:manage',
                'discipline:view', 'discipline:manage',
                'integration:view', 'integration:manage',
                'report:manage', 'report:export',
                'workflow:view', 'workflow:act', 'workflow:admin',
              ])
            }
          } catch (error) {
            // Permissions fetch failed — keep existing permissions from localStorage
            if (import.meta.env.DEV) console.warn('[auth] permissions lookup failed', error)
          }

          // Route to the person's own dashboard. '/403' is included so a session
          // that was bounced by a stale axis (e.g. accounts persona sent to the
          // academic axis on first login) recovers on the next auth tick instead
          // of staying stranded on the error page. Use `effectiveAxis` (resolved
          // above, persona-aware) — the render-time axis can be stale here.
          const currentPath = locationRef.current
          if (currentPath === '/login' || currentPath === '/' || currentPath === '/403') {
            if (effectiveAxis === 'academic' || effectiveAxis === 'admin') navigate('/dashboard/academic')
            else if (effectiveAxis === 'infra') navigate(effectiveRole === 'super_admin' ? '/dashboard/infrastructure/platform' : '/dashboard/infrastructure')
            else if (effectiveAxis === 'faculty') navigate('/dashboard/faculty')
            else if (effectiveAxis === 'student') navigate('/dashboard/student')
            else if (effectiveAxis === 'hod') navigate('/dashboard/hod')
            else if (effectiveAxis === 'oversight') navigate('/dashboard/oversight')
            else if (effectiveAxis === 'hostel') navigate('/dashboard/hostel')
            else if (effectiveAxis === 'kitchen') navigate('/dashboard/kitchen')
            else if (effectiveAxis === 'accounts') navigate('/dashboard/accounts')
            else if (effectiveRole || role) navigate('/dashboard/academic')
          }
        } catch (error) {
          console.error('Token resolution failed', error)
        }
      } else {
        if (locationRef.current !== '/login') {
          logout()
          navigate('/login')
        }
      }
      // CRITICAL: setLoading(false) + setAuthReady(true) must both fire whether
      // the user was found or not. ProtectedRoute blocks all route evaluation
      // until authReady === true, preventing the race condition where claims are
      // still undefined but loading has already flipped to false.
      setLoading(false)
      setAuthReady(true)
    })
    return () => unsubscribe()
  }, [navigate, logout, setClaims, setContextualAccess, setPermissions, setLoading, setAuthReady, setRole, setToken, setUser])

  return <>{children}</>
}


// ─── WebSocket Initializer ───────────────────────────────────────────────────
const WebSocketInitializer = ({ children }: { children: React.ReactNode }) => {
  const { token } = useAuthStore()
  const wsServiceRef = useRef<WebSocketService | null>(null)
  const unsubRef = useRef<(() => void) | null>(null)

  // Connect when token becomes available; reconnect if Firebase refreshes it
  // while the WS was disconnected (e.g. after network blip).
  useEffect(() => {
    if (!token) return

    const wsService = WebSocketService.getInstance()

    // Always push the fresh token so _doConnect reads it on reconnect
    wsService.updateToken(token)

    // Connect if not already connected
    if (!wsServiceRef.current) {
      wsService.connect(token)
      wsServiceRef.current = wsService
      unsubRef.current = wsService.subscribe((data) => {
        if (data.type === 'SMARTBOARD_UPDATE_VERIFIED') {
          queryClient.setQueryData<SmartBoardRecord[]>(['admin', 'smartboards'], (boards) => {
            if (!boards) return boards
            return boards.map((board) => board.board_id === data.board_id
              ? {
                  ...board,
                  app_version: String(data.current_version ?? board.app_version ?? ''),
                  last_update_version: String(data.current_version ?? board.last_update_version ?? ''),
                  last_update_status: 'verified',
                  last_updated_at: String(data.verified_at ?? new Date().toISOString()),
                }
              : board)
          })
          queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] })
        }
      })
      WebSocketService.requestNotificationPermission()
    }
  }, [token])

  // When the WS layer cannot obtain a valid Firebase token (expired and
  // refresh failed), surface the session-expired dialog instead of silently
  // retrying forever with the dead token.
  useEffect(() => {
    const onWsSessionExpired = () => {
      useAuthStore.getState().setSessionExpired(true)
    }
    window.addEventListener('ia:session-expired', onWsSessionExpired)
    return () => window.removeEventListener('ia:session-expired', onWsSessionExpired)
  }, [])

  // Disconnect only on real unmount
  useEffect(() => {
    return () => {
      unsubRef.current?.()
      wsServiceRef.current?.disconnect()
      wsServiceRef.current = null
      unsubRef.current = null
    }
  }, [])

  return <>{children}</>
}

const RootRedirector = () => {
  const { role, user, authReady } = useAuthStore()
  const axis = useEffectiveAxis()

  if (!authReady) {
    return <GlobalLoader />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (axis === 'academic' || axis === 'admin') return <Navigate to="/dashboard/academic" replace />
  if (axis === 'infra') return <Navigate to={role === 'super_admin' ? '/dashboard/infrastructure/platform' : '/dashboard/infrastructure'} replace />
  if (axis === 'faculty') return <Navigate to="/dashboard/faculty" replace />
  if (axis === 'student') return <Navigate to="/dashboard/student" replace />
  if (axis === 'hod') return <Navigate to="/dashboard/hod" replace />
  if (axis === 'oversight') return <Navigate to="/dashboard/oversight" replace />
  if (axis === 'hostel') return <Navigate to="/dashboard/hostel" replace />
  if (axis === 'kitchen') return <Navigate to="/dashboard/kitchen" replace />
  if (axis === 'accounts') return <Navigate to="/dashboard/accounts" replace />
  if (role) return <Navigate to="/dashboard/academic" replace />
  return <Navigate to="/login" replace />
}

// ─── Layout wrapper ───────────────────────────────────────────────────────────
/**
 * DashboardLayout is the PARENT route component.
 * It renders once per session. The <Outlet /> inside it (with its own <Suspense>)
 * is the ONLY thing that changes when the user navigates.
 * Sidebar and AppBar are OUTSIDE Suspense — they never blank out.
 */
const FeatureLayout = ({
  requiredAxis,
  requiredCapabilities,
}: {
  requiredAxis: string | string[]
  requiredCapabilities?: string[]
}) => (
  <ErrorBoundary>
    <ProtectedRoute requiredAxis={requiredAxis} requiredCapabilities={requiredCapabilities}>
      <DashboardLayout />
    </ProtectedRoute>
  </ErrorBoundary>
)

// super_admin's home is the god view; other infra roles keep the legacy dashboard.
const InfraIndex = () => {
  const { role } = useAuthStore();
  if (role === 'super_admin') return <Navigate to="platform" replace />;
  return <InfrastructureDashboard />;
};

import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'

// ─── App ──────────────────────────────────────────────────────────────────────
function App() {
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
    <QueryClientProvider client={queryClient}>
      <ThemeContextProvider>
        <CssBaseline />
        <Box sx={{ width: '100%', height: '100vh', overflow: 'auto' }}>
          <AuthBootloader>
            <SessionExpiredGuard>
            <WebSocketInitializer>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/403"   element={<Forbidden403 />} />
              <Route path="/404"   element={<NotFound404 />} />
              <Route path="/"      element={<RootRedirector />} />
              <Route path="/pageflip-demo" element={<PageFlipDemo />} />

              {/*
                ── Academic axis (admin) ─────────────────────────────────────
                FeatureLayout mounts ONCE. Navigating between child routes
                only re-renders the <Outlet> area inside DashboardLayout.
                DashboardLayout's own <Suspense> handles lazy loading
                without ever blanking the sidebar or appbar.
              */}
              <Route path="/dashboard/academic" element={<FeatureLayout requiredAxis="academic" />}>
                <Route index                        element={<Dashboard />} />
                <Route path="access"                element={<Access />} />
                <Route path="admissions"            element={<Admissions />} />
                <Route path="fees"                  element={<Fees />} />
                <Route path="exams"                 element={<Exams />} />
                <Route path="transfers"             element={<ExitRequests />} />
                <Route path="progression"           element={<Progression />} />
                <Route path="academics"             element={<Academics />} />
                <Route path="discipline"            element={<Discipline />} />
                <Route path="messaging"             element={<Messaging />} />
                <Route path="transport"             element={<Transport />} />
                <Route path="integrations"          element={<Integrations />} />
                <Route path="report-catalog"        element={<ReportCatalog />} />
                <Route path="students"              element={<Students />} />
                <Route path="students/:studentId"   element={<StudentDetail />} />
                <Route path="faculty"               element={<Faculty />} />
                <Route path="faculty/:facultyId"    element={<FacultyDetail />} />
                <Route path="classes"               element={<Classes />} />
                <Route path="classes/:sectionId"    element={<SectionDetail />} />
                <Route path="timetable"             element={<Timetable />} />
                <Route path="calendar"              element={<AcademicCalendar />} />
                <Route path="exam-sessions"         element={<ExamSessions />} />
                <Route path="exam-series"           element={<ExamSeries />} />
                <Route path="authority-documents"   element={<AuthorityDocuments />} />
                <Route path="scheduled-actions"     element={<ScheduledActions />} />
                <Route path="planning-grids"        element={<PlanningGrids />} />
                <Route path="slot-definitions"      element={<SlotDefinitions />} />
                <Route path="sessions"              element={<Sessions />} />
                <Route path="sessions/:sessionId"   element={<SessionDetail />} />
                <Route path="attendance"            element={<AdminAttendance />} />
                <Route path="settings"              element={<Settings />} />
                <Route path="profile"               element={<Profile />} />
                <Route path="notifications"         element={<NotificationsList />} />
                <Route path="notifications/create"      element={<NotificationCreate />} />
                <Route path="notifications/preferences" element={<NotificationPreferences />} />
                <Route path="smartboards"           element={<SmartBoards />} />
                <Route path="smartboards/:boardId"  element={<SmartBoardDetail />} />
                <Route path="smartboards/notify"    element={<SmartBoardNotify />} />
                <Route path="smartboards/emergency" element={<EmergencyDispatch />} />
                <Route path="smartboards/media-push" element={<MediaPush />} />
                <Route path="smartboards/download"  element={<SmartBoardDownload />} />
                <Route path="updates"               element={<UpdateManagement />} />
                <Route path="resources"             element={<Resources />} />
                <Route path="storage"               element={<Storage />} />
                <Route path="rooms"                 element={<RoomManagement />} />
                <Route path="boards"                element={<BoardAssignment />} />
                <Route path="curriculum"            element={<Curriculum />} />
                <Route path="allocation"            element={<Allocation />} />
                <Route path="reports"               element={<Reports />} />
                <Route path="leave"                element={<LeaveApprovals />} />
                <Route path="role-assignments"     element={<RoleAssignments />} />
              </Route>

              {/* ── Hostel seat inventory (warden) ───────────────────────── */}
              <Route path="/dashboard/hostel" element={<FeatureLayout requiredAxis="hostel" />}>
                <Route index element={<HostelOverview />} />
                <Route path="masters" element={<HostelMasters />} />
                <Route path="joining" element={<HostelJoining />} />
                <Route path="attendance" element={<HostelAttendance />} />
                <Route path="guests" element={<HostelGuestBeds />} />
                <Route path="plans" element={<HostelPlans />} />
                <Route path="availability" element={<HostelAvailability />} />
                <Route path="allocations" element={<HostelAllocations />} />
              </Route>

              {/* ── Hostel kitchen, food inventory & consumption ERP ────── */}
              <Route
                path="/dashboard/kitchen"
                element={
                  <FeatureLayout
                    requiredAxis={['kitchen', 'academic']}
                    requiredCapabilities={['kitchen.view']}
                  />
                }
              >
                <Route index element={<KitchenDashboard />} />
                <Route path="masters" element={<KitchenMasters />} />
                <Route path="members" element={<KitchenMembers />} />
                <Route path="menus" element={<KitchenMenus />} />
                <Route path="recipes" element={<KitchenRecipes />} />
                <Route path="planning" element={<KitchenPlanning />} />
                <Route path="stock" element={<KitchenStock />} />
                <Route path="purchases" element={<KitchenPurchases />} />
                <Route path="operations" element={<KitchenOperations />} />
                <Route path="reports" element={<KitchenReports />} />
                <Route path="snacks" element={<KitchenSnacks />} />
              </Route>

              {/* ── Accounts management: vouchers, ledger, cheques, reports ── */}
              <Route
                path="/dashboard/accounts"
                element={
                  <FeatureLayout
                    requiredAxis={['accounts', 'academic']}
                    requiredCapabilities={['accounts.view']}
                  />
                }
              >
                <Route index element={<AccountsDashboard />} />
                <Route path="dashboard" element={<AccountsDashboard />} />
                <Route path="chart" element={<AccountsChart />} />
                <Route path="vouchers" element={<Vouchers />} />
                <Route path="vouchers/manage" element={<ManageVouchers />} />
                <Route path="vouchers/entry" element={<VoucherEntry />} />
                <Route path="vouchers/new" element={<VoucherForm />} />
                <Route path="vouchers/:id" element={<VoucherDetail />} />
                <Route path="vouchers/:id/edit" element={<VoucherEntry />} />
                <Route path="ledger" element={<Ledger />} />
                <Route path="vehicles" element={<Vehicles />} />
                <Route path="vehicle-expenses" element={<VehicleExpensesEntry />} />
                <Route path="vehicles/expenses" element={<VehicleExpensesEntry />} />
                <Route path="fuel" element={<Fuel />} />
                <Route path="fuel-entry" element={<FuelEntry />} />
                <Route path="fuel/entry" element={<FuelEntry />} />
                <Route path="fuel-management/manage-fuel" element={<ManageFuel />} />
                <Route path="fuel/manage" element={<ManageFuel />} />
                <Route path="cheques" element={<Cheques />} />
                <Route path="reports" element={<AccountsReports />} />
                <Route path="settings" element={<AccountsSettings />} />
                <Route path="audit" element={<AccountsAudit />} />
              </Route>

              {/* ── Faculty Self-Service ──────────────────────────────────── */}
              <Route path="/dashboard/faculty" element={<FeatureLayout requiredAxis="faculty" />}>
                <Route index                     element={<FacultyDashboard />} />
                <Route path="access"             element={<Access />} />
                <Route path="students"          element={<FacultyStudents />} />
                <Route path="students/:studentId" element={<StudentDetail />} />
                <Route path="attendance"        element={<FacultyAttendance />} />
                <Route path="absentees"         element={<FacultyAbsentees />} />
                <Route path="attendance/:courseId/:sectionId" element={<FacultyCourseReport />} />
                <Route path="sessions"          element={<FacultySessions />} />
                <Route path="sessions/:sessionId" element={<SessionDetail />} />
                <Route path="reports"           element={<FacultyReports />} />
                <Route path="timetable"         element={<FacultyTimetable />} />
                <Route path="curriculum"        element={<FacultyCurriculum />} />
                <Route path="resources"         element={<FacultyResourcesSelf />} />
                <Route path="notifications"     element={<FacultyNotifications />} />
                <Route path="leave"             element={<FacultyLeave />} />
                <Route path="support"           element={<FacultySupport />} />
                <Route path="settings"          element={<Settings />} />
                <Route path="profile"           element={<Profile />} />
                {/*
                  ── SKELETON ROUTES (Faculty Person: build these) ────────────
                  Uncomment and replace placeholder as you build each page:
                */}
                {/* <Route path="academics"          element={<FacultyAcademics />} /> */}
                {/* <Route path="analytics"          element={<FacultyAnalytics />} /> */}
                {/* <Route path="schedule"           element={<FacultySchedule />} /> */}
                {/* <Route path="announcements"      element={<FacultyAnnouncements />} /> */}
              </Route>

              {/* ── Student Self-Service ──────────────────────────────────── */}
              <Route path="/dashboard/student" element={<FeatureLayout requiredAxis="student" />}>
                <Route index                     element={<StudentDashboard />} />
                <Route path="access"             element={<Access />} />
                <Route path="timetable"          element={<StudentTimetable />} />
                <Route path="attendance"         element={<StudentAttendance />} />
                <Route path="resources"          element={<StudentResourcesSelf />} />
                <Route path="curriculum"         element={<Curriculum />} />
                <Route path="leave"              element={<StudentLeave />} />
                <Route path="notifications"      element={<StudentNotifications />} />
                <Route path="progress"           element={<StudentProgress />} />
                <Route path="settings"           element={<Settings />} />
              </Route>

              {/* ── HOD (Head of Department) ─────────────────────────────── */}
              <Route path="/dashboard/hod" element={<FeatureLayout requiredAxis="hod" />}>
                <Route index                          element={<HodDashboard />} />
                <Route path="access"                  element={<Access />} />
                <Route path="students"                element={<DepartmentStudents />} />
                <Route path="faculty"                 element={<DepartmentFaculty />} />
                <Route path="faculty/:facultyId"      element={<DepartmentFacultyDetail />} />
                <Route path="allocation"              element={<DepartmentAllocation />} />
                <Route path="sessions"                element={<DepartmentSessions />} />
                <Route path="sessions/:sessionId"     element={<DepartmentSessionDetail />} />
                <Route path="students/:studentId"     element={<StudentDetail />} />
                <Route path="timetable"               element={<DepartmentTimetable />} />
                <Route path="calendar"                element={<AcademicCalendar />} />
                <Route path="curriculum"              element={<Curriculum />} />
                <Route path="leave"                   element={<LeaveApprovals />} />
                <Route path="notifications"           element={<NotificationsList />} />
                <Route path="notifications/create"    element={<NotificationCreate />} />
                <Route path="notifications/preferences" element={<NotificationPreferences />} />
                <Route path="reports"                 element={<DepartmentReports />} />
                <Route path="smartboards"             element={<SmartBoards />} />
                <Route path="smartboards/:boardId"    element={<SmartBoardDetail />} />
                <Route path="settings"                element={<Settings />} />
                <Route path="profile"                 element={<Profile />} />
              </Route>

              {/* ── Principal / Oversight ─────────────────────────────────── */}
              <Route path="/dashboard/oversight" element={<FeatureLayout requiredAxis="oversight" />}>
                <Route index                          element={<PrincipalDashboard />} />
                <Route path="access"                  element={<Access />} />
                <Route path="departments"             element={<AllDepartments />} />
                <Route path="departments/:deptId"     element={<DepartmentDetail />} />
                <Route path="faculty"                 element={<AllFaculty />} />
                <Route path="faculty/:facultyId"      element={<FacultyDetail />} />
                <Route path="students"                element={<AllStudents />} />
                <Route path="students/:studentId"     element={<StudentDetail />} />
                <Route path="sessions"                element={<Sessions />} />
                <Route path="sessions/:sessionId"     element={<SessionDetail />} />
                <Route path="reports"                 element={<CollegeReports />} />
                <Route path="leave"                   element={<LeaveApprovals />} />
                <Route path="smartboards"             element={<SmartBoards />} />
                <Route path="smartboards/:boardId"    element={<SmartBoardDetail />} />
                <Route path="smartboards/emergency"   element={<EmergencyDispatch />} />
                <Route path="notifications"           element={<NotificationsList />} />
                <Route path="notifications/create"    element={<NotificationCreate />} />
                <Route path="notifications/preferences" element={<NotificationPreferences />} />
                <Route path="classes"                 element={<Classes />} />
                <Route path="classes/:sectionId"      element={<SectionDetail />} />
                <Route path="calendar"                element={<AcademicCalendar />} />
                <Route path="curriculum"              element={<Curriculum />} />
                <Route path="allocation"              element={<Allocation />} />
                <Route path="security"                element={<PrincipalSecurity />} />
                <Route path="settings"                element={<Settings />} />
                <Route path="profile"                 element={<Profile />} />
              </Route>

              {/* ── Infrastructure axis (super_admin) ───────────────────────── */}
              <Route path="/dashboard/infrastructure" element={<FeatureLayout requiredAxis="infra" />}>
                <Route index                        element={<InfraIndex />} />
                <Route path="access"                element={<Access />} />
                <Route path="platform"              element={<PlatformConsole />} />
                <Route path="platform/setup"        element={<SetupWizard />} />
                <Route path="platform/storage"      element={<R2StorageScreen />} />
                <Route path="platform/legacy"       element={<PlatformDashboard />} />
                <Route path="platform/legacy/institutions" element={<InstitutionsPage />} />
                <Route path="platform/legacy/institutions/:id" element={<InstitutionDetailPage />} />
                <Route path="platform/legacy/onboard" element={<OnboardingWizard />} />
                <Route path="platform/legacy/catalog" element={<CatalogPage />} />
                <Route path="platform/legacy/audit" element={<AuditPage />} />
                <Route path="students"              element={<Students />} />
                <Route path="students/:studentId"   element={<StudentDetail />} />
                <Route path="faculty"               element={<Faculty />} />
                <Route path="faculty/:facultyId"    element={<FacultyDetail />} />
                <Route path="classes"               element={<Classes />} />
                <Route path="classes/:sectionId"    element={<SectionDetail />} />
                <Route path="timetable"             element={<Timetable />} />
                <Route path="calendar"              element={<AcademicCalendar />} />
                <Route path="exam-sessions"         element={<ExamSessions />} />
                <Route path="exam-series"           element={<ExamSeries />} />
                <Route path="authority-documents"   element={<AuthorityDocuments />} />
                <Route path="scheduled-actions"     element={<ScheduledActions />} />
                <Route path="planning-grids"        element={<PlanningGrids />} />
                <Route path="slot-definitions"      element={<SlotDefinitions />} />
                <Route path="sessions"              element={<Sessions />} />
                <Route path="sessions/:sessionId"   element={<SessionDetail />} />
                <Route path="security"              element={<Security />} />
                <Route path="settings"              element={<Settings />} />
                <Route path="profile"               element={<Profile />} />
                <Route path="notifications"         element={<NotificationsList />} />
                <Route path="notifications/create"      element={<NotificationCreate />} />
                <Route path="notifications/preferences" element={<NotificationPreferences />} />
                <Route path="smartboards"           element={<SmartBoards />} />
                <Route path="smartboards/:boardId"  element={<SmartBoardDetail />} />
                <Route path="smartboards/notify"    element={<SmartBoardNotify />} />
                <Route path="smartboards/emergency" element={<EmergencyDispatch />} />
                <Route path="smartboards/media-push" element={<MediaPush />} />
                <Route path="updates"               element={<UpdateManagement />} />
                <Route path="resources"             element={<Resources />} />
                <Route path="storage"               element={<Storage />} />
                <Route path="rooms"                 element={<RoomManagement />} />
                <Route path="boards"                element={<BoardAssignment />} />
                <Route path="allocation"            element={<Allocation />} />
              </Route>

              <Route path="*" element={<Navigate to="/404" replace />} />
            </Routes>
            </WebSocketInitializer>
            </SessionExpiredGuard>
          </AuthBootloader>
        </Box>
      </ThemeContextProvider>
    </QueryClientProvider>
    </LocalizationProvider>
  )
}

export default App
