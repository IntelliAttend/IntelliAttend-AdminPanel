import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import { useAuthStore } from '@store/authStore'

export function PasswordChangeGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const token = useAuthStore((s) => s.token)
  const { data: me } = useMeContext()
  useEffect(() => {
    if (!token) return
    const path = location.pathname
    if (me?.must_change_password && path !== '/change-password' && path !== '/login') {
      navigate('/change-password', { replace: true })
    } else if (me && me.must_change_password === false && path === '/change-password') {
      navigate('/dashboard', { replace: true })
    }
  }, [me, location.pathname, navigate, token])
  return <>{children}</>
}
