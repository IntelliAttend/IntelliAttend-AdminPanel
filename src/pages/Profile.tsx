import React, { useMemo } from 'react';
import { Box, Typography, Card, Avatar, Chip, Stack, Button, Divider, useTheme } from '@mui/material';
import { User, Shield, Mail, Key, LogOut, ArrowLeft, Clock, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@features/auth/store/authStore';
import { auth } from '@shared/lib/firebase';

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const { user, role, token, claims, logout } = useAuthStore();

  const handleLogout = async () => {
    logout();
    try {
      await auth.signOut();
    } catch (err) {
      console.error('Logout error', err);
    }
    navigate('/login');
  };

  const roleLabels: Record<string, string> = {
    higher_auth: 'Higher Authority',
    super_admin: 'Super Admin (Infrastructure)',
    admin: 'Academic Administrator',
    faculty: 'Faculty Member',
    student: 'Student',
  };

  // Decode JWT token issue/expiry if available
  const tokenMetadata = useMemo(() => {
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return {
        issuedAt: new Date(payload.iat * 1000).toLocaleString(),
        expiresAt: new Date(payload.exp * 1000).toLocaleString(),
        issuer: payload.iss,
      };
    } catch {
      return null;
    }
  }, [token]);

  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto', py: 2 }}>
      {/* Back button */}
      <Button
        variant="text"
        startIcon={<ArrowLeft size={18} />}
        onClick={() => navigate(-1)}
        sx={{ mb: 3 }}
      >
        Back to Dashboard
      </Button>

      {/* Profile Header */}
      <Card sx={{ p: 4, mb: 4, position: 'relative', overflow: 'hidden' }}>
        <Box sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: '30%',
          height: '100%',
          background: `linear-gradient(135deg, ${theme.palette.primary.main}00 0%, ${theme.palette.primary.main}1A 100%)`,
          zIndex: 0,
          pointerEvents: 'none'
        }} />
        
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={4} alignItems="center" sx={{ position: 'relative', zIndex: 1 }}>
          <Avatar 
            sx={{ 
              width: 100, 
              height: 100, 
              bgcolor: theme.palette.primary.main, 
              fontSize: 36,
              fontWeight: 800,
              boxShadow: `0 8px 16px ${theme.palette.primary.main}26`
            }}
          >
            {user?.email?.[0].toUpperCase() || 'U'}
          </Avatar>

          <Box sx={{ flexGrow: 1, textAlign: { xs: 'center', sm: 'left' } }}>
            <Typography variant="h4" sx={{ fontWeight: 800, mb: 1 }}>
              {user?.displayName || 'Administrator'}
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
              <Mail size={18} /> {user?.email}
            </Typography>
            <Stack direction="row" spacing={1} justifyContent={{ xs: 'center', sm: 'flex-start' }}>
              <Chip 
                icon={<Shield size={14} />} 
                label={roleLabels[role || ''] || 'User'} 
                color="primary" 
                sx={{ fontWeight: 600 }} 
              />
              <Chip 
                icon={<ShieldCheck size={14} />} 
                label={`Clearance: ${claims?.clearance_axis || 'Standard'}`} 
                color="secondary" 
                variant="outlined"
                sx={{ fontWeight: 600, textTransform: 'capitalize' }} 
              />
            </Stack>
          </Box>

          <Button 
            variant="outlined" 
            color="error" 
            startIcon={<LogOut size={18} />} 
            onClick={handleLogout}
            sx={{ flexShrink: 0, borderRadius: 2 }}
          >
            Sign Out
          </Button>
        </Stack>
      </Card>

      {/* Main Grid */}
      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        gap: 3
      }}>
        {/* Account Details */}
        <Card sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
            <User size={20} /> Account Details
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Stack spacing={2.5}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>UID</Typography>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: theme.palette.mode === 'light' ? '#F1F5F9' : '#1E293B', p: 1, borderRadius: 1, wordBreak: 'break-all' }}>
                {user?.uid}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Clearance Scope</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {claims?.clearance_scope ? JSON.stringify(claims.clearance_scope) : 'Global / Campus'}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Clearance Axis</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {claims?.clearance_axis ? String(claims.clearance_axis).toUpperCase() : 'N/A'}
              </Typography>
            </Box>
          </Stack>
        </Card>

        {/* Security & Session Details */}
        <Card sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Key size={20} /> Security & Active Token
          </Typography>
          <Divider sx={{ mb: 2 }} />
          {tokenMetadata ? (
            <Stack spacing={2.5}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Clock size={20} color={theme.palette.text.secondary} />
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Issued At</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {tokenMetadata.issuedAt}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Clock size={20} color={theme.palette.text.secondary} />
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Expires At</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {tokenMetadata.expiresAt}
                  </Typography>
                </Box>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>Token ID</Typography>
                <Typography variant="body2" sx={{ fontFamily: 'monospace', bgcolor: theme.palette.mode === 'light' ? '#F1F5F9' : '#1E293B', p: 1, borderRadius: 1, wordBreak: 'break-all', fontSize: 11, maxHeight: 100, overflowY: 'auto' }}>
                  {token}
                </Typography>
              </Box>
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary">
              No session token metadata available.
            </Typography>
          )}
        </Card>
      </Box>
    </Box>
  );
};

export default Profile;
