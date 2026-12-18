import { useState } from 'react';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from '@firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, mapRoleToAxis, mapPersonaToAxis } from '../store/authStore';
import type { UserRoleValue } from '../store/authStore';
import { resetQueryCache } from '../config/queryClient';
import { AuthUI } from '@/components/ui/auth-ui';

// Maps Firebase sign-in errors to clean, user-friendly messages. Raw Firebase
// error text (e.g. "Firebase: Error (auth/invalid-credential)") is never shown.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const toFriendlyLoginError = (err: unknown): string => {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your credentials and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your administrator.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/network-request-failed':
      return 'Unable to sign in. Please check your internet connection and try again.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is currently unavailable. Please try again later.';
    default:
      return 'Unable to sign in. Please try again.';
  }
};

const toFriendlyResetError = (err: unknown): string => {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/user-not-found':
      return 'No account was found for that email address.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many reset requests. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Unable to send the reset link. Check your connection and try again.';
    default:
      return 'Unable to send a password reset link. Please try again.';
  }
};

const KNOWN_ROLES = new Set([
  'admin', 'super_admin', 'faculty', 'student', 'hod', 'principal',
  'warden', 'hostel_admin', 'kitchen_manager', 'store_keeper',
  'accountant', 'viewer', 'registrar', 'accounts', 'exam_cell',
  'accounts_admin', 'accounts_accountant', 'accounts_manager',
  'accounts_auditor', 'accounts_read_only',
]);

const Login: React.FC = () => {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');

  const navigate = useNavigate();
  const { setUser, setRole, setToken, setClaims, setPermissions, setContextualAccess, logout } = useAuthStore();

  const handleForgotPassword = async () => {
    setForgotError('');
    setForgotMessage('');
    const value = email.trim();
    if (!value) {
      setForgotError('Enter your email address first, then request a reset link.');
      return;
    }
    setForgotLoading(true);
    try {
      await sendPasswordResetEmail(auth, value);
      setForgotMessage('Password reset link sent. Check your inbox.');
    } catch (err: unknown) {
      if (import.meta.env.DEV) console.warn('[auth] password reset failed', err)
      setForgotError(toFriendlyResetError(err));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = (formData.get('email') as string) || '';
    const password = (formData.get('password') as string) || '';

    try {
      // DEV BYPASS — dev-server only (see App.tsx / QE-003). Statically
      // eliminated from production builds via `import.meta.env.DEV`.
      if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')) {
        let mockRole = 'admin';
        if (email.includes('faculty')) mockRole = 'faculty';
        else if (email.includes('student')) mockRole = 'student';
        else if (email.includes('hod')) mockRole = 'hod';
        else if (email.includes('principal')) mockRole = 'principal';
        else if (email.includes('super')) mockRole = 'super_admin';

        const mockUser = { uid: 'mock-user', email } as any;
        setUser(mockUser);
        setToken('mock-token');
        setRole(mockRole as any);
        setClaims({ role: mockRole });
        setPermissions([
          'tenant:view', 'tenant:create', 'tenant:update',
          'config:view', 'config:update',
          'audit:view',
          'department:view', 'department:create', 'department:update',
          'user:view', 'user:create', 'user:update', 'user:delete',
          'student:view', 'student:create', 'student:update',
          'faculty:view', 'faculty:create', 'faculty:update',
          'room:provision', 'room:lock', 'room:view',
          'course:create', 'course:view',
          'curriculum:view', 'curriculum:update',
          'session:create', 'session:view',
          'attendance:override', 'attendance:view',
          'report:view', 'report:department', 'report:institution',
          'notification:send', 'notification:view',
          'gatepass:issue',
          'perimeter:scan', 'perimeter:sync', 'perimeter:lookup', 'perimeter:manual_exit',
          'smartboard:view', 'smartboard:manage', 'smartboard:dispatch',
          'leave:approve', 'leave:view',
        ]);

        if (mockRole === 'faculty') navigate('/dashboard/faculty');
        else if (mockRole === 'student') navigate('/dashboard/student');
        else if (mockRole === 'hod') navigate('/dashboard/hod');
        else if (mockRole === 'principal') navigate('/dashboard/oversight');
        else if (mockRole === 'super_admin') navigate('/dashboard/infrastructure');
        else navigate('/dashboard/academic');

        setLoading(false);
        return;
      }

      // Step 1: Authenticate with Firebase Auth
      const { user: fbUser } = await signInWithEmailAndPassword(auth, email, password);

      // Step 2: Get Firebase ID token
      const idToken = await fbUser.getIdToken(true);

      // Step 3: Fetch role from backend
      // Use a raw axios call to bypass the 401 interceptor in apiClient
      let backendRole = '';
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: idToken }),
          signal: AbortSignal.timeout(10000), // QE-021: bounded bootstrap
        });

        if (response.ok) {
          const data = await response.json();
          backendRole = data.role || '';
        } else {
          // Backend returned error — try Firebase custom claims as fallback
          const tokenResult = await fbUser.getIdTokenResult(true);
          backendRole = (tokenResult.claims?.role as string) || '';
        }
      } catch (error) {
        // Network error — try Firebase custom claims as fallback
        if (import.meta.env.DEV) console.warn('[auth] role lookup failed', error)
        const tokenResult = await fbUser.getIdTokenResult(true);
        backendRole = (tokenResult.claims?.role as string) || '';
      }

      // Step 4: Synchronize local state (the effective persona is applied below)
      await resetQueryCache();
      setUser(fbUser);
      setToken(idToken);
      setRole(backendRole as UserRoleValue);
      setClaims({ role: backendRole });

      // Step 5b: Fetch granular permissions
      try {
        const permRes = await fetch(`${API_BASE_URL}/api/v1/auth/permissions`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
          signal: AbortSignal.timeout(10000), // QE-021
        });
        if (permRes.ok) {
          const permData = await permRes.json();
          setPermissions(permData.permissions || []);
        } else if (permRes.status === 404 && (backendRole === 'admin' || backendRole === 'super_admin')) {
          setPermissions([
            'tenant:view', 'tenant:create', 'tenant:update',
            'config:view', 'config:update',
            'audit:view',
            'department:view', 'department:create', 'department:update',
            'user:view', 'user:create', 'user:update', 'user:delete',
            'student:view', 'student:create', 'student:update',
            'faculty:view', 'faculty:create', 'faculty:update',
            'room:provision', 'room:lock', 'room:view',
            'course:create', 'course:view',
            'curriculum:view', 'curriculum:update',
            'session:create', 'session:view',
            'attendance:override', 'attendance:view',
            'report:view', 'report:department', 'report:institution',
            'notification:send', 'notification:view',
            'gatepass:issue',
            'perimeter:scan', 'perimeter:sync', 'perimeter:lookup', 'perimeter:manual_exit',
            'smartboard:view', 'smartboard:manage', 'smartboard:dispatch',
            'leave:approve', 'leave:view',
          ]);
        }
      } catch (error) {
        // Permissions fetch failed — will be retried on next token refresh
        if (import.meta.env.DEV) console.warn('[auth] permissions lookup failed', error)
      }

      // Step 5c: Contextual persona overrides the legacy users.role for the
      // Hostel/Kitchen axes. Do this before redirecting so ProtectedRoute never
      // sees a stale faculty axis and bounces the user to /403.
      let effectiveRole = backendRole;
      let effectiveAxis = mapRoleToAxis(backendRole);
      try {
        const accessRes = await fetch(`${API_BASE_URL}/api/v1/access/me`, {
          headers: { Authorization: `Bearer ${idToken}` },
          signal: AbortSignal.timeout(10000), // QE-021
        });
        if (accessRes.ok) {
          const access = await accessRes.json();
          setContextualAccess({
            persona: access.persona || null,
            hostelId: access.hostel_id || null,
            stockLocationId: access.stock_location_id || null,
            capabilities: access.capabilities || [],
          });
          const personaAxis = mapPersonaToAxis(access.persona);
          if (personaAxis) {
            effectiveRole = access.persona;
            effectiveAxis = personaAxis;
            setRole(effectiveRole as UserRoleValue);
            setClaims({ role: effectiveRole, clearance_axis: effectiveAxis });
          }
        }
      } catch (error) {
        // Best-effort here; AuthBootloader re-checks /access/me on token changes.
        if (import.meta.env.DEV) console.warn('[auth] contextual access lookup failed', error)
      }

      if (!KNOWN_ROLES.has(effectiveRole) && !KNOWN_ROLES.has(backendRole)) {
        await auth.signOut();
        logout();
        setError('Access denied. Your account has no application role assigned.');
        return;
      }

      if (backendRole === 'super_admin') navigate('/dashboard/infrastructure/platform');
      else if (effectiveAxis === 'hostel') navigate('/dashboard/hostel');
      else if (effectiveAxis === 'kitchen') navigate('/dashboard/kitchen');
      // The Accounts axis must be routed here too: falling through to the
      // academic default lands an accounts_* persona on /dashboard/academic,
      // whose guard then sees clearance_axis='accounts' and bounces to /403.
      else if (effectiveAxis === 'accounts') navigate('/dashboard/accounts');
      else if (effectiveRole === 'faculty') navigate('/dashboard/faculty');
      else if (effectiveRole === 'student') navigate('/dashboard/student');
      else if (effectiveRole === 'hod') navigate('/dashboard/hod');
      else if (effectiveRole === 'principal') navigate('/dashboard/oversight');
      else navigate('/dashboard/academic');
    } catch (err: unknown) {
      console.error('Login Error:', err);
      setError(toFriendlyLoginError(err));
      auth.signOut().catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthUI
      appName="Hostel Kitchen Management"
      onSubmitSignIn={handleLogin}
      error={error}
      loading={loading}
      email={email}
      onEmailChange={setEmail}
      onForgotPassword={() => { void handleForgotPassword() }}
      forgotLoading={forgotLoading}
      forgotMessage={forgotMessage}
      forgotError={forgotError}
    />
  );
};

export default Login;
