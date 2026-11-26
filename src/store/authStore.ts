import { create } from 'zustand'
import { type User } from 'firebase/auth'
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
  token: localStorage.getItem('ia_admin_token') || null,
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
    if (token) localStorage.setItem('ia_admin_token', token)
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

export function mapRoleToAxis(role: string | null): string {
  if (!role) return 'unknown'
  switch (role) {
    case 'student':             return 'student'
    case 'faculty':             return 'faculty'
    case 'admin':               return 'academic'
    case 'super_admin':         return 'infra'
    case 'hod':                 return 'hod'
    case 'principal':           return 'oversight'
    case 'watchman':            return 'operational'
    case 'institution_admin':   return 'infra'
    case 'board':               return 'board'
    default:                    return 'unknown'
  }
}

/**
 * One resolver for the UI partition. The server-provided axis comes from the
 * role the super admin defined; the Firebase claim and hardcoded map are only
 * fallbacks for older deployments.
 */
export function resolveAxis(
  role: string | null,
  claims: Record<string, unknown> | undefined,
  serverAxis?: string | null,
): string {
  return (serverAxis as string) || (claims?.clearance_axis as string) || mapRoleToAxis(role)
}

