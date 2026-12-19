import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { sendPasswordResetEmail, signInWithEmailAndPassword } from '@firebase/auth'
import { auth } from '@config/firebase'
import { useAuthStore } from '@features/auth/store/authStore'
import { AuthUI } from '@/components/ui/auth-ui'

function friendlyLoginError(err: unknown): string {
  const code = (err as { code?: string })?.code || ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.'
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your administrator.'
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/network-request-failed':
      return 'Unable to sign in. Please check your internet connection and try again.'
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.'
    default:
      return 'Unable to sign in. Please try again.'
  }
}

function friendlyResetError(err: unknown): string {
  const code = (err as { code?: string })?.code || ''
  switch (code) {
    case 'auth/user-not-found':
      return 'No account was found for that email address.'
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/network-request-failed':
      return 'Unable to send the reset link. Check your connection and try again.'
    default:
      return 'Unable to send a password reset link. Please try again.'
  }
}

export default function StudentExpensesLogin() {
  const navigate = useNavigate()
  const { setUser, setToken } = useAuthStore()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [forgotLoading, setForgotLoading] = useState(false)
  const [forgotMessage, setForgotMessage] = useState('')
  const [forgotError, setForgotError] = useState('')

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const formData = new FormData(e.currentTarget)
      const address = ((formData.get('email') as string) || email).trim()
      const password = (formData.get('password') as string) || ''
      const { user } = await signInWithEmailAndPassword(auth, address, password)
      const token = await user.getIdToken(true)
      // QE-001: go through the store only — setUser persists the (non-secret)
      // user profile cache; setToken is memory-only, never localStorage.
      setUser(user)
      setToken(token)
      // The auth bootloader resolves role/persona and routes portal-only
      // accounts to /student-expenses/dashboard; default to the same target.
      navigate('/student-expenses/dashboard', { replace: true })
    } catch (err) {
      setError(friendlyLoginError(err))
    } finally {
      setLoading(false)
    }
  }

  const handleForgot = async () => {
    setForgotError('')
    setForgotMessage('')
    const value = email.trim()
    if (!value) {
      setForgotError('Enter your email address first, then request a reset link.')
      return
    }
    setForgotLoading(true)
    try {
      await sendPasswordResetEmail(auth, value)
      setForgotMessage('Password reset link sent. Check your inbox.')
    } catch (err) {
      setForgotError(friendlyResetError(err))
    } finally {
      setForgotLoading(false)
    }
  }

  return (
    <div style={{ fontFamily: '"Inter", "Roboto", "system-ui", sans-serif' }}>
      <AuthUI
        appName="Student Expenses Portal"
        onSubmitSignIn={handleLogin}
        error={error}
        loading={loading}
        email={email}
        onEmailChange={setEmail}
        onForgotPassword={() => void handleForgot()}
        forgotLoading={forgotLoading}
        forgotMessage={forgotMessage}
        forgotError={forgotError}
      />
    </div>
  )
}
