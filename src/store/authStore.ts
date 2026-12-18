import { create } from 'zustand'
import { type User } from '@firebase/auth'
import { resetQueryCache } from '../config/queryClient'
import { clearActiveScope } from '../config/scope'

export type UserRoleValue =
  | 'admin'
  | 'super_admin'
  | 'faculty'
  | 'student'
  | 'hod'
  | 'principal'
  | 'watchman'
  | 'infrastructure_admin'
  | 'institution_admin'
  | 'board'
  | 'warden'
  | 'student_expenses_admin'
  | 'hostel_admin'
  | 'kitchen_manager'
  | 'store_keeper'
  | 'accountant'
  | 'viewer'
  | 'registrar'
  | 'accounts'
  | 'exam_cell'
  | 'accounts_admin'
  | 'accounts_accountant'
  | 'accounts_manager'
  | 'accounts_auditor'
  | 'accounts_read_only'

export interface ContextualAccess {
  persona: string | null
  hostelId: string | null
  stockLocationId: string | null
  capabilities: string[]
}

export interface AuthState {
  user: User | null
  role: UserRoleValue | null
  token: string | null
  /** True while the Firebase onIdTokenChanged bootstrap is in-flight. */
  loading: boolean
  /**
   * Set to true after the very first onIdTokenChanged callback fires.
   * ProtectedRoute gates ALL permission checks on this flag — ensuring we
   * never evaluate stale localStorage claims before Firebase has confirmed
   * (or rejected) the session. This is the primary fix for the intermittent
   * 403 race condition.
   */
  authReady: boolean
  /**
   * Set to true when a 401 response is received from the API. Replaces the
   * hard window.location.href = '/login' redirect that used to destroy all
   * React state. A <SessionExpiredGuard> component reacts to this flag.
   */
  sessionExpired: boolean
  claims?: Record<string, unknown>
  avatarUrl: string | null
  /** Granular permissions from /api/v1/auth/permissions */
  permissions: string[]
  /** Contextual persona + scope from /api/v1/access/me (Hostel/Kitchen modules). */
  persona: string | null
  hostelId: string | null
  stockLocationId: string | null
  capabilities: string[]
  setContextualAccess: (access: ContextualAccess) => void
  setUser: (user: User | null) => void
  setRole: (role: UserRoleValue | null) => void
  setToken: (token: string | null) => void
  setLoading: (loading: boolean) => void
  setAuthReady: (ready: boolean) => void
  setSessionExpired: (expired: boolean) => void
  setClaims: (claims: Record<string, unknown>) => void
  setAvatarUrl: (url: string | null) => void
  setPermissions: (permissions: string[]) => void
  logout: () => void
}

export type UserRole = AuthState['role']

export const useAuthStore = create<AuthState>((set) => ({
  user: JSON.parse(localStorage.getItem('ia_admin_user') || 'null'),
  role: (localStorage.getItem('ia_admin_role') as AuthState['role']) || null,
  // QE-001: the bearer token is NEVER persisted to localStorage — it lives in
  // memory only. Firebase Auth owns session persistence (its own storage);
  // AuthBootloader re-obtains the ID token via onIdTokenChanged on every
  // load and calls setToken(). Any legacy stored token is purged in main.tsx.
  token: null,
  // If there is a cached user in localStorage, start in loading=true so that
  // ProtectedRoute shows a spinner instead of immediately evaluating stale claims
  // before onIdTokenChanged has had a chance to confirm/refresh the session.
  loading: !!localStorage.getItem('ia_admin_user'),
  // Not ready until the first Firebase onIdTokenChanged callback has resolved.
  authReady: false,
  sessionExpired: false,
  claims: undefined,
  avatarUrl: localStorage.getItem('ia_admin_avatar') || null,
  permissions: JSON.parse(localStorage.getItem('ia_admin_permissions') || '[]'),
  persona: null,
  hostelId: null,
  stockLocationId: null,
  capabilities: [],
  setContextualAccess: (access) => set({
    persona: access.persona,
    hostelId: access.hostelId,
    stockLocationId: access.stockLocationId,
    capabilities: access.capabilities,
  }),
  setUser: (user) => {
    const prevUser = useAuthStore.getState().user
    if (prevUser && user && prevUser.uid !== user.uid) {
      resetQueryCache()
    }
    localStorage.setItem('ia_admin_user', JSON.stringify(user))
    set({ user })
  },
  setRole: (role) => {
    if (role) localStorage.setItem('ia_admin_role', role)
    else localStorage.removeItem('ia_admin_role')
    set({ role })
  },
  setToken: (token) => {
    // QE-001: memory-only. Also purge any legacy persisted token so upgraded
    // browsers stop carrying a bearer token in script-readable storage.
    localStorage.removeItem('ia_admin_token')
    set({ token })
  },
  setLoading: (loading) => set({ loading }),
  setAuthReady: (ready) => set({ authReady: ready }),
  setSessionExpired: (expired) => set({ sessionExpired: expired }),
  setClaims: (claims) => set({ claims }),
  setAvatarUrl: (url) => {
    if (url) localStorage.setItem('ia_admin_avatar', url)
    else localStorage.removeItem('ia_admin_avatar')
    set({ avatarUrl: url })
  },
  setPermissions: (permissions) => {
    localStorage.setItem('ia_admin_permissions', JSON.stringify(permissions))
    set({ permissions })
  },
  logout: () => {
    resetQueryCache()
    clearActiveScope() // QE-001c: no stale org-unit for the next account
    localStorage.removeItem('ia_admin_token')
    localStorage.removeItem('ia_admin_user')
    localStorage.removeItem('ia_admin_role')
    localStorage.removeItem('ia_admin_avatar')
    localStorage.removeItem('ia_admin_permissions')
    set({
      user: null,
      role: null,
      token: null,
      loading: false,
      authReady: true,  // keep true so routes don't spin forever after logout
      sessionExpired: false,
      claims: undefined,
      avatarUrl: null,
      permissions: [],
      persona: null,
      hostelId: null,
      stockLocationId: null,
      capabilities: [],
    })
  },
}))

export { mapRoleToAxis, resolveAxis } from '@shared/lib/axis'

/**
 * Contextual personas from /access/me override the legacy `users.role` axis.
 * An explicit DB-backed `admin` assignment must win over a stale JWT/legacy
 * role (for example a faculty claim) or admins cannot reach their modules.
 * Other academic personas return null so the legacy role stays authoritative.
 */
export function mapPersonaToAxis(persona: string | null | undefined): string | null {
  switch (persona) {
    case 'admin':                 return 'academic'
    case 'warden':
    case 'hostel_admin':          return 'hostel'
    case 'kitchen_manager':
    case 'store_keeper':
    case 'accountant':
    case 'viewer':                return 'kitchen'
    case 'accounts':
    case 'accounts_admin':
    case 'accounts_accountant':
    case 'accounts_manager':
    case 'accounts_auditor':
    case 'accounts_read_only':    return 'accounts'
    default:                      return null
  }
}

