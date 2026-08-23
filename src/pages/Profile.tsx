import React, { useState } from 'react'
import {
  Box, Typography, Card, Avatar, Button, Divider, useTheme,
  Switch, IconButton, Chip, alpha, Snackbar, Alert, Stack
} from '@mui/material'
import {
  Mail, LogOut, ArrowLeft, Briefcase, Bell, Phone,
  Building2, Camera, Trash2, Check, ShieldCheck, UserCheck, Upload
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@store/authStore'
import { auth } from '@shared/lib/firebase'
import { motion } from 'framer-motion'

const Profile: React.FC = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { user, role, claims, logout, avatarUrl, setAvatarUrl } = useAuthStore()

  const [snack, setSnack] = useState<string | null>(null)
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [pushAlerts, setPushAlerts] = useState(true)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const handleLogout = async () => {
    logout()
    try {
      await auth.signOut()
    } catch (err) {
      console.error('Logout error', err)
    }
    navigate('/login')
  }

  const handleAvatarUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setSnack('Image size must be under 2MB')
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result as string
        setAvatarUrl(result)
        setSnack('Profile picture updated successfully!')
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveAvatar = () => {
    setAvatarUrl(null)
    setSnack('Profile picture removed. Showing initials.')
  }

  const roleLabels: Record<string, string> = {
    higher_auth: 'Higher Authority',
    super_admin: 'Super Admin (Infrastructure)',
    admin: 'Academic Administrator',
    faculty: 'Faculty Member',
    student: 'Student',
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<ArrowLeft size={14} />}
            onClick={() => navigate(-1)}
            sx={{
              borderRadius: 2,
              fontSize: '0.78rem',
              fontWeight: 500,
              borderColor: border,
              color: 'text.secondary',
              '&:hover': { borderColor: brandTeal, color: brandTeal }
            }}
          >
            Back
          </Button>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            My Account Profile
          </Typography>
        </Box>

        <Button
          variant="outlined"
          color="error"
          size="small"
          startIcon={<LogOut size={14} />}
          onClick={handleLogout}
          sx={{
            borderRadius: 2,
            fontSize: '0.78rem',
            fontWeight: 500,
            px: 2,
            borderColor: alpha('#ef4444', 0.3),
            color: '#ef4444',
            '&:hover': { bgcolor: alpha('#ef4444', 0.08), borderColor: '#ef4444' }
          }}
        >
          Sign Out
        </Button>
      </Box>

      {/* ── Profile Header Card ─────────────────────────────────────── */}
      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, gap: 3 }}>
          {/* Avatar with Camera Overlay */}
          <Box sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
            <Avatar
              src={avatarUrl || undefined}
              sx={{
                width: 72,
                height: 72,
                bgcolor: alpha(brandTeal, 0.12),
                color: brandTeal,
                border: `2px solid ${brandTeal}`,
                fontWeight: 600,
                fontSize: '1.35rem'
              }}
            >
              {!avatarUrl && (user?.displayName ? user.displayName.split(' ').map((n: string) => n[0]).join('').slice(0, 3) : user?.email?.[0].toUpperCase() || 'U')}
            </Avatar>

            <label htmlFor="profile-avatar-upload" style={{ position: 'absolute', bottom: -4, right: -4, cursor: 'pointer' }}>
              <input
                id="profile-avatar-upload"
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                style={{ display: 'none' }}
              />
              <Box
                sx={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  bgcolor: brandTeal,
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                  transition: 'transform 0.15s ease',
                  '&:hover': { transform: 'scale(1.1)' }
                }}
              >
                <Camera size={13} />
              </Box>
            </label>
          </Box>

          {/* User Info */}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap', mb: 0.5 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.15rem', color: 'text.primary' }}>
                {user?.displayName || user?.name || 'Dr. M. Sai Krishna'}
              </Typography>
              <Chip
                label="Verified SSO Identity"
                size="small"
                icon={<ShieldCheck size={13} />}
                sx={{
                  height: 22,
                  fontSize: '0.68rem',
                  fontWeight: 500,
                  bgcolor: alpha('#10b981', 0.12),
                  color: '#10b981',
                  border: 'none',
                  '& .MuiChip-icon': { color: '#10b981' }
                }}
              />
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem', fontWeight: 400, mb: 1 }}>
              {roleLabels[role || ''] || 'Faculty Member'} · Department of Computer Science & Engineering
            </Typography>

              {avatarUrl && (
                <Box sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    onClick={handleRemoveAvatar}
                    startIcon={<Trash2 size={12} />}
                    sx={{
                      p: 0,
                      minWidth: 0,
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      color: '#ef4444',
                      textTransform: 'none',
                      '&:hover': { textDecoration: 'underline', bgcolor: 'transparent' }
                    }}
                  >
                    Remove Photo
                  </Button>
                </Box>
              )}
          </Box>
        </Box>
      </Card>

      {/* ── Key Information & Clearance Grid ────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        {/* Role & Department Info */}
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Briefcase size={16} color={brandTeal} />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Academic Role & Affiliation
            </Typography>
          </Box>

          <Stack spacing={1.5}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Primary Role
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                {roleLabels[role || ''] || 'Faculty Member'}
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Clearance & Scope
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                {claims?.clearance_scope === '*' ? 'Global / Campus-Wide' : (claims?.clearance_scope || 'CSE Academic Axis')}
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Campus & Building
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                Main Campus — Tech Block 3 (Room 402)
              </Typography>
            </Box>
          </Stack>
        </Card>

        {/* Identity & Contact */}
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
            <Mail size={16} color={brandTeal} />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Institutional Contact & Security
            </Typography>
          </Box>

          <Stack spacing={1.5}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Institutional Email
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                {user?.email || 'm_sai_krishna@mrcet.ac.in'}
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Faculty ID
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', fontFamily: 'monospace', color: brandTeal }}>
                FAC-CSE-2024-042
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Authentication Provider
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                Google Workspace SSO (mrcet.ac.in)
              </Typography>
            </Box>
          </Stack>
        </Card>
      </Box>

      {/* Snackbar */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack(null)} severity="success" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snack}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default Profile
