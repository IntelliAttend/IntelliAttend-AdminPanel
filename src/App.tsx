import { useAuthStore } from '@features/auth/store/authStore'
import { API_BASE_URL } from '@config/apiClient'
import { useEffectiveAxis, useMeContext } from '@hooks/useMeContext'
import { CssBaseline, Box, CircularProgress, Typography, useTheme } from '@mui/material'
import { ProtectedRoute, ErrorBoundary, Forbidden403, NotFound404, SessionExpiredGuard, PasswordChangeGuard } from '@shared/components'
import { DashboardLayout } from '@shared/layouts'
import { hasAdminConsoleRead, isExamBranch } from '@shared/lib/rbac'
import { resolveAxis } from '@shared/lib/axis'
import { auth } from '@shared/lib/firebase'
import WebSocketService from '@shared/services/websocketService'
import { ThemeContextProvider } from '@shared/theme/ThemeContext'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient, resetQueryCache } from './config/queryClient'
import { subscribeAuthEvents } from './config/authSync'
import { onIdTokenChanged, getIdTokenResult } from '@firebase/auth'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation, useParams, Outlet } from 'react-router-dom'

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

const AccessHub = lazyPage(() => import('@features/access/pages/AccessHub'))
const AccessRolesPage = lazyPage(() => import('@features/access/pages/AccessRolesPage'))
const AccessUsersPage = lazyPage(() => import('@features/access/pages/AccessUsersPage'))
const AccessEffectivePage = lazyPage(() => import('@features/access/pages/AccessEffectivePage'))
const AccessAuditPage = lazyPage(() => import('@features/access/pages/AccessAuditPage'))
const RoleDetail = lazyPage(() => import('@features/access/pages/RoleDetail'))
const UserDetail = lazyPage(() => import('@features/access/pages/UserDetail'))
const ForcePasswordChangePage = lazyPage(() => import('@features/auth/pages/ForcePasswordChangePage'))
const AcceptInvitationPage = lazyPage(() => import('@features/access/pages/AcceptInvitationPage'))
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
const CapturePage = lazyPage(() => import('@features/accounts/pages/CapturePage'))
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
const AccountsReports = lazyPage(() => import('@features/accounts/pages/Reports'))
const AccountsSettings = lazyPage(() => import('@features/accounts/pages/Settings'))
const AccountsAudit = lazyPage(() => import('@features/accounts/pages/Audit'))
const OrgOverviewPage = lazyPage(() => import('@features/org/pages/OrgOverviewPage'))

const PlanningGrids = lazyPage(() => import('@features/calendar/pages/PlanningGrids'))
const StudentExpensesPortalLayout = lazyPage(() => import('@features/student-expenses-portal/components/PortalLayout'))
const StudentExpensesLogin = lazyPage(() => import('@features/student-expenses-portal/pages/StudentExpensesLogin'))
const PortalDashboard = lazyPage(() => import('@features/student-expenses-portal/pages/PortalDashboard'))
const MessAttendanceAutomaticPage = lazyPage(() => import('@features/student-expenses-portal/pages/MessAttendanceAutomaticPage'))
const PortalUsersPage = lazyPage(() => import('@features/student-expenses-portal/pages/PortalUsersPage'))

// ─── Lazy page imports ──────────────────────────────────────────────────────────
const Login = lazyPage(() => import('@features/auth/pages/Login'))
const VerifyCard = lazyPage(() => import('@pages/VerifyCard'))
const Dashboard = lazyPage(() => import('@features/dashboard/pages/Dashboard'))
const PlatformConsole = lazyPage(() => import('@features/platform/pages/PlatformConsole'))
const SetupWizard = lazyPage(() => import('@features/platform/pages/SetupWizard'))
const R2StorageScreen = lazyPage(() => import('@features/platform/pages/R2StorageScreen'))
const Admissions = lazyPage(() => import('@features/admissions/pages/Admissions'))
const SectionAllotment = lazyPage(() => import('@features/admissions/pages/SectionAllotment'))
const AdmissionEditor = lazyPage(() => import('@features/admissions/pages/AdmissionEditor'))
const AdmissionWizard = lazyPage(() => import('@features/admissions/pages/AdmissionWizard'))
const AdmissionEntryPage = lazyPage(() => import('@features/admissions/pages/AdmissionEntryPage'))
const PublicApplyPage = lazyPage(() => import('@features/admissions/pages/PublicApplyPage'))
const PublicAdmissionOnboardPage = lazyPage(() => import('@features/admissions/pages/PublicAdmissionOnboardPage'))
const PublicEmployeeOnboardPage = lazyPage(() => import('@features/employees/pages/PublicEmployeeOnboardPage'))
const EmployeesPage = lazyPage(() => import('@features/employees/pages/EmployeesPage'))
const EnrollEmployeePage = lazyPage(() => import('@features/employees/pages/EnrollEmployeePage'))
const ManageEmployeesPage = lazyPage(() => import('@features/employees/pages/ManageEmployeesPage'))
const EmployeeSetupPage = lazyPage(() => import('@features/employees/pages/EmployeeSetupPage'))
const EmployeeProfilePage = lazyPage(() => import('@features/employees/pages/EmployeeProfilePage'))
const AdmissionDetail = lazyPage(() => import('@features/admissions/pages/AdmissionDetail'))
const Structure = lazyPage(() => import('@features/structure/pages/Structure'))
const WorkflowInbox = lazyPage(() => import('@features/workflow/pages/WorkflowInbox'))
const DocumentSeries = lazyPage(() => import('@features/documents/pages/DocumentSeries'))
const Fees = lazyPage(() => import('@features/fees/pages/Fees'))
const FeesTransactions = lazyPage(() => import('@features/fees/pages/FeesTransactions'))
const FeesCatalogue = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesCatalogue')
const FeesStructures = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesStructures')
const FeesOperations = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesOperations')
const FeesReceipts = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesReceipts')
const FeesRefunds = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesRefunds')
const FeesReports = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesReports')
const FeesInstalments = lazyPage(() => import('@features/fees/pages/FeesScreens'), 'FeesInstalments')
const Exams = lazyPage(() => import('@features/exams/pages/Exams'))
const ExamTemplateLibrary = lazyPage(() => import('@features/exam-management/pages/TemplateLibrary'))
const ExamTemplateDetail = lazyPage(() => import('@features/exam-management/pages/TemplateDetail'))
const ExamTemplateDesigner = lazyPage(() => import('@features/exam-management/pages/TemplateDesigner'))
const ExaminationsList = lazyPage(() => import('@features/exam-management/pages/ExaminationsList'))
const ExaminationSetup = lazyPage(() => import('@features/exam-management/pages/ExaminationSetup'))
const PaperEditor = lazyPage(() => import('@features/exam-management/pages/PaperEditor'))
const ReviewWorkspace = lazyPage(() => import('@features/exam-management/pages/ReviewWorkspace'))
const DeletedPapers = lazyPage(() => import('@features/exam-management/pages/DeletedPapers'))
const PaperReview = lazyPage(() => import('@features/exam-management/pages/PaperReview'))
const ExitRequests = lazyPage(() => import('@features/exit/pages/ExitRequests'))
const Withdrawal = lazyPage(() => import('@features/withdrawal/pages/Withdrawal'))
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
const AccessModulesPage = lazyPage(() => import('@features/platform/pages/AccessModulesPage'))
// Legacy tenant manager retired: its capabilities (search, lifecycle
// actions, per-tenant users) now live in Platform Console. Old URLs redirect
// there with the tenant preselected so existing bookmarks keep working.
const LegacyTenantRedirect = () => {
  const { id } = useParams()
  return <Navigate to={`/dashboard/infrastructure/platform?tenant=${id ?? ''}&tab=tenants`} replace />
}
const FacultyDashboard = lazyPage(() => import('@features/faculty-self/pages/FacultyDashboard'))
const FacultyExamPapers = lazyPage(() => import('@features/faculty-self/pages/FacultyExamPapers'))
const FacultyAssignmentLanding = lazyPage(() => import('@features/faculty-self/pages/FacultyAssignmentLanding'))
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
const FacultyPin = lazyPage(() => import('@features/faculty-self/pages/FacultyPin'))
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
const IdCards = lazyPage(() => import('@features/id-cards/pages/IdCards'))
const InstitutionSettings = lazyPage(() => import('@features/id-cards/pages/InstitutionSettings'))
const WorkflowConfiguration = lazyPage(() => import('@features/id-cards/pages/WorkflowConfiguration'))
const Rfid = lazyPage(() => import('@features/rfid/pages/Rfid'))
import PlatformGuard from '@features/idcard-platform/components/PlatformGuard'
const IdCardPlatformDashboard = lazyPage(() => import('@features/idcard-platform/pages/IdCardPlatformDashboard'))
const IdCardPlatformAdmins = lazyPage(() => import('@features/idcard-platform/pages/IdCardPlatformAdmins'))
const IdCardPlatformTemplates = lazyPage(() => import('@features/idcard-platform/pages/IdCardPlatformTemplates'))
const IdCardTemplateDesigner = lazyPage(() => import('@features/idcard-platform/pages/IdCardTemplateDesigner'))
const IdCardPlatformFeatures = lazyPage(() => import('@features/idcard-platform/pages/IdCardPlatformFeatures'))
const PlatformOperations = lazyPage(() => import('@features/platform/pages/PlatformOperations'))
const IdCardPlatformUserAccess = lazyPage(() => import('@features/idcard-platform/pages/IdCardPlatformUserAccess'))
const AccessManagement = lazyPage(() => import('@features/id-cards/pages/AccessManagement'))
const LeaveApprovals = lazyPage(() => import('@features/leaves/pages/LeaveApprovals'))
import type { SmartBoardRecord } from '@hooks/useApi'

// ─── HOD feature imports ───────────────────────────────────────────────────
const HodDashboard = lazyPage(() => import('@features/hod/pages/HodDashboard'))
const DepartmentStudents = lazyPage(() => import('@features/hod/pages/DepartmentStudents'))
const DepartmentFaculty = lazyPage(() => import('@features/hod/pages/DepartmentFaculty'))
const DepartmentFacultyDetail = lazyPage(() => import('@features/hod/pages/DepartmentFacultyDetail'))
const PrincipalSecurity = lazyPage(() => import('@features/principal/pages/PrincipalSecurity'))
const PageFlipDemo = lazyPage(() => import('./pages/PageFlipDemo'))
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
  const { setUser, setToken, setRole, setClaims, setPermissions, setLoading, setAuthReady, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const locationRef = useRef(location.pathname)

  // Public tokenized pages reachable signed-out: online application portal,
  // full onboarding links, and the short WhatsApp tap-to-open links (/o/…).
  const isPublicPath = (path: string) =>
    path.startsWith('/apply/') || path.startsWith('/onboard/') || path.startsWith('/o/')

  useEffect(() => {
    locationRef.current = location.pathname
  }, [location.pathname])

  useEffect(() => {
    return subscribeAuthEvents((message) => {
      if (message.type === 'signed-in') {
        // A sign-in in another tab supersedes any stale explicit-logout marker.
        sessionStorage.removeItem('ia_explicit_logout')
        return
      }
      // Explicit sign-out in another tab: clear local state without calling
      // auth.signOut() again (Firebase already signed out globally).
      sessionStorage.removeItem('ia_explicit_logout')
      useAuthStore.getState().bumpAuthEpoch()
      void resetQueryCache()
      useAuthStore.setState({
        user: null, role: null, token: null, loading: false,
        authReady: true, sessionExpired: false, claims: undefined,
        avatarUrl: null, permissions: [],
      })
      if (locationRef.current !== '/login' && !isPublicPath(locationRef.current)) {
        navigate('/login', { replace: true })
      }
    })
  }, [navigate])

  useEffect(() => {
    setLoading(true)

    // SECURITY-011: dev-only bypass. The DEV flag is replaced at build time,
    // so this whole branch is tree-shaken out of production bundles.
    if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')) {
      setTimeout(() => {
        setLoading(false)
        setAuthReady(true)
        // Set mock permissions for dev bypass
        // SECURITY-005: permissions are memory-only, never in localStorage.
        if (useAuthStore.getState().permissions.length === 0) {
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
        const publicNow = isPublicPath(locationRef.current) || locationRef.current === '/verify' || locationRef.current === '/'
        if (!localStorage.getItem('ia_admin_user') && !publicNow) {
          logout()
          navigate('/login')
        }
      }, 100)
      return;
    }

    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      // UI-029: each auth event invalidates completions from older events.
      const epoch = useAuthStore.getState().bumpAuthEpoch()
      const live = () => useAuthStore.getState().authEpoch === epoch
      // Explicit sign-out wins over session restore: if the user just ended
      // the session, a surviving Firebase user must be signed out again
      // instead of being bounced back into the app.
      if (sessionStorage.getItem('ia_explicit_logout') === '1') {
        sessionStorage.removeItem('ia_explicit_logout')
        // Do NOT call auth.signOut() here: Firebase sign-out is global across
        // all tabs, so a stale marker in an idle tab would kick out the tab
        // where the user just signed in. logout() clears this tab's store and
        // the httpOnly cookie; other tabs are handled by authSync events.
        logout()
        setLoading(false)
        setAuthReady(true)
        if (locationRef.current !== '/login' && !isPublicPath(locationRef.current)) navigate('/login')
        return
      }
      if (user) {
        try {
          const tokenResult = await getIdTokenResult(user)
          if (!live()) return
          const claims = tokenResult.claims as Record<string, unknown>
          setToken(tokenResult.token)
          setUser(user)
          // Exchange for the httpOnly session cookie (best effort — Bearer
          // from memory remains as fallback while the cookie is set).
          void fetch(`${API_BASE_URL}/api/v1/auth/session`, {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'X-IA-Session': '1' },
            body: JSON.stringify({ id_token: tokenResult.token }),
          }).catch(() => {})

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
              if (!live()) return
              if (res.ok) {
                const data = await res.json()
                if (!live()) return
                role = data.role || ''
              }
            } catch {
              // Backend unreachable, role stays empty
            }
          }

          // Platform operators live in platform_admins, not the school users
          // table, so /auth/status has no role for them. Ask the platform API.
          if (!role) {
            try {
              const res = await fetch(`/api/v1/platform/me`, {
                headers: { Authorization: `Bearer ${tokenResult.token}` },
              })
              if (res.ok) {
                const data = await res.json()
                role = data.role || ''
              }
            } catch {
              // Not a platform operator — role stays empty.
            }
          }

          if (role) setRole(role as never)
          setClaims({ ...claims, role })

          // Fetch granular permissions from the backend (resolved, authoritative)
          let resolvedPermissions: string[] = []
          try {
            const permRes = await fetch(`${API_BASE_URL}/api/v1/auth/permissions`, {
              method: 'GET',
              headers: { Authorization: `Bearer ${tokenResult.token}` },
            })
            if (!live()) return
            if (permRes.ok) {
              const permData = await permRes.json()
              if (!live()) return
              resolvedPermissions = permData.permissions || []
              setPermissions(resolvedPermissions)
            }
            // No legacy "admin gets everything" fallback: the resolved set from
            // the backend is the only authorization source.
          } catch {
            // Permissions fetch failed — keep existing permissions from localStorage
          }

          if (!live()) return
          // Institution-owned roles: derive the axis from the backend role and
          // claims, never from a hardcoded role list.
          const axis = resolveAxis(role, claims)
          const currentPath = locationRef.current
          if (currentPath === '/login' || currentPath === '/') {
            if (role === 'super_admin') navigate('/dashboard/infrastructure/platform')
            else if (axis === 'academic' || axis === 'admin') {
              if (isExamBranch(resolvedPermissions) && !hasAdminConsoleRead(resolvedPermissions))
                navigate('/dashboard/examinations')
              else navigate('/dashboard/academic')
            }
            else if (axis === 'infra') navigate(role === 'super_admin' ? '/dashboard/infrastructure/platform' : '/dashboard/infrastructure')
            else if (axis === 'faculty') navigate('/dashboard/faculty')
            else if (axis === 'student') navigate('/dashboard/student')
            else if (axis === 'hod') navigate('/dashboard/hod')
            else if (axis === 'oversight') navigate('/dashboard/oversight')
            else if (role) navigate('/dashboard/academic')
          }
        } catch (error) {
          console.error('Token resolution failed', error)
        }
      } else {
        // The public QR verification page must stay reachable without a login.
        // Public routes (online application portal) stay reachable signed-out.
        // Identity is memory-only (no ia_admin_user key), so a short grace
        // confirms a genuine sign-out instead of bouncing on transient null
        // Firebase events during token refresh / cross-tab sync.
        const isPublic = isPublicPath(locationRef.current)
        window.setTimeout(() => {
          if (!live() || auth.currentUser) return
          if (locationRef.current === '/login' || isPublic) return
          useAuthStore.setState({
            user: null, role: null, token: null, claims: undefined, permissions: [], avatarUrl: null,
          })
          navigate('/login')
        }, 1500)
      }
      // CRITICAL: setLoading(false) + setAuthReady(true) must both fire whether
      // the user was found or not. ProtectedRoute blocks all route evaluation
      // until authReady === true, preventing the race condition where claims are
      // still undefined but loading has already flipped to false.
      if (live()) {
        setLoading(false)
        setAuthReady(true)
      }
    })
    return () => unsubscribe()
  }, [navigate, logout, setClaims, setPermissions, setLoading, setAuthReady, setRole, setToken, setUser])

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
  const permissions = useAuthStore((s) => s.permissions)
  const axis = useEffectiveAxis()
  const { data: meContext } = useMeContext()

  if (!authReady) {
    return <GlobalLoader />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Org finance viewers have no operational institution; land on the group view.
  if (meContext?.organization?.org_role && meContext.active_institution_id === null) {
    return <Navigate to="/org/overview" replace />
  }
  if (role === 'super_admin') return <Navigate to="/dashboard/infrastructure/platform" replace />
  if (axis === 'academic' || axis === 'admin') {
    if (isExamBranch(permissions) && !hasAdminConsoleRead(permissions)) {
      return <Navigate to="/dashboard/examinations" replace />
    }
    return <Navigate to="/dashboard/academic" replace />
  }
  if (axis === 'infra') return <Navigate to="/dashboard/infrastructure" replace />
  if (axis === 'faculty') return <Navigate to="/dashboard/faculty" replace />
  if (axis === 'student') return <Navigate to="/dashboard/student" replace />
  if (axis === 'hod') return <Navigate to="/dashboard/hod" replace />
  if (axis === 'oversight') return <Navigate to="/dashboard/oversight" replace />
  if (role) return <Navigate to="/dashboard/academic" replace />
  return <Navigate to="/login" replace />
}

// ─── Layout wrapper ───────────────────────────────────────────────────────────
/**
 * DashboardShell mounts DashboardLayout ONCE for every /dashboard/* axis.
 * Only the <Outlet /> inside DashboardLayout changes on navigation, so the
 * sidebar, appbar and scroll position survive cross-axis moves.
 */
const DashboardShell = () => {
  // Platform operators have no tenant context — TENANT dashboards must be
  // unreachable, even by typing the URL directly. The Platform Console under
  // /dashboard/infrastructure is tenant-free and is exactly where a super
  // admin belongs; bouncing them to ID cards made provisioning unreachable.
  const role = useAuthStore((state) => state.role)
  const shellLocation = useLocation()
  if (
    role === 'super_admin' &&
    !shellLocation.pathname.startsWith('/dashboard/infrastructure')
  ) {
    return <Navigate to="/dashboard/infrastructure/platform" replace />
  }
  return <DashboardLayout />
}

const FeatureLayout = ({
  requiredAxis,
  requiredCapabilities,
}: {
  requiredAxis: string | string[]
  requiredCapabilities?: string[]
}) => (
  <ProtectedRoute requiredAxis={requiredAxis} requiredCapabilities={requiredCapabilities}>
    <Outlet />
  </ProtectedRoute>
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
            {/* UI-033: protect login, public, 403/404 and dashboard routes too */}
            <ErrorBoundary>
            <Suspense fallback={<GlobalLoader />}>
            <PasswordChangeGuard>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/change-password" element={<ForcePasswordChangePage />} />
              <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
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
              {/* Public QR verification — reached only by scanning a printed card. */}
              <Route path="/verify" element={<VerifyCard />} />
              <Route path="/apply/:slug" element={<PublicApplyPage />} />

          {/* Public guardian onboarding (tokenized link sent via WhatsApp) */}
          <Route path="/onboard/admission/:token" element={<PublicAdmissionOnboardPage />} />
          <Route path="/onboard/employee/:token" element={<PublicEmployeeOnboardPage />} />
          {/* Short tap-to-open onboarding link sent via WhatsApp */}
          <Route path="/o/:code" element={<PublicEmployeeOnboardPage />} />
              <Route path="/403"   element={<Forbidden403 />} />
              <Route path="/404"   element={<NotFound404 />} />
              <Route path="/"      element={<RootRedirector />} />
              <Route path="/org/overview" element={<OrgOverviewPage />} />
              <Route path="/employees" element={<Navigate to="/dashboard/academic/employees" replace />} />
              <Route path="/pageflip-demo" element={<PageFlipDemo />} />

              {/* ── Platform ID Card governance (no tenant data) ─────────── */}
              <Route path="/platform/id-cards" element={<PlatformGuard><DashboardLayout /></PlatformGuard>}>
                <Route index element={<IdCardPlatformDashboard />} />
                <Route path="operations" element={<PlatformOperations />} />
                <Route path="admins" element={<IdCardPlatformAdmins />} />
                <Route path="templates" element={<IdCardPlatformTemplates />} />
                <Route path="templates/new" element={<IdCardTemplateDesigner />} />
                <Route path="templates/:blueprintId/design" element={<IdCardTemplateDesigner />} />
                <Route path="features" element={<IdCardPlatformFeatures />} />
                {/* QR standards now live on Features; workflow presets are managed by institutions from their Workflow page. */}
                <Route path="qr" element={<Navigate to="/platform/id-cards/features" replace />} />
                <Route path="workflows" element={<Navigate to="/platform/id-cards" replace />} />
                <Route path="user-access" element={<IdCardPlatformUserAccess />} />
              </Route>

              {/*
                ── Tenant dashboard (single persistent shell) ────────────────
                DashboardShell mounts DashboardLayout ONCE across all axes.
                Navigating between axis routes only re-renders the <Outlet> area
                inside it, so the sidebar and appbar never blank out.
              */}
              <Route path="/dashboard" element={<DashboardShell />}>
              <Route index element={<Dashboard />} />
              <Route path="access" element={<AccessHub />} />
              <Route path="access/roles" element={<AccessRolesPage />} />
              <Route path="access/roles/:roleKey" element={<RoleDetail />} />
              <Route path="access/users" element={<AccessUsersPage />} />
              <Route path="access/users/:userId" element={<UserDetail />} />
              <Route path="access/effective" element={<AccessEffectivePage />} />
              <Route path="access/audit" element={<AccessAuditPage />} />
              <Route path="academic" element={<FeatureLayout requiredAxis="academic" />}>
                <Route index                        element={<Dashboard />} />
                <Route path="access"                element={<Navigate to="/dashboard/access" replace />} />
                <Route path="structure"             element={<Structure />} />
                <Route path="setup"                 element={<Navigate to="/dashboard/academic/settings" replace />} />
                <Route path="admissions"            element={<Admissions />} />
                <Route path="admissions/section-allotment" element={<SectionAllotment />} />
                <Route path="admissions/edit" element={<AdmissionEditor />} />
                <Route path="admissions/edit/:admissionId" element={<AdmissionEntryPage editMode />} />
                <Route path="employees"             element={<EmployeesPage />} />
<Route path="employees/new"         element={<EnrollEmployeePage />} />
<Route path="employees/manage"      element={<ManageEmployeesPage />} />
<Route path="employees/setup"       element={<EmployeeSetupPage />} />
<Route path="employees/manage/:employeeId" element={<EmployeeProfilePage />} />
                <Route path="employees/:employeeId"      element={<EmployeeProfilePage />} />
                <Route path="admissions/:admissionId/entry" element={<ProtectedRoute requiredPermissions={['admission:view', 'admission:submit']}><AdmissionEntryPage /></ProtectedRoute>} />
                <Route path="admissions/:admissionId" element={<AdmissionDetail />} />
                <Route path="admissions/new"        element={<AdmissionWizard />} />
                <Route path="admissions/:admissionId/edit" element={<AdmissionWizard />} />
                <Route path="workflow"              element={<WorkflowInbox />} />
                <Route path="documents"             element={<DocumentSeries />} />
                <Route path="fees"                  element={<Fees />} />
                <Route path="fees/transactions"     element={<FeesTransactions />} />
                <Route path="fees/catalogue"        element={<FeesCatalogue />} />
                <Route path="fees/structures"       element={<FeesStructures />} />
                <Route path="fees/operations"       element={<FeesOperations />} />
                <Route path="fees/receipts"         element={<FeesReceipts />} />
                <Route path="fees/refunds"          element={<FeesRefunds />} />
                <Route path="fees/reports"          element={<FeesReports />} />
                <Route path="fees/instalments"      element={<FeesInstalments />} />
                <Route path="exams"                 element={<Exams />} />
                <Route path="transfers"             element={<ExitRequests />} />
                <Route path="withdrawal"            element={<Withdrawal />} />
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
              <Route path="role-assignments"     element={<Navigate to="/dashboard/access" replace />} />
              <Route path="access"              element={<Navigate to="/dashboard/access" replace />} />
                <Route path="authority-documents"   element={<AuthorityDocuments />} />
                <Route path="scheduled-actions"     element={<ScheduledActions />} />
                <Route path="slot-definitions"      element={<SlotDefinitions />} />
                              <Route path="planning-grids" element={<PlanningGrids />} />
<Route path="sessions"              element={<Sessions />} />
                <Route path="sessions/:sessionId"   element={<SessionDetail />} />
                <Route path="attendance"            element={<AdminAttendance />} />
                <Route path="settings"              element={<Settings />} />
                <Route path="profile"               element={<Profile />} />
                <Route path="notifications"         element={<NotificationsList />} />
                <Route path="notifications/create"      element={<NotificationCreate />} />
                <Route path="notifications/preferences" element={<NotificationPreferences />} />
                <Route path="smartboards"           element={<Navigate to="/dashboard/infrastructure/smartboards" replace />} />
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
                <Route path="id-cards"              element={<IdCards />} />
                <Route path="id-cards/access"       element={<AccessManagement />} />
                <Route path="id-cards/settings"     element={<InstitutionSettings />} />
                <Route path="id-cards/workflow"     element={<WorkflowConfiguration />} />
                <Route path="rfid"                  element={<Rfid />} />
                <Route path="leave"                element={<LeaveApprovals />} />
              </Route>

              {/*
                ── Examination Management ────────────────────────────────────
                The examination branch lands here directly (no academic
                dashboard detour) and keeps the same academic-axis shell so
                the Exam Cell and institution administrators share one layout.
              */}
              <Route path="examinations" element={<FeatureLayout requiredAxis="academic" />}>
                <Route index                        element={<ExaminationsList />} />
                <Route path="setup"                 element={<ExaminationSetup />} />
                <Route path="setup/:examinationId"  element={<ExaminationSetup />} />
                <Route path="papers/:paperId"       element={<PaperEditor />} />
                <Route path="reviews"               element={<ReviewWorkspace />} />
                <Route path="reviews/:paperId"      element={<PaperReview />} />
                <Route path="candidates"            element={<Navigate to="/dashboard/examinations/reviews" replace />} />
                <Route path="trash"                 element={<DeletedPapers />} />
                <Route path="templates"             element={<ExamTemplateLibrary />} />
                <Route path="templates/:templateId" element={<ExamTemplateDetail />} />
                <Route path="templates/:templateId/designer" element={<ExamTemplateDesigner />} />
                <Route path="profile"               element={<Profile />} />
              </Route>

              {/* ── Faculty Self-Service ──────────────────────────────────── */}
              {/* QA modules — Stage 2 */}
              <Route path="hostel" element={<FeatureLayout requiredAxis={['hostel', 'academic']} />}>
              <Route index element={<HostelOverview />} />
              <Route path="masters" element={<HostelMasters />} />
              <Route path="joining" element={<HostelJoining />} />
              <Route path="attendance" element={<HostelAttendance />} />
              <Route path="guests" element={<HostelGuestBeds />} />
              <Route path="plans" element={<HostelPlans />} />
              <Route path="availability" element={<HostelAvailability />} />
              <Route path="allocations" element={<HostelAllocations />} />
              </Route>
              <Route
              path="kitchen"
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
              <Route
              path="accounts"
              element={
              <FeatureLayout
              requiredAxis={['accounts', 'academic']}
              requiredCapabilities={['accounts.view']}
              />
              }
              >
              <Route index element={<AccountsDashboard />} />
              <Route path="dashboard" element={<AccountsDashboard />} />
              <Route path="capture" element={<CapturePage />} />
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
              <Route
              path="stores"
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
              <Route
              path="student-expenses"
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
              <Route path="faculty" element={<FeatureLayout requiredAxis="faculty" />}>
                <Route index                     element={<FacultyDashboard />} />
                <Route path="access"             element={<Navigate to="/dashboard/faculty" replace />} />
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
                <Route path="exam-papers"        element={<FacultyExamPapers />} />
                <Route path="exam-papers/paper/:paperId" element={<PaperEditor facultyView />} />
                <Route path="exam-papers/accept/:assignmentId" element={<FacultyAssignmentLanding />} />
                <Route path="resources"         element={<FacultyResourcesSelf />} />
                <Route path="notifications"     element={<FacultyNotifications />} />
                <Route path="leave"             element={<FacultyLeave />} />
                <Route path="pin"               element={<FacultyPin />} />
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
              <Route path="student" element={<FeatureLayout requiredAxis="student" />}>
                <Route index                     element={<StudentDashboard />} />
                <Route path="access"             element={<Navigate to="/dashboard/student" replace />} />
                <Route path="timetable"          element={<StudentTimetable />} />
                <Route path="attendance"         element={<StudentAttendance />} />
                <Route path="resources"          element={<StudentResourcesSelf />} />
                <Route path="curriculum"         element={<Curriculum />} />
                <Route path="leave"              element={<StudentLeave />} />
                <Route path="notifications"      element={<StudentNotifications />} />
                <Route path="progress"           element={<StudentProgress />} />
                <Route path="settings"           element={<Settings />} />
                <Route path="profile"            element={<Profile />} />
              </Route>

              {/* ── HOD (Head of Department) ─────────────────────────────── */}
              <Route path="hod" element={<FeatureLayout requiredAxis="hod" />}>
                <Route index                          element={<HodDashboard />} />
                <Route path="access"                  element={<Navigate to="/dashboard/hod" replace />} />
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
                <Route path="smartboards"             element={<Navigate to="/dashboard/infrastructure/smartboards" replace />} />
                <Route path="smartboards/:boardId"    element={<SmartBoardDetail />} />
                <Route path="settings"                element={<Settings />} />
                <Route path="profile"                 element={<Profile />} />
              </Route>

              {/* ── Principal / Oversight ─────────────────────────────────── */}
              <Route path="oversight" element={<FeatureLayout requiredAxis="oversight" />}>
                <Route index                          element={<PrincipalDashboard />} />
                <Route path="access"                  element={<Navigate to="/dashboard/oversight" replace />} />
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
                <Route path="smartboards"             element={<Navigate to="/dashboard/infrastructure/smartboards" replace />} />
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

              {/*
                ── Canonical SmartBoards route ───────────────────────────────
                One component mount across academic, hod, oversight and infra.
                Axis-scoped paths below redirect here; ProtectedRoute checks
                the server's `smartboard:view` permission and allowed axes so
                authorized users are never locked out.
              */}
              <Route
                path="infrastructure/smartboards"
                element={
                  <ProtectedRoute
                    requiredPermissions={['smartboard:view']}
                    allowedAxes={['infra', 'academic', 'hod', 'oversight']}
                  >
                    <SmartBoards />
                  </ProtectedRoute>
                }
              />

              {/* ── Infrastructure axis (super_admin) ───────────────────────── */}
              <Route path="infrastructure" element={<FeatureLayout requiredAxis="infra" />}>
                <Route index                        element={<InfraIndex />} />
                <Route path="access"                element={<AccessModulesPage />} />
                <Route path="platform"              element={<PlatformConsole />} />
                <Route path="platform/setup"        element={<SetupWizard />} />
                <Route path="platform/storage"      element={<R2StorageScreen />} />
                <Route path="platform/legacy/institutions" element={<LegacyTenantRedirect />} />
                <Route path="platform/legacy/institutions/:id" element={<LegacyTenantRedirect />} />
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
                <Route path="slot-definitions"      element={<SlotDefinitions />} />
                <Route path="sessions"              element={<Sessions />} />
                <Route path="sessions/:sessionId"   element={<SessionDetail />} />
                <Route path="security"              element={<Security />} />
                <Route path="settings"              element={<Settings />} />
                <Route path="profile"               element={<Profile />} />
                <Route path="notifications"         element={<NotificationsList />} />
                <Route path="notifications/create"      element={<NotificationCreate />} />
                <Route path="notifications/preferences" element={<NotificationPreferences />} />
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
              </Route>

              <Route path="*" element={<Navigate to="/404" replace />} />
            </Routes>
            </PasswordChangeGuard>
            </Suspense>
            </ErrorBoundary>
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
