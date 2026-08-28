import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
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
          'dashboard:view', 'student:view', 'student:create', 'student:update',
          'faculty:view', 'faculty:create', 'faculty:update',
          'session:view', 'session:create', 'session:end',
          'attendance:view', 'attendance:mark', 'attendance:override',
          'notification:view', 'notification:create',
          'smartboard:view', 'smartboard:control',
          'settings:view', 'settings:update',
          'report:view', 'report:export',
          'leave:view', 'leave:approve',
          'resource:view', 'resource:create', 'resource:delete',
          'timetable:view', 'timetable:manage',
          'user:view', 'user:create', 'user:update', 'user:delete',
          'department:view', 'department:create', 'department:update',
          'room:view', 'room:create', 'room:update',
          'role:assign',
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
        const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/v1/auth/status`, {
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
      setUser(fbUser);
      setToken(idToken);
      setRole(backendRole as 'admin' | 'super_admin' | 'faculty' | 'student' | 'hod' | 'principal');
      setClaims({ role: backendRole });

      // Step 5b: Fetch granular permissions
      try {
        const permRes = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/v1/auth/permissions`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (permRes.ok) {
          const permData = await permRes.json();
          setPermissions(permData.permissions || []);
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
