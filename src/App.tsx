import { useAuthStore } from '@features/auth/store/authStore'
import { CssBaseline, Box, LinearProgress, alpha, useTheme } from '@mui/material'
import { ProtectedRoute, ErrorBoundary, Forbidden403, NotFound404 } from '@shared/components'
import { DashboardLayout } from '@shared/layouts'
import { auth } from '@shared/lib/firebase'
import { ThemeContextProvider } from '@shared/theme/ThemeContext'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { onIdTokenChanged, getIdTokenResult } from 'firebase/auth'
import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'

const queryClient = new QueryClient()

// Lazy-loaded feature pages
const Login = lazy(() => import('@features/auth/pages/Login'))
const Dashboard = lazy(() => import('@features/dashboard/pages/Dashboard'))
const Students = lazy(() => import('@features/students/pages/Students'))
const Faculty = lazy(() => import('@features/faculty/pages/Faculty'))
const Classes = lazy(() => import('@features/classes/pages/Classes'))
const Timetable = lazy(() => import('@features/classes/pages/Timetable'))
const SlotDefinitions = lazy(() => import('@features/classes/pages/SlotDefinitions'))
const Sessions = lazy(() => import('@features/sessions/pages/Sessions'))
const Rooms = lazy(() => import('@features/rooms/pages/Rooms'))
const Security = lazy(() => import('@features/security/pages/Security'))
const Settings = lazy(() => import('@features/settings/pages/Settings'))
const NotificationsList = lazy(() => import('@features/notifications/pages/NotificationsList'))
const NotificationCreate = lazy(() => import('@features/notifications/pages/NotificationCreate'))
const NotificationPreferences = lazy(() => import('@features/notifications/pages/NotificationPreferences'))
const StudentTimetable = lazy(() => import('@features/student/pages/StudentTimetable'))
const AttendanceHistory = lazy(() => import('@features/student/pages/AttendanceHistory'))
const StudentSessions = lazy(() => import('@features/student/pages/StudentSessions'))
const StudentFaculty = lazy(() => import('@features/student/pages/StudentFaculty'))
const ProgressTracking = lazy(() => import('@features/student/pages/ProgressTracking'))
const LeaveRequests = lazy(() => import('@features/student/pages/LeaveRequests'))
const AcademicCalendar = lazy(() => import('@features/student/pages/AcademicCalendar'))
const StudentGrades = lazy(() => import('@features/student/pages/StudentGrades'))
const Profile = lazy(() => import('@features/settings/pages/Profile'))

// Lazy-loaded placeholders
const {
  Rankings,
  ThreatLogs,
  Audits,
  Metrics,
  PoisonPill,
  Anomalies,
  Quarantine,
  Simulator,
  SyncLogs,
} = {
  Rankings: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.Rankings }))),
  ThreatLogs: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.ThreatLogs }))),
  Audits: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.Audits }))),
  Metrics: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.Metrics }))),
  PoisonPill: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.PoisonPill }))),
  Anomalies: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.Anomalies }))),
  Quarantine: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.Quarantine }))),
  Simulator: lazy(() => import('@features/student/pages/LeaveSimulator')),
  SyncLogs: lazy(() => import('@pages/placeholders').then((m) => ({ default: m.SyncLogs }))),
}

const GlobalLoader = () => {
  const theme = useTheme()
  return (
    <Box
      sx={{
        width: '100vw',
        height: '100vh',
        backgroundColor: theme.palette.background.default,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <LinearProgress
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '3px',
          zIndex: 9999,
          backgroundColor: alpha(theme.palette.primary.main, 0.1),
          '& .MuiLinearProgress-bar': {
            backgroundColor: theme.palette.primary.main,
          },
        }}
      />
    </Box>
  )
}

const LazyPage = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<GlobalLoader />}>{children}</Suspense>
)

const FeatureRoute = ({
  element,
  allowedRoles,
  requiredAxis,
}: {
  element: React.ReactNode
  allowedRoles?: unknown[]
  requiredAxis?: string
}) => (
  <ErrorBoundary>
    <ProtectedRoute allowedRoles={allowedRoles} requiredAxis={requiredAxis}>
      <DashboardLayout>
        <LazyPage>{element}</LazyPage>
      </DashboardLayout>
    </ProtectedRoute>
  </ErrorBoundary>
)

const AuthBootloader = ({ children }: { children: React.ReactNode }) => {
  const { setUser, setToken, setRole, setClaims, setLoading, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setLoading(true)
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (user) {
        try {
          const tokenResult = await getIdTokenResult(user, true)
          const token = tokenResult.token
          const claims = tokenResult.claims as unknown

          setToken(token)
          setUser(user)

          // Map claims to global store
          if (claims.role) setRole(claims.role)
          setClaims(claims)

          // Hydrate axis view: we don't force redirect if already on a nested path
          // unless they are on /login or root
          if (location.pathname === '/login') {
            const axis = claims.clearance_axis || mapRoleToAxis(claims.role)
            if (axis === 'student') navigate('/dashboard/student')
            else if (axis === 'faculty') navigate('/dashboard/faculty')
            else if (axis === 'academic' || axis === 'admin') navigate('/dashboard/academic')
            else if (axis === 'infra') navigate('/dashboard/infrastructure')
            else if (axis === 'higher_auth') navigate('/dashboard/executive')
            else navigate('/')
          }
        } catch (error) {
          console.error('Token resolution failed', error)
          logout()
          if (location.pathname !== '/login') navigate('/login')
        }
      } else {
        logout()
        if (location.pathname !== '/login') navigate('/login')
      }
      setLoading(false)
    })

    return () => unsubscribe()
  }, [navigate]) // Ensure stable references or safe dependencies

  return <>{children}</>
}

function mapRoleToAxis(role: string): string {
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

// Redirect wrapper to send users to their specific workspace root based on role
const RootRedirector = () => {
  const { claims, role } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    const axis = claims?.clearance_axis || mapRoleToAxis(role as string)
    if (axis === 'student') navigate('/dashboard/student', { replace: true })
    else if (axis === 'faculty') navigate('/dashboard/faculty', { replace: true })
    else if (axis === 'academic' || axis === 'admin')
      navigate('/dashboard/academic', { replace: true })
    else if (axis === 'infra') navigate('/dashboard/infrastructure', { replace: true })
    else if (axis === 'higher_auth') navigate('/dashboard/executive', { replace: true })
  }, [claims, role, navigate])

  return <GlobalLoader />
}

function App() {
  const { role, claims } = useAuthStore()
  const axis = claims?.clearance_axis || mapRoleToAxis(role as string)

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContextProvider>
        <CssBaseline />
        <Box sx={{ width: '100vw', height: '100vh', overflow: 'auto' }}>
          <AuthBootloader>
            <Routes>
              {/* Public Routes */}
              <Route
                path="/login"
                element={
                  <Suspense fallback={<GlobalLoader />}>
                    <Login />
                  </Suspense>
                }
              />
              <Route path="/403" element={<Forbidden403 />} />
              <Route path="/404" element={<NotFound404 />} />

              <Route path="/" element={<RootRedirector />} />

              {/* Conditional Role-Based Route Mounting */}
              {/* This ensures the code for other roles is never even 'known' to the browser */}

              {axis === 'student' && (
                <Route path="/dashboard/student">
                  <Route
                    index
                    element={<FeatureRoute requiredAxis="student" element={<Dashboard />} />}
                  />
                  <Route
                    path="profile"
                    element={<FeatureRoute requiredAxis="student" element={<Profile />} />}
                  />
                  <Route
                    path="calendar"
                    element={<FeatureRoute requiredAxis="student" element={<AcademicCalendar />} />}
                  />
                  <Route
                    path="timetable"
                    element={<FeatureRoute requiredAxis="student" element={<StudentTimetable />} />}
                  />
                  <Route
                    path="sessions"
                    element={<FeatureRoute requiredAxis="student" element={<StudentSessions />} />}
                  />
                  <Route
                    path="attendance"
                    element={
                      <FeatureRoute requiredAxis="student" element={<AttendanceHistory />} />
                    }
                  />
                  <Route
                    path="grades"
                    element={<FeatureRoute requiredAxis="student" element={<StudentGrades />} />}
                  />
                  <Route
                    path="leaves"
                    element={<FeatureRoute requiredAxis="student" element={<LeaveRequests />} />}
                  />
                  <Route
                    path="faculty"
                    element={<FeatureRoute requiredAxis="student" element={<StudentFaculty />} />}
                  />
                  <Route
                    path="progress"
                    element={<FeatureRoute requiredAxis="student" element={<ProgressTracking />} />}
                  />
                  <Route
                    path="simulator"
                    element={<FeatureRoute requiredAxis="student" element={<Simulator />} />}
                  />
                  <Route
                    path="sync-logs"
                    element={<FeatureRoute requiredAxis="student" element={<SyncLogs />} />}
                  />
                </Route>
              )}

              {axis === 'faculty' && (
                <Route path="/dashboard/faculty">
                  <Route
                    index
                    element={<FeatureRoute requiredAxis="faculty" element={<Dashboard />} />}
                  />
                  <Route
                    path="timetable"
                    element={<FeatureRoute requiredAxis="faculty" element={<Timetable />} />}
                  />
                  <Route
                    path="sessions"
                    element={<FeatureRoute requiredAxis="faculty" element={<Sessions />} />}
                  />
                  <Route
                    path="quarantine"
                    element={<FeatureRoute requiredAxis="faculty" element={<Quarantine />} />}
                  />
                </Route>
              )}

              {axis === 'academic' && (
                <Route path="/dashboard/academic">
                  <Route
                    index
                    element={<FeatureRoute requiredAxis="academic" element={<Dashboard />} />}
                  />
                  <Route
                    path="students"
                    element={<FeatureRoute requiredAxis="academic" element={<Students />} />}
                  />
                  <Route
                    path="faculty"
                    element={<FeatureRoute requiredAxis="academic" element={<Faculty />} />}
                  />
                  <Route
                    path="classes"
                    element={<FeatureRoute requiredAxis="academic" element={<Classes />} />}
                  />
                  <Route
                    path="timetable"
                    element={<FeatureRoute requiredAxis="academic" element={<Timetable />} />}
                  />
                  <Route
                    path="slot-definitions"
                    element={<FeatureRoute requiredAxis="academic" element={<SlotDefinitions />} />}
                  />
                  <Route
                    path="sessions"
                    element={<FeatureRoute requiredAxis="academic" element={<Sessions />} />}
                  />
                  <Route
                    path="rooms"
                    element={<FeatureRoute requiredAxis="academic" element={<Rooms />} />}
                  />
                  <Route
                    path="notifications"
                    element={<FeatureRoute requiredAxis="academic" element={<NotificationsList />} />}
                  />
                  <Route
                    path="notifications/create"
                    element={<FeatureRoute requiredAxis="academic" element={<NotificationCreate />} />}
                  />
                  <Route
                    path="notifications/preferences"
                    element={<FeatureRoute requiredAxis="academic" element={<NotificationPreferences />} />}
                  />
                  <Route
                    path="settings"
                    element={<FeatureRoute requiredAxis="academic" element={<Settings />} />}
                  />
                  <Route
                    path="audits"
                    element={<FeatureRoute requiredAxis="academic" element={<Audits />} />}
                  />
                  <Route
                    path="quarantine"
                    element={<FeatureRoute requiredAxis="academic" element={<Quarantine />} />}
                  />
                </Route>
              )}

              {axis === 'infra' && (
                <Route path="/dashboard/infrastructure">
                  <Route
                    index
                    element={<FeatureRoute requiredAxis="infra" element={<Dashboard />} />}
                  />
                  <Route
                    path="profile"
                    element={<FeatureRoute requiredAxis="infra" element={<Profile />} />}
                  />
                  <Route
                    path="students"
                    element={<FeatureRoute requiredAxis="infra" element={<Students />} />}
                  />
                  <Route
                    path="faculty"
                    element={<FeatureRoute requiredAxis="infra" element={<Faculty />} />}
                  />
                  <Route
                    path="classes"
                    element={<FeatureRoute requiredAxis="infra" element={<Classes />} />}
                  />
                  <Route
                    path="timetable"
                    element={<FeatureRoute requiredAxis="infra" element={<Timetable />} />}
                  />
                  <Route
                    path="slot-definitions"
                    element={<FeatureRoute requiredAxis="infra" element={<SlotDefinitions />} />}
                  />
                  <Route
                    path="sessions"
                    element={<FeatureRoute requiredAxis="infra" element={<Sessions />} />}
                  />
                  <Route
                    path="rooms"
                    element={<FeatureRoute requiredAxis="infra" element={<Rooms />} />}
                  />
                  <Route
                    path="security"
                    element={<FeatureRoute requiredAxis="infra" element={<Security />} />}
                  />
                  <Route
                    path="notifications"
                    element={<FeatureRoute requiredAxis="infra" element={<NotificationsList />} />}
                  />
                  <Route
                    path="notifications/create"
                    element={<FeatureRoute requiredAxis="infra" element={<NotificationCreate />} />}
                  />
                  <Route
                    path="notifications/preferences"
                    element={<FeatureRoute requiredAxis="infra" element={<NotificationPreferences />} />}
                  />
                  <Route
                    path="settings"
                    element={<FeatureRoute requiredAxis="infra" element={<Settings />} />}
                  />
                  <Route
                    path="metrics"
                    element={<FeatureRoute requiredAxis="infra" element={<Metrics />} />}
                  />
                  <Route
                    path="poison-pill"
                    element={<FeatureRoute requiredAxis="infra" element={<PoisonPill />} />}
                  />
                  <Route
                    path="anomalies"
                    element={<FeatureRoute requiredAxis="infra" element={<Anomalies />} />}
                  />
                  <Route
                    path="threat-logs"
                    element={<FeatureRoute requiredAxis="infra" element={<ThreatLogs />} />}
                  />
                </Route>
              )}

              {axis === 'higher_auth' && (
                <Route path="/dashboard/executive">
                  <Route
                    index
                    element={<FeatureRoute requiredAxis="higher_auth" element={<Dashboard />} />}
                  />
                  <Route
                    path="settings"
                    element={<FeatureRoute requiredAxis="higher_auth" element={<Settings />} />}
                  />
                  <Route
                    path="rankings"
                    element={<FeatureRoute requiredAxis="higher_auth" element={<Rankings />} />}
                  />
                  <Route
                    path="threat-logs"
                    element={<FeatureRoute requiredAxis="higher_auth" element={<ThreatLogs />} />}
                  />
                  <Route
                    path="audits"
                    element={<FeatureRoute requiredAxis="higher_auth" element={<Audits />} />}
                  />
                  <Route
                    path="anomalies"
                    element={<FeatureRoute requiredAxis="higher_auth" element={<Anomalies />} />}
                  />
                </Route>
              )}

              {/* Fallback for unmounted routes or invalid paths */}
              <Route path="*" element={<Navigate to="/404" replace />} />
            </Routes>
          </AuthBootloader>
        </Box>
      </ThemeContextProvider>
    </QueryClientProvider>
  )
}

export default App
