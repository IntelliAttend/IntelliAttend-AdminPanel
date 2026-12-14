import { create } from 'zustand'
import { type User } from '@firebase/auth'
import { resetQueryCache } from '../config/queryClient'

export type UserRoleValue = 'admin' | 'super_admin' | 'faculty' | 'student' | 'hod' | 'principal' | 'watchman' | 'institution_admin' | 'board'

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
  /**
   * UI-029: bumped on every auth event and on sign-out. Async bootstrap work
   * captures an epoch and drops its result if the epoch changed underneath it,
   * so a late fetch cannot resurrect a previous identity in the same tab.
   */
  authEpoch: number
  bumpAuthEpoch: () => number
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

// SECURITY-005: identity, role, permissions and avatar are held in memory
// only. Script-readable storage is an XSS token/authority theft surface; the
// durable credential is the httpOnly session cookie, not these values.
export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  role: null,
  // Tokens are memory-only: the durable credential is the httpOnly
  // ia_session cookie (set via POST /auth/session). The dev mock token is
  // the sole exception so the dummy-Firebase bypass survives reloads.
  token: null,
  // No cached identity is trusted. Firebase's onIdTokenChanged decides.
  loading: false,
  // Not ready until the first Firebase onIdTokenChanged callback has resolved.
  authReady: false,
  sessionExpired: false,
  claims: undefined,
  avatarUrl: null,
  permissions: [],
  authEpoch: 0,
  bumpAuthEpoch: (): number => {
    const next: number = get().authEpoch + 1
    set({ authEpoch: next })
    return next
  },
  setUser: (user) => {
    const prevUser = useAuthStore.getState().user
    if (prevUser && user && prevUser.uid !== user.uid) {
      resetQueryCache()
    }
    set({ user })
  },
  setRole: (role) => {
    set({ role })
  },
  setToken: (token) => {
    if (token === 'mock-token') localStorage.setItem('ia_admin_token', token)
    else localStorage.removeItem('ia_admin_token')
    set({ token })
  },
  setLoading: (loading) => set({ loading }),
  setAuthReady: (ready) => set({ authReady: ready }),
  setSessionExpired: (expired) => set({ sessionExpired: expired }),
  setClaims: (claims) => set({ claims }),
  setAvatarUrl: (url) => {
    set({ avatarUrl: url })
  },
  setPermissions: (permissions) => {
    set({ permissions })
  },
  logout: () => {
    // UI-029: invalidate any in-flight bootstrap completions immediately.
    get().bumpAuthEpoch()
    // Explicit-logout marker: the Firebase session may outlive the store
    // reset (signOut racing navigation), and AuthBootloader must not
    // silently resurrect a session the user just ended.
    sessionStorage.setItem('ia_explicit_logout', '1')
    // Clear the httpOnly session cookie server-side too (best effort).
    try {
      const base = import.meta.env.VITE_API_BASE_URL ?? ''
      void fetch(`${base}/api/v1/auth/session`, {
        method: 'DELETE', credentials: 'include',
        headers: { 'X-IA-Session': '1' },
      }).catch(() => {})
    } catch { /* logout must never throw */ }
    resetQueryCache()
    localStorage.removeItem('ia_admin_token')
    // Legacy keys from older builds are cleared so a downgrade cannot
    // resurrect script-readable identity/authority.
    localStorage.removeItem('ia_admin_user')
    localStorage.removeItem('ia_admin_role')
    localStorage.removeItem('ia_admin_avatar')
    localStorage.removeItem('ia_admin_permissions')
    // UI-035: clear per-user scope and transient stores so the next person on
    // a shared browser cannot inherit the previous user's org unit, messages
    // or timetable selections. Theme preference is intentionally kept.
    localStorage.removeItem('ia_active_org_unit')
    localStorage.removeItem('ia_notifications_store')
    localStorage.removeItem('ia_faculty_notifications')
    localStorage.removeItem('ia_student_notifications')
    localStorage.removeItem('ia_admin_timetable_section')
    localStorage.removeItem('ia_admin_timetable_year')
    localStorage.removeItem('admissions:wizard:draft:new')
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
    })
  },
}))

export { mapRoleToAxis, resolveAxis } from '@shared/lib/axis'

