import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Alert,
  CircularProgress,
  InputAdornment,
  IconButton,
  useTheme
} from '@mui/material';
import { Mail, Lock, Eye, EyeOff, LogIn } from 'lucide-react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../config/firebase';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { doc, getDoc } from 'firebase/firestore';

const Login: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const theme = useTheme();
  const navigate = useNavigate();
  const { setUser, setRole, setToken } = useAuthStore();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Step 1: Authenticate with Firebase
      const { user: fbUser } = await signInWithEmailAndPassword(auth, email, password);
      
      // Step 2: Fetch actual role from Firestore (Single Point of Truth)
      // Standardizing on Email as Document ID for institutional records
      const userDoc = await getDoc(doc(db, 'users', fbUser.email || ''));
      
      if (!userDoc.exists()) {
        await auth.signOut();
        setError('User record not found in registry.');
        return;
      }

      const userData = userDoc.data();
      const backendRole = userData?.role || '';

      // Step 3: Gate on admin / super_admin role
      if (backendRole !== 'admin' && backendRole !== 'super_admin') {
        await auth.signOut();
        setError('Access denied. Administrator privileges required.');
        return;
      }

      // Step 4: Synchronize local state
      const idToken = await fbUser.getIdToken();
      setUser(fbUser);
      setToken(idToken);
      setRole(backendRole);
      navigate('/');
    } catch (err: any) {
      console.error('Login Error:', err);
      // Show the backend's human-readable message when available
      setError(err?.message || 'Authentication failed');
      // Make sure we sign out of Firebase if the backend rejected us
      auth.signOut().catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{
      height: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      bgcolor: theme.palette.background.default,
      backgroundImage: 'radial-gradient(circle at 2px 2px, #e0e0e0 1px, transparent 0)',
      backgroundSize: '40px 40px',
    }}>
      <Card sx={{ maxWidth: 400, width: '90%', borderRadius: 4, boxShadow: theme.shadows[10] }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Typography variant="h4" sx={{ fontWeight: 800, color: theme.palette.primary.main, mb: 1 }}>
              IntelliAttend
            </Typography>
            <Typography variant="body2" color="text.secondary">
              College Administration Portal
            </Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}

          <form onSubmit={handleLogin}>
            <TextField
              fullWidth
              label="Admin Email"
              variant="outlined"
              margin="normal"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Mail size={20} />
                  </InputAdornment>
                ),
              }}
            />
            <TextField
              fullWidth
              label="Password"
              type={showPassword ? 'text' : 'password'}
              variant="outlined"
              margin="normal"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Lock size={20} />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton onClick={() => setShowPassword(!showPassword)} edge="end">
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <Button
              fullWidth
              variant="contained"
              size="large"
              type="submit"
              disabled={loading}
              sx={{ mt: 4, py: 1.5, borderRadius: 3 }}
              startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <LogIn size={20} />}
            >
              {loading ? 'Authenticating...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Login;
