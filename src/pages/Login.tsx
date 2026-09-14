import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { resetQueryCache } from '../config/queryClient';
import { AuthUI } from '@/components/ui/auth-ui';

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
      if (import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')) {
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
        const response = await fetch(`/api/v1/auth/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: idToken }),
        });

        if (response.ok) {
          const data = await response.json();
          backendRole = data.role || '';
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

      // Step 4: Gate on known roles
      if (!['admin', 'super_admin', 'faculty', 'student', 'hod', 'principal'].includes(backendRole)) {
        await auth.signOut();
        setError('Access denied. Unknown role.');
        return;
      }

      // Step 5: Synchronize local state
      await resetQueryCache();
      setUser(fbUser);
      setToken(idToken);
      setRole(backendRole as 'admin' | 'super_admin' | 'faculty' | 'student' | 'hod' | 'principal');
      setClaims({ role: backendRole });

      // Step 5b: Fetch granular permissions
      try {
        const permRes = await fetch(`/api/v1/auth/permissions`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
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
      } catch {
        // Permissions fetch failed — will be retried on next token refresh
      }

      // Step 6: Redirect based on role
      if (backendRole === 'faculty') navigate('/dashboard/faculty');
      else if (backendRole === 'student') navigate('/dashboard/student');
      else if (backendRole === 'hod') navigate('/dashboard/hod');
      else if (backendRole === 'principal') navigate('/dashboard/oversight');
      else navigate('/dashboard/academic');
    } catch (err: unknown) {
      console.error('Login Error:', err);
      const message = err instanceof Error ? err.message : 'Authentication failed';
      setError(message);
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
