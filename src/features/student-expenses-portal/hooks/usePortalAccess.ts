import { useAuthStore } from '@features/auth/store/authStore'

import { useMeContext } from '@hooks/useMeContext'

export function usePortalAccess() {
  const user = useAuthStore((s) => s.user)
  const role = useAuthStore((s) => s.role)
  const capabilities = useAuthStore((s) => s.capabilities)
  const authReady = useAuthStore((s) => s.authReady)
  const me = useMeContext()
  const perms = (me.data?.permissions ?? []) as string[]
  const allowed =
    perms.includes('student-expenses:view') ||
    perms.includes('student-expenses:manage') ||
    capabilities.includes('student-expenses.view')
  return { user, role, capabilities, authReady, allowed, permissions: perms }
}
