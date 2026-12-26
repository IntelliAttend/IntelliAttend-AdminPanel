import { useAuthStore } from '@features/auth/store/authStore'

export function usePortalAccess() {
  const user = useAuthStore((s) => s.user)
  const role = useAuthStore((s) => s.role)
  const capabilities = useAuthStore((s) => s.capabilities)
  const authReady = useAuthStore((s) => s.authReady)
  const allowed =
    role === 'student_expenses_admin' ||
    role === 'super_admin' ||
    capabilities.includes('student-expenses.view')
  return { user, role, capabilities, authReady, allowed }
}
