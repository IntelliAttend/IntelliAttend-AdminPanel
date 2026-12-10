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
  // Tokens are memory-only: the durable credential is the httpOnly
  // ia_session cookie (set via POST /auth/session). The dev mock token is
  // the sole exception so the dummy-Firebase bypass survives reloads.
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
    if (token === 'mock-token') localStorage.setItem('ia_admin_token', token)
    else localStorage.removeItem('ia_admin_token')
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
    })
  },
}))

export { mapRoleToAxis, resolveAxis } from '@shared/lib/axis'

