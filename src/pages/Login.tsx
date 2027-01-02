import { useState } from 'react';
import { signInWithEmailAndPassword } from '@firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, type UserRole } from '../store/authStore';
import { resetQueryCache } from '../config/queryClient';
import { broadcastAuthEvent } from '../config/authSync';
import { hasAdminConsoleRead, isExamBranch } from '@shared/lib/rbac';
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

const Login: React.FC = () => {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { setUser, setRole, setToken, setClaims, setPermissions } = useAuthStore();

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = (formData.get('email') as string) || '';
    const password = (formData.get('password') as string) || '';

    try {
      // DEV BYPASS
      if (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')) {
        let mockRole = 'admin';
        const isExamMock = email.includes('exam');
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
        setPermissions(isExamMock ? [
          'exam:template_manage', 'exam:paper_manage', 'exam:paper_assign',
          'exam:paper_review', 'exam:paper_contribute',
        ] : [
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
          'admission:submit', 'admission:fee', 'admission:approve', 'admission:enrol',
          'fee:view', 'fee:manage', 'fee:collect',
        ]);

        if (mockRole === 'faculty') navigate('/dashboard/faculty');
        else if (mockRole === 'student') navigate('/dashboard/student');
        else if (mockRole === 'hod') navigate('/dashboard/hod');
        else if (mockRole === 'principal') navigate('/dashboard/oversight');
        else if (mockRole === 'super_admin') navigate('/platform/id-cards');
        else if (isExamMock) navigate('/dashboard/examinations');
        else navigate('/dashboard/academic');

        setLoading(false);
        return;
      }

      // A fresh sign-in attempt supersedes any earlier explicit sign-out:
      // clear the marker BEFORE Firebase fires onIdTokenChanged, or the
      // bootloader would immediately sign this new session back out.
      sessionStorage.removeItem('ia_explicit_logout');

      // Step 1: Authenticate with Firebase Auth
      const { user: fbUser } = await signInWithEmailAndPassword(auth, email, password);

      // Step 2: Get Firebase ID token
      const idToken = await fbUser.getIdToken(true);

      // Step 3: Fetch role from backend
      // Use a raw axios call to bypass the 401 interceptor in apiClient
      let backendRole = '';
      let backendAxis = '';
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/auth/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: idToken }),
        });

        if (response.ok) {
          const data = await response.json();
          backendRole = data.role || '';
          backendAxis = data.axis || '';
        } else {
          // Backend returned error — try Firebase custom claims as fallback
          const tokenResult = await fbUser.getIdTokenResult(true);
          backendRole = (tokenResult.claims?.role as string) || '';
        }
      } catch {
        // Network error — try Firebase custom claims as fallback
        const tokenResult = await fbUser.getIdTokenResult(true);
        backendRole = (tokenResult.claims?.role as string) || '';
      }

      // Platform operators are not in the school users table, so /auth/status
      // has no role for them. Ask the platform API before rejecting the login.
      if (!backendRole) {
        try {
          const res = await fetch(`/api/v1/platform/me`, {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (res.ok) {
            const data = await res.json();
            backendRole = data.role || '';
          }
        } catch {
          // Not a platform operator — role stays empty.
        }
      }

      // Org-tier members are not in the school users table either; /me/context
      // is the authoritative source of organization membership and org_role.
      if (!backendRole) {
        try {
          const res = await fetch(`${API_BASE_URL}/api/v1/me/context`, {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (res.ok) {
            backendRole = (await res.json())?.organization?.org_role || '';
          }
        } catch {
          // Not an org member — role stays empty.
        }
      }

      // UI-036: role names are tenant-defined. There is no hardcoded
      // "known roles" list; the backend already decided this account is valid.
      if (!backendRole) {
        await auth.signOut();
        setError('Access denied. No application role for this account.');
        return;
      }

      // Step 5: Synchronize local state
      sessionStorage.removeItem('ia_explicit_logout');
      // Clear stale explicit-logout markers in other tabs so Firebase's
      // cross-tab auth sync does not sign this fresh session back out.
      broadcastAuthEvent('signed-in');
      await resetQueryCache();
      setUser(fbUser);
      setToken(idToken);
      setRole(backendRole as UserRole);
      setClaims({ role: backendRole });

      // Step 5b: Fetch granular permissions (authoritative, resolved set)
      let resolvedPermissions: string[] = [];
      try {
        const permRes = await fetch(`${API_BASE_URL}/api/v1/auth/permissions`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (permRes.ok) {
          const permData = await permRes.json();
          resolvedPermissions = permData.permissions || [];
          setPermissions(resolvedPermissions);
        }
        // No legacy "admin gets everything" fallback: the resolved set from the
        // backend is the only authorization source.
      } catch {
        // Permissions fetch failed — will be retried on next token refresh
      }

      // Step 5c: Exchange the ID token for the httpOnly session cookie
      // (best effort — in-memory Bearer remains the fallback credential).
      try {
        await fetch(`${API_BASE_URL}/api/v1/auth/session`, {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-IA-Session': '1' },
          body: JSON.stringify({ id_token: idToken }),
        })
      } catch { /* cookie will be set by the bootloader on next token event */ }

      // Org-tier members (chairman / org admin / finance viewer) have no
      // institution axis: land directly on the group overview (G-16).
      let orgRole = '';
      try {
        const ctxRes = await fetch(`${API_BASE_URL}/api/v1/me/context`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (ctxRes.ok) orgRole = (await ctxRes.json())?.organization?.org_role || '';
      } catch { /* fall through to institution routing */ }
      if (orgRole) {
        navigate('/org/overview');
        return;
      }

      // UI-036: the server-provided axis and resolved permissions decide the
      // destination. Institution-defined roles are not compared to a fixed list.
      const axisRoutes: Record<string, string> = {
        infra: '/dashboard/infrastructure',
        faculty: '/dashboard/faculty',
        student: '/dashboard/student',
        hod: '/dashboard/hod',
        oversight: '/dashboard/oversight',
        operational: '/dashboard/academic',
        board: '/dashboard/academic',
        academic: '/dashboard/academic',
        admin: '/dashboard/academic',
      };
      if (backendAxis === 'platform' || backendRole === 'super_admin') {
        navigate('/dashboard/infrastructure/platform');
      } else if (isExamBranch(resolvedPermissions) && !hasAdminConsoleRead(resolvedPermissions)) {
        navigate('/dashboard/examinations');
      } else {
        navigate(axisRoutes[backendAxis] || axisRoutes[backendRole] || '/dashboard/academic');
      }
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
      onSubmitSignIn={handleLogin}
      error={error}
      loading={loading}
    />
  );
};

export default Login;
