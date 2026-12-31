import React, { useState } from 'react'
import {
  Box, Typography, Card, Avatar, Button, useTheme,
  Chip, alpha, Snackbar, Alert, Stack
} from '@mui/material'
import {
  Mail, LogOut, ArrowLeft, Briefcase,
  Camera, Trash2, ShieldCheck, KeyRound,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@store/authStore'
import { auth } from '@shared/lib/firebase'
import { displayRoleLabel, isExamRole } from '@shared/lib/displayRole'
import { useMeContext } from '@hooks/useMeContext'
import { Reveal } from '@shared/components/Reveal'
import { useFacultyProfile } from '@features/faculty-self/hooks/useFaculty'
import ResetPasswordDialog from '@features/profile/components/ResetPasswordDialog'

const Profile: React.FC = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { user, role, claims, logout, avatarUrl, setAvatarUrl } = useAuthStore()
  const storedPermissions = useAuthStore((s) => s.permissions)
  const { data: meContext } = useMeContext()
  // The server-resolved set is authoritative; the store only bridges first paint.
  const permissions = meContext?.permissions ?? storedPermissions
  const { data: facultyProfile } = useFacultyProfile()

  const [snack, setSnack] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  // A pure Examination Branch identity must read as "Exam", not "Admin": its
  // legacy role is still `admin`, so the resolved permissions decide the label.
  const examRole = isExamRole(permissions)
  const resolvedRoleLabel = displayRoleLabel(role, permissions)

  const rawName =
    (claims as any)?.name ||
    (claims as any)?.display_name ||
    (claims as any)?.full_name ||
    user?.displayName ||
    (facultyProfile as any)?.profile?.name ||
    (facultyProfile as any)?.name ||
    (facultyProfile as any)?.full_name ||
    (user?.email ? user.email.split('@')[0] : undefined)

  const profileName = rawName?.trim() || 'Not available'

  const rawEmail =
    user?.email ||
    (claims as any)?.email ||
    (facultyProfile as any)?.profile?.email ||
    (facultyProfile as any)?.email ||
    undefined

  const profileEmail = rawEmail?.trim() || 'Not available'

  const rawDept =
    (claims as any)?.department ||
    (claims as any)?.dept ||
    (facultyProfile as any)?.profile?.department ||
    (facultyProfile as any)?.department ||
    (claims?.clearance_scope && claims.clearance_scope !== '*' ? String(claims.clearance_scope) : undefined)

  const profileDept = rawDept?.trim() || undefined

  const rawDesignation =
    (claims as any)?.designation ||
    (claims as any)?.role_title ||
    (facultyProfile as any)?.profile?.designation ||
    (facultyProfile as any)?.designation

  // An Exam identity is shown as "Exam" even if a generic claim/designation
  // says otherwise; otherwise keep the person's real designation when present.
  const profileDesignation = examRole
    ? 'Exam'
    : rawDesignation?.trim() || resolvedRoleLabel

  const rawId =
    (claims as any)?.admin_id ||
    (claims as any)?.employee_id ||
    (claims as any)?.faculty_id ||
    (claims as any)?.student_id ||
    (claims as any)?.id ||
    (facultyProfile as any)?.profile?.faculty_id ||
    (facultyProfile as any)?.faculty_id ||
    (facultyProfile as any)?.profile?.id ||
    (facultyProfile as any)?.id ||
    (user as any)?.admin_id ||
    (user as any)?.faculty_id ||
    user?.uid ||
    undefined

  const profileId = rawId ? String(rawId).trim() : 'Not available'

  const isAdmin = (permissions ?? []).some((p: string) =>
    p === 'config:update' || p === 'user:manage' || p === 'role:manage'
  )
  const idLabel = examRole
    ? 'Exam ID'
    : isAdmin
      ? 'Admin ID'
      : role === 'student'
      ? 'Student ID'
      : role === 'faculty'
      ? 'Faculty ID'
      : 'Faculty / Admin ID'

  const rawCampus =
    (claims as any)?.campus ||
    (claims as any)?.campus_name ||
    (claims as any)?.institution ||
    (claims as any)?.college ||
    (facultyProfile as any)?.profile?.campus ||
    (facultyProfile as any)?.campus ||
    undefined

  const rawAffiliation =
    (claims as any)?.affiliation ||
    (claims as any)?.organization ||
    (facultyProfile as any)?.profile?.affiliation ||
    (facultyProfile as any)?.affiliation ||
    (claims?.clearance_scope === '*' ? 'Central Administration' : profileDept)

  const getCampusAffiliation = (): string => {
    if (rawCampus && rawAffiliation) {
      return `${String(rawCampus).trim()} — ${String(rawAffiliation).trim()}`
    }
    if (rawCampus) {
      return String(rawCampus).trim()
    }
    if (rawAffiliation) {
      return String(rawAffiliation).trim()
    }
    return 'Not available'
  }

  const campusAffiliation = getCampusAffiliation()

  const getInitials = (name?: string, email?: string): string => {
    if (name && name.trim() && name.trim() !== 'Not available') {
      const parts = name.trim().split(/\s+/).filter(Boolean)
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      }
      return parts[0].slice(0, 2).toUpperCase()
    }
    if (email && email.trim() && email.trim() !== 'Not available') {
      return email.trim()[0].toUpperCase()
    }
    return 'AD'
  }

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

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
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

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<KeyRound size={14} />}
            onClick={() => setResetOpen(true)}
            sx={{
              borderRadius: 2,
              fontSize: '0.78rem',
              fontWeight: 500,
              px: 2,
              borderColor: alpha(brandTeal, 0.35),
              color: brandTeal,
              '&:hover': { bgcolor: alpha(brandTeal, 0.08), borderColor: brandTeal }
            }}
          >
            Reset Password
          </Button>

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
      </Box>
      </Reveal>

      {/* ── Profile Header Card ─────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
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
              {!avatarUrl && getInitials(profileName, profileEmail)}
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
                {profileName}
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
              {profileDesignation}{profileDept ? ` · Department of ${profileDept}` : ''}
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
      </Reveal>

      {/* ── Key Information & Details Grid ─────────────────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2.5 }}>
        {/* Role & Affiliation Info */}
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
                {profileDesignation}
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Campus & Affiliation
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                {campusAffiliation}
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
                {profileEmail}
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.25, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                {idLabel}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', fontFamily: 'monospace', color: brandTeal }}>
                {profileId}
              </Typography>
            </Box>
          </Stack>
        </Card>
      </Box>
      </Reveal>

      {/* Reset Password Dialog */}
      <ResetPasswordDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onSuccess={(message) => setSnack(message)}
      />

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
