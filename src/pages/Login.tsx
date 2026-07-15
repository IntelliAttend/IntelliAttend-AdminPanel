import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { AuthUI } from '@/components/ui/auth-ui';

const Login: React.FC = () => {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { setUser, setRole, setToken } = useAuthStore();

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = (formData.get('email') as string) || '';
    const password = (formData.get('password') as string) || '';

    try {
      // Step 1: Authenticate with Firebase Auth
      const { user: fbUser } = await signInWithEmailAndPassword(auth, email, password);

      // Step 2: Read role from Firebase ID token custom claims (set by backend)
      const tokenResult = await fbUser.getIdTokenResult(true);
      const backendRole = (tokenResult.claims?.role as string) || '';

      // Step 3: Gate on known roles
      if (!['admin', 'super_admin', 'faculty', 'student', 'hod', 'principal'].includes(backendRole)) {
        await auth.signOut();
        setError('Access denied. Unknown role.');
        return;
      }

      // Step 4: Synchronize local state
      setUser(fbUser);
      setToken(tokenResult.token);
      setRole(backendRole as 'admin' | 'super_admin' | 'faculty' | 'student' | 'hod' | 'principal');

      // Step 5: Redirect based on role
      if (backendRole === 'faculty') navigate('/dashboard/faculty');
      else if (backendRole === 'student') navigate('/dashboard/student');
      else if (backendRole === 'hod') navigate('/dashboard/hod');
      else if (backendRole === 'principal') navigate('/dashboard/oversight');
      else navigate('/');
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
