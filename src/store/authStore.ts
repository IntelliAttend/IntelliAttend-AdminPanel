import { create } from 'zustand'
import { type User } from 'firebase/auth'

export type UserRoleValue = 'admin' | 'super_admin' | 'faculty' | 'student' | 'hod' | 'principal'

export interface AuthState {
  user: User | null
  role: UserRoleValue | null
  token: string | null
  loading: boolean
  claims?: Record<string, unknown>
  setUser: (user: User | null) => void
  setRole: (role: UserRoleValue | null) => void
  setToken: (token: string | null) => void
  setLoading: (loading: boolean) => void
  setClaims: (claims: Record<string, unknown>) => void
  logout: () => void
}

export type UserRole = AuthState['role']

export const useAuthStore = create<AuthState>((set) => ({
  user: JSON.parse(localStorage.getItem('ia_admin_user') || 'null'),
  role: (localStorage.getItem('ia_admin_role') as AuthState['role']) || null,
  token: localStorage.getItem('ia_admin_token') || null,
  loading: false,
  claims: undefined,
  setUser: (user) => {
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
  setClaims: (claims) => set({ claims }),
  logout: () => {
    localStorage.removeItem('ia_admin_token')
    localStorage.removeItem('ia_admin_user')
    localStorage.removeItem('ia_admin_role')
    set({ user: null, role: null, token: null, loading: false, claims: undefined })
  },
}))
