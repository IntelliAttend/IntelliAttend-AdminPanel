import { useAuthStore, mapRoleToAxis, mapPersonaToAxis } from '@features/auth/store/authStore'
import { API_BASE_URL } from '@config/apiClient'
import { useEffectiveAxis } from '@hooks/useMeContext'
import { Button, CssBaseline, Box, CircularProgress, Typography, useTheme } from '@mui/material'
import { ProtectedRoute, ErrorBoundary, Forbidden403, NotFound404, SessionExpiredGuard } from '@shared/components'
import { DashboardLayout } from '@shared/layouts'
import { auth } from '@shared/lib/firebase'
import WebSocketService from '@shared/services/websocketService'
import { ThemeContextProvider } from '@shared/theme/ThemeContext'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './config/queryClient'
import { onIdTokenChanged, getIdTokenResult } from '@firebase/auth'
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'

// ─── Page imports — lazy per route (QE-008) ───────────────────────────────────
// ─── Route-level code splitting (QE-008) ────────────────────────────────────
// Every page component below is React.lazy-loaded: the initial bundle ships
// only the shell + login route chunk; each axis/page chunk loads on demand.
// `lazyPage` tolerates default-only, named-only and multi-export page
// modules, and the demo route is dev-only (eliminated from prod builds).
function lazyPage(
  load: () => Promise<Record<string, unknown>>,
  exportName?: string,
) {
  return lazy(async () => {
    const mod = await load()
    const comp = (exportName ? mod[exportName] : mod.default) ?? mod.default
    return { default: comp as React.ComponentType<Record<string, unknown>> }
  })
}

const Login = lazyPage(() => import('@features/auth/pages/Login'))
const Dashboard = lazyPage(() => import('@features/dashboard/pages/Dashboard'))
const Access = lazyPage(() => import('@features/access/pages/Access'))
const PlatformConsole = lazyPage(() => import('@features/platform/pages/PlatformConsole'))
const SetupWizard = lazyPage(() => import('@features/platform/pages/SetupWizard'))
const R2StorageScreen = lazyPage(() => import('@features/platform/pages/R2StorageScreen'))
const Admissions = lazyPage(() => import('@features/admissions/pages/Admissions'))
const Fees = lazyPage(() => import('@features/fees/pages/Fees'))
const Exams = lazyPage(() => import('@features/exams/pages/Exams'))
const ExitRequests = lazyPage(() => import('@features/exit/pages/ExitRequests'))
const Progression = lazyPage(() => import('@features/progression/pages/Progression'))
const Academics = lazyPage(() => import('@features/academics/pages/Academics'))
const Discipline = lazyPage(() => import('@features/discipline/pages/Discipline'))
const Messaging = lazyPage(() => import('@features/messaging/pages/Messaging'))
const Transport = lazyPage(() => import('@features/transport/pages/Transport'))
const Integrations = lazyPage(() => import('@features/integrations/pages/Integrations'))
const ReportCatalog = lazyPage(() => import('@features/reports/pages/ReportCatalog'))
const Students = lazyPage(() => import('@features/students/pages/Students'))
const StudentDetail = lazyPage(() => import('@features/students/pages/StudentDetail'))
const Faculty = lazyPage(() => import('@features/faculty/pages/Faculty'))
const FacultyDetail = lazyPage(() => import('@features/faculty/pages/FacultyDetail'))
const Classes = lazyPage(() => import('@features/classes/pages/Classes'))
const SectionDetail = lazyPage(() => import('@features/classes/pages/SectionDetail'))
const Timetable = lazyPage(() => import('@features/classes/pages/Timetable'))
const AcademicCalendar = lazyPage(() => import('@features/calendar/pages/Calendar'))
const AuthorityDocuments = lazyPage(() => import('@features/calendar/pages/AuthorityDocuments'))
const ExamSeries = lazyPage(() => import('@features/calendar/pages/ExamSeries'))
const ExamSessions = lazyPage(() => import('@features/calendar/pages/ExamSessions'))
const ScheduledActions = lazyPage(() => import('@features/calendar/pages/ScheduledActions'))
const PlanningGrids = lazyPage(() => import('@features/calendar/pages/PlanningGrids'))
const SlotDefinitions = lazyPage(() => import('@features/classes/pages/SlotDefinitions'))
const Sessions = lazyPage(() => import('@features/sessions/pages/Sessions'))
const SessionDetail = lazyPage(() => import('@features/sessions/pages/SessionDetail'))
const AdminAttendance = lazyPage(() => import('@features/sessions/pages/AdminAttendance'))
const Security = lazyPage(() => import('@features/security/pages/Security'))
const Settings = lazyPage(() => import('@features/settings/pages/Settings'))
const Profile = lazyPage(() => import('@features/profile/pages/Profile'))
const NotificationsList = lazyPage(() => import('@features/notifications/pages/NotificationsList'))
const NotificationCreate = lazyPage(() => import('@features/notifications/pages/NotificationCreate'))
const NotificationPreferences = lazyPage(() => import('@features/notifications/pages/NotificationPreferences'))
const SmartBoards = lazyPage(() => import('@features/smartboards/pages/SmartBoards'))
const SmartBoardDetail = lazyPage(() => import('@features/smartboards/pages/SmartBoardDetail'))
const SmartBoardNotify = lazyPage(() => import('@features/smartboards/pages/SmartBoardNotify'))
const SmartBoardDownload = lazyPage(() => import('@features/smartboards/pages/SmartBoardDownload'))
const EmergencyDispatch = lazyPage(() => import('@features/smartboards/pages/EmergencyDispatch'))
const MediaPush = lazyPage(() => import('@features/media-push/pages/MediaPush'))
const UpdateManagement = lazyPage(() => import('@features/updates/pages/UpdateManagement'))
const Resources = lazyPage(() => import('@features/resources/pages/FacultyResources'))
const Storage = lazyPage(() => import('@features/resources/pages/Storage'))
const InfrastructureDashboard = lazyPage(() => import('@features/infrastructure/pages/InfrastructureDashboard'))
const RoomManagement = lazyPage(() => import('@features/infrastructure/pages/RoomManagement'))
const BoardAssignment = lazyPage(() => import('@features/infrastructure/pages/BoardAssignment'))
const PlatformDashboard = lazyPage(() => import('@features/platform/pages/PlatformDashboard'))
const InstitutionsPage = lazyPage(() => import('@features/platform/pages/InstitutionsPage'))
const InstitutionDetailPage = lazyPage(() => import('@features/platform/pages/InstitutionDetailPage'))
const OnboardingWizard = lazyPage(() => import('@features/platform/pages/OnboardingWizard'))
const CatalogPage = lazyPage(() => import('@features/platform/pages/CatalogPage'))
const AuditPage = lazyPage(() => import('@features/platform/pages/AuditPage'))
const FacultyDashboard = lazyPage(() => import('@features/faculty-self/pages/FacultyDashboard'))
const FacultyResourcesSelf = lazyPage(() => import('@features/faculty-self/pages/FacultyResources'))
const FacultyTimetable = lazyPage(() => import('@features/faculty-self/pages/FacultyTimetable'))
const FacultySessions = lazyPage(() => import('@features/faculty-self/pages/FacultySessions'))
const FacultyStudents = lazyPage(() => import('@features/faculty-self/pages/FacultyStudents'))
const FacultyAttendance = lazyPage(() => import('@features/faculty-self/pages/FacultyAttendance'))
const FacultyAbsentees = lazyPage(() => import('@features/faculty-self/pages/FacultyAbsentees'))
const FacultyCourseReport = lazyPage(() => import('@features/faculty-self/pages/FacultyCourseReport'))
const FacultyReports = lazyPage(() => import('@features/faculty-self/pages/FacultyReports'))
const FacultyLeave = lazyPage(() => import('@features/faculty-self/pages/FacultyLeave'))
const FacultyNotifications = lazyPage(() => import('@features/faculty-self/pages/FacultyNotifications'))
const FacultyCurriculum = lazyPage(() => import('@features/faculty-self/pages/FacultyCurriculum'))
const FacultySupport = lazyPage(() => import('@features/faculty-self/pages/FacultySupport'))
const StudentDashboard = lazyPage(() => import('@features/student-self/pages/StudentDashboard'))
const StudentResourcesSelf = lazyPage(() => import('@features/student-self/pages/StudentResources'))
const StudentTimetable = lazyPage(() => import('@features/student-self/pages/StudentTimetable'))
const StudentAttendance = lazyPage(() => import('@features/student-self/pages/StudentAttendance'))
const StudentLeave = lazyPage(() => import('@features/student-self/pages/StudentLeave'))
const StudentNotifications = lazyPage(() => import('@features/student-self/pages/StudentNotifications'))
const StudentProgress = lazyPage(() => import('@features/student-self/pages/StudentProgress'))
const Curriculum = lazyPage(() => import('@features/curriculum/pages/Curriculum'))
const Allocation = lazyPage(() => import('@features/allocation/pages/Allocation'))
const Reports = lazyPage(() => import('@features/reports/pages/Reports'))
const LeaveApprovals = lazyPage(() => import('@features/leaves/pages/LeaveApprovals'))
const RoleAssignments = lazyPage(() => import('@features/access/pages/RoleAssignments'))
const HostelOverview = lazyPage(() => import('@features/hostel/pages/HostelOverview'))
const HostelAttendance = lazyPage(() => import('@features/hostel/pages/HostelAttendance'))
const HostelGuestBeds = lazyPage(() => import('@features/hostel/pages/HostelGuestBeds'))
const HostelJoining = lazyPage(() => import('@features/hostel/pages/HostelJoining'))
const HostelPlans = lazyPage(() => import('@features/hostel/pages/HostelPlans'))
const HostelMasters = lazyPage(() => import('@features/hostel/pages/HostelMasters'))
const HostelAvailability = lazyPage(() => import('@features/hostel/pages/HostelAvailability'))
const HostelAllocations = lazyPage(() => import('@features/hostel/pages/HostelAllocations'))
const KitchenDashboard = lazyPage(() => import('@features/kitchen/pages/KitchenDashboard'))
const KitchenMasters = lazyPage(() => import('@features/kitchen/pages/KitchenMasters'))
const KitchenMembers = lazyPage(() => import('@features/kitchen/pages/KitchenMembers'))
const KitchenMenus = lazyPage(() => import('@features/kitchen/pages/KitchenMenus'))
const KitchenRecipes = lazyPage(() => import('@features/kitchen/pages/KitchenRecipes'))
const KitchenPlanning = lazyPage(() => import('@features/kitchen/pages/KitchenPlanning'))
const KitchenStock = lazyPage(() => import('@features/kitchen/pages/KitchenStock'))
const KitchenPurchases = lazyPage(() => import('@features/kitchen/pages/KitchenPurchases'))
const KitchenOperations = lazyPage(() => import('@features/kitchen/pages/KitchenOperations'))
const KitchenReports = lazyPage(() => import('@features/kitchen/pages/KitchenReports'))
const KitchenSnacks = lazyPage(() => import('@features/kitchen/pages/KitchenSnacks'))
const AccountsDashboard = lazyPage(() => import('@features/accounts/pages/AccountsDashboard'))
const AccountsChart = lazyPage(() => import('@features/accounts/pages/AccountsChart'))
const ManageVouchers = lazyPage(() => import('@features/accounts/pages/ManageVouchers'))
const VoucherEntry = lazyPage(() => import('@features/accounts/pages/VoucherEntry'))
const VoucherForm = lazyPage(() => import('@features/accounts/pages/VoucherForm'))
const VoucherDetail = lazyPage(() => import('@features/accounts/pages/VoucherDetail'))
const Ledger = lazyPage(() => import('@features/accounts/pages/Ledger'))
const Vehicles = lazyPage(() => import('@features/accounts/pages/Vehicles'))
const VehicleExpensesEntry = lazyPage(() => import('@features/accounts/pages/VehicleExpensesEntry'))
const Fuel = lazyPage(() => import('@features/accounts/pages/Fuel'))
const FuelEntry = lazyPage(() => import('@features/accounts/pages/FuelEntry'))
const ManageFuel = lazyPage(() => import('@features/accounts/pages/ManageFuel'))
const FuelReport = lazyPage(() => import('@features/accounts/pages/FuelReport'))
const Cheques = lazyPage(() => import('@features/accounts/pages/Cheques'))
const ToBeClearedCheques = lazyPage(() => import('@features/accounts/pages/ToBeClearedCheques'))
const SentForClearanceCheques = lazyPage(() => import('@features/accounts/pages/SentForClearanceCheques'))
const FuelMasters = lazyPage(() => import('@features/accounts/pages/FuelMasters'))
const StoresDashboard = lazyPage(() => import('@features/stores/pages/StoresDashboard'))
const PurchaseEntry = lazyPage(() => import('@features/stores/pages/PurchasePages'), 'PurchaseEntry')
const PurchaseReturnEntry = lazyPage(() => import('@features/stores/pages/PurchasePages'), 'PurchaseReturnEntry')
const PurchaseReturns = lazyPage(() => import('@features/stores/pages/PurchasePages'), 'PurchaseReturns')
const PurchaseView = lazyPage(() => import('@features/stores/pages/PurchasePages'), 'PurchaseView')
const SaleEntry = lazyPage(() => import('@features/stores/pages/SalePages'), 'SaleEntry')
const SaleReturnEntry = lazyPage(() => import('@features/stores/pages/SalePages'), 'SaleReturnEntry')
const SaleReturns = lazyPage(() => import('@features/stores/pages/SalePages'), 'SaleReturns')
const SaleView = lazyPage(() => import('@features/stores/pages/SalePages'), 'SaleView')
const ManageInwards = lazyPage(() => import('@features/stores/pages/InwardOutwardPages'), 'ManageInwards')
const OutwardEntry = lazyPage(() => import('@features/stores/pages/InwardOutwardPages'), 'OutwardEntry')
const OutwardView = lazyPage(() => import('@features/stores/pages/InwardOutwardPages'), 'OutwardView')
const AdjustmentEntry = lazyPage(() => import('@features/stores/pages/StockPages'), 'AdjustmentEntry')
const AdjustmentView = lazyPage(() => import('@features/stores/pages/StockPages'), 'AdjustmentView')
const ItemCategories = lazyPage(() => import('@features/stores/pages/StockPages'), 'ItemCategories')
const ItemManagement = lazyPage(() => import('@features/stores/pages/StockPages'), 'ItemManagement')
const LowStock = lazyPage(() => import('@features/stores/pages/StockPages'), 'LowStock')
const StockOverview = lazyPage(() => import('@features/stores/pages/StockPages'), 'StockOverview')
const StockTransfers = lazyPage(() => import('@features/stores/pages/StockPages'), 'StockTransfers')
const StoresManagementReports = lazyPage(() => import('@features/stores/pages/StoresReports'), 'StoresManagementReports')
const StoresReports = lazyPage(() => import('@features/stores/pages/StoresReports'), 'StoresReports')
const StudentExpensesDashboard = lazyPage(() => import('@features/student-expenses/pages/StudentExpensesDashboard'))
const StudentsPage = lazyPage(() => import('@features/student-expenses/pages/StudentsPage'))
const DepositsPage = lazyPage(() => import('@features/student-expenses/pages/DepositsPage'))
const CafeteriaEntry = lazyPage(() => import('@features/student-expenses/pages/ExpensePages'), 'CafeteriaEntry')
const CafeteriaView = lazyPage(() => import('@features/student-expenses/pages/ExpensePages'), 'CafeteriaView')
const HostelEntry = lazyPage(() => import('@features/student-expenses/pages/ExpensePages'), 'HostelEntry')
const HostelView = lazyPage(() => import('@features/student-expenses/pages/ExpensePages'), 'HostelView')
const MessEntry = lazyPage(() => import('@features/student-expenses/pages/ExpensePages'), 'MessEntry')
const MessView = lazyPage(() => import('@features/student-expenses/pages/ExpensePages'), 'MessView')
const PaybacksPage = lazyPage(() => import('@features/student-expenses/pages/PaybacksPage'))
const MessAttendancePage = lazyPage(() => import('@features/student-expenses/pages/MessAttendancePage'))
const StudentExpensesReportsPage = lazyPage(() => import('@features/student-expenses/pages/ReportsPage'))
const ExpenseCategoriesPage = lazyPage(() => import('@features/student-expenses/pages/CategoriesPage'))
const StudentExpensesPortalLayout = lazyPage(() => import('@features/student-expenses-portal/components/PortalLayout'))
const StudentExpensesLogin = lazyPage(() => import('@features/student-expenses-portal/pages/StudentExpensesLogin'))
const PortalDashboard = lazyPage(() => import('@features/student-expenses-portal/pages/PortalDashboard'))
const MessAttendanceAutomaticPage = lazyPage(() => import('@features/student-expenses-portal/pages/MessAttendanceAutomaticPage'))
const PortalUsersPage = lazyPage(() => import('@features/student-expenses-portal/pages/PortalUsersPage'))
const AccountsReports = lazyPage(() => import('@features/accounts/pages/Reports'))
const AccountsSettings = lazyPage(() => import('@features/accounts/pages/Settings'))
const AccountsAudit = lazyPage(() => import('@features/accounts/pages/Audit'))
import type { SmartBoardRecord } from '@hooks/useApi'

// ─── HOD feature imports ───────────────────────────────────────────────────
const HodDashboard = lazyPage(() => import('@features/hod/pages/HodDashboard'))
const DepartmentStudents = lazyPage(() => import('@features/hod/pages/DepartmentStudents'))
const DepartmentFaculty = lazyPage(() => import('@features/hod/pages/DepartmentFaculty'))
const DepartmentFacultyDetail = lazyPage(() => import('@features/hod/pages/DepartmentFacultyDetail'))
const PrincipalSecurity = lazyPage(() => import('@features/principal/pages/PrincipalSecurity'))
const PageFlipDemo = lazyPage(() => (import.meta.env.DEV ? import('./pages/PageFlipDemo') : Promise.reject(new Error('dev-only route'))))
const DepartmentAllocation = lazyPage(() => import('@features/hod/pages/DepartmentAllocation'))
const DepartmentSessions = lazyPage(() => import('@features/hod/pages/DepartmentSessions'))
const DepartmentSessionDetail = lazyPage(() => import('@features/hod/pages/DepartmentSessionDetail'))
const DepartmentTimetable = lazyPage(() => import('@features/hod/pages/DepartmentTimetable'))
const DepartmentReports = lazyPage(() => import('@features/hod/pages/DepartmentReports'))

// ─── Principal feature imports ─────────────────────────────────────────────
const PrincipalDashboard = lazyPage(() => import('@features/principal/pages/PrincipalDashboard'))
const AllDepartments = lazyPage(() => import('@features/principal/pages/AllDepartments'))
const DepartmentDetail = lazyPage(() => import('@features/principal/pages/DepartmentDetail'))
const AllFaculty = lazyPage(() => import('@features/principal/pages/AllFaculty'))
const AllStudents = lazyPage(() => import('@features/principal/pages/AllStudents'))
const CollegeReports = lazyPage(() => import('@features/principal/pages/CollegeReports'))

// Bounded fetch for the auth bootstrap: a hung request must degrade into the
// existing per-call fallbacks instead of blocking authReady forever.
const AUTH_FETCH_TIMEOUT_MS = 10000
async function fetchWithTimeout(input: string, init: RequestInit | undefined, ms = AUTH_FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

const AUTH_TOKEN_TIMEOUT_MS = 15000

// ─── Full-screen loader — used during initial auth handshake ─────────────────
const GlobalLoader = () => {
  const theme = useTheme()
  const logout = useAuthStore((state) => state.logout)
  const [slow, setSlow] = useState(false)

  // Auth is still gated on authReady (protected content is never shown early),
  // but if Firebase/backend bootstrap stalls we surface a recovery path
  // instead of an indefinite spinner.
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 20000)
    return () => clearTimeout(timer)
  }, [])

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
      {slow && (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, mt: 1 }}>
          <Typography variant="body2" sx={{ color: '#64748b', textAlign: 'center', maxWidth: 420 }}>
            This is taking longer than usual. Your connection may be slow — retry, or sign in again.
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" variant="outlined" onClick={() => window.location.reload()}>
              Retry
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => {
                logout()
                window.location.href = window.location.pathname.startsWith('/student-expenses')
                  ? '/student-expenses/login'
                  : '/login'
              }}
            >
              Go to sign-in
            </Button>
          </Box>
        </Box>
      )}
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

    // DEV BYPASS — dev-server only. `import.meta.env.DEV` is statically
    // replaced with `false` in production builds, so Rollup eliminates this
    // branch (and the mock-permission list) from the deployed bundle (QE-003).
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')) {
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
        if (!localStorage.getItem('ia_admin_user') && locationRef.current !== '/login' && locationRef.current !== '/student-expenses/login' && locationRef.current !== '/') {
          logout()
          navigate(locationRef.current.startsWith('/student-expenses') ? '/student-expenses/login' : '/login')
        }
      }, 100)
      return;
    }

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      let authTimedOut = false
      if (user) {
        try {
          const tokenResult = await Promise.race([
            getIdTokenResult(user),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('AUTH_TOKEN_TIMEOUT')), AUTH_TOKEN_TIMEOUT_MS),
            ),
          ])
          const claims = tokenResult.claims as Record<string, unknown>
          setToken(tokenResult.token)
          setUser(user)

          // Try to get role from Firebase claims first
          let role = (claims.role as string) || ''

          // If no role in claims, fetch from backend
          if (!role) {
            try {
              const res = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/status`, {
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
            const accessRes = await fetchWithTimeout(`${API_BASE_URL}/api/v1/access/me`, {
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
            const permRes = await fetchWithTimeout(`${API_BASE_URL}/api/v1/auth/permissions`, {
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
          if (currentPath === '/login' || currentPath === '/student-expenses/login' || currentPath === '/' || currentPath === '/403') {
            if (effectiveRole === 'student_expenses_admin' || role === 'student_expenses_admin') navigate('/student-expenses/dashboard')
            else if (effectiveAxis === 'academic' || effectiveAxis === 'admin') navigate('/dashboard/academic')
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
          if (error instanceof Error && error.message === 'AUTH_TOKEN_TIMEOUT') {
            // Slow Firebase token resolution: stay gated (authReady untouched)
            // so GlobalLoader's retry/recovery state appears instead of
            // evaluating routes against stale localStorage claims.
            authTimedOut = true
          }
          console.error('Token resolution failed', error)
        }
      } else {
        if (locationRef.current !== '/login' && locationRef.current !== '/student-expenses/login') {
          logout()
          navigate(locationRef.current.startsWith('/student-expenses') ? '/student-expenses/login' : '/login')
        }
      }
      // CRITICAL: setLoading(false) + setAuthReady(true) must both fire whether
      // the user was found or not. ProtectedRoute blocks all route evaluation
      // until authReady === true, preventing the race condition where claims are
      // still undefined but loading has already flipped to false.
      if (!authTimedOut) {
        setLoading(false)
        setAuthReady(true)
      }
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

  if (role === 'student_expenses_admin') return <Navigate to="/student-expenses/dashboard" replace />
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
            <Suspense fallback={<Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}><CircularProgress /></Box>}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/student-expenses/login" element={<StudentExpensesLogin />} />
              <Route path="/student-expenses" element={<StudentExpensesPortalLayout />}>
                <Route index element={<PortalDashboard />} />
                <Route path="dashboard" element={<PortalDashboard />} />
                <Route path="students" element={<StudentsPage />} />
                <Route path="deposit-entry" element={<DepositsPage />} />
                <Route path="deposit-receipts" element={<DepositsPage />} />
                <Route path="cafeteria-entry" element={<CafeteriaEntry />} />
                <Route path="cafeteria-view" element={<CafeteriaView />} />
                <Route path="hostel-entry" element={<HostelEntry />} />
                <Route path="hostel-view" element={<HostelView />} />
                <Route path="mess-entry" element={<MessEntry />} />
                <Route path="mess-view" element={<MessView />} />
                <Route path="mess-attendance" element={<MessAttendancePage />} />
                <Route path="mess-attendance-automatic" element={<MessAttendanceAutomaticPage />} />
                <Route path="payback-entry" element={<PaybacksPage />} />
                <Route path="payback-view" element={<PaybacksPage />} />
                <Route path="reports" element={<StudentExpensesReportsPage />} />
                <Route path="monthly-reports" element={<StudentExpensesReportsPage initialTab={1} />} />
                <Route path="mess-attendance-reports" element={<StudentExpensesReportsPage initialTab={2} />} />
                <Route path="users" element={<PortalUsersPage />} />
              </Route>
              <Route path="/403"   element={<Forbidden403 />} />
              <Route path="/404"   element={<NotFound404 />} />
              <Route path="/"      element={<RootRedirector />} />
              <Route path="/pageflip-demo" element={import.meta.env.DEV ? <PageFlipDemo /> : <Navigate to="/404" replace />} />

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
                <Route path="settings/chart" element={<AccountsChart />} />
                <Route path="vouchers" element={<ManageVouchers />} />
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
                <Route path="fuel-management/manage-fuel/masters" element={<FuelMasters />} />
                <Route path="fuel/masters" element={<FuelMasters />} />
                <Route path="fuel-management/fuel-report" element={<FuelReport />} />
                <Route path="fuel/report" element={<FuelReport />} />
                <Route path="cheques" element={<Cheques />} />
                <Route path="cheque-management/to-be-cleared" element={<ToBeClearedCheques />} />
                <Route path="cheques/to-be-cleared" element={<ToBeClearedCheques />} />
                <Route path="cheque-management/sent-for-clearance" element={<SentForClearanceCheques />} />
                <Route path="cheques/sent-for-clearance" element={<SentForClearanceCheques />} />
                <Route path="reports" element={<AccountsReports />} />
                <Route path="settings" element={<AccountsSettings />} />
                <Route path="audit" element={<AccountsAudit />} />
              </Route>

              {/* ── Stores management ─────────────────────────────────────── */}
              <Route
                path="/dashboard/stores"
                element={
                  <FeatureLayout
                    requiredAxis={['accounts', 'academic']}
                    requiredCapabilities={['stores.view']}
                  />
                }
              >
                <Route index element={<StoresDashboard />} />
                <Route path="purchases" element={<PurchaseView />} />
                <Route path="purchases/entry" element={<PurchaseEntry />} />
                <Route path="purchases/returns" element={<PurchaseReturns />} />
                <Route path="purchases/returns/entry" element={<PurchaseReturnEntry />} />
                <Route path="sales" element={<SaleView />} />
                <Route path="sales/entry" element={<SaleEntry />} />
                <Route path="sales/returns" element={<SaleReturns />} />
                <Route path="sales/returns/entry" element={<SaleReturnEntry />} />
                <Route path="outward" element={<OutwardView />} />
                <Route path="outward/entry" element={<OutwardEntry />} />
                <Route path="inwards" element={<ManageInwards />} />
                <Route path="stock" element={<StockOverview />} />
                <Route path="low-stock" element={<LowStock />} />
                <Route path="adjustments" element={<AdjustmentView />} />
                <Route path="adjustments/entry" element={<AdjustmentEntry />} />
                <Route path="transfers" element={<StockTransfers />} />
                <Route path="categories" element={<ItemCategories />} />
                <Route path="items" element={<ItemManagement />} />
                <Route path="reports" element={<StoresReports />} />
                <Route path="management-reports" element={<StoresManagementReports />} />
              </Route>

              {/* ── Student Expenses management ───────────────────────────── */}
              <Route
                path="/dashboard/student-expenses"
                element={
                  <FeatureLayout
                    requiredAxis={['accounts', 'academic']}
                    requiredCapabilities={['student-expenses.view']}
                  />
                }
              >
                <Route index element={<StudentExpensesDashboard />} />
                <Route path="students" element={<StudentsPage />} />
                <Route path="deposits" element={<DepositsPage />} />
                <Route path="cafeteria" element={<CafeteriaView />} />
                <Route path="cafeteria/entry" element={<CafeteriaEntry />} />
                <Route path="hostel-expenses" element={<HostelView />} />
                <Route path="hostel-expenses/entry" element={<HostelEntry />} />
                <Route path="mess-expenses" element={<MessView />} />
                <Route path="mess-expenses/entry" element={<MessEntry />} />
                <Route path="paybacks" element={<PaybacksPage />} />
                <Route path="mess-attendance" element={<MessAttendancePage />} />
                <Route path="categories" element={<ExpenseCategoriesPage />} />
                <Route path="reports" element={<StudentExpensesReportsPage />} />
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
            </Suspense>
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
