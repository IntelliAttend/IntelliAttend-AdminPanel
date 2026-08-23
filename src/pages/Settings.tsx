import React, { useState, useEffect } from 'react'
import {
  Box, Typography, Card, Button, Alert, Switch,
  Divider, Stack, Tabs, Tab, alpha, useTheme, Slider, Chip, Avatar, IconButton, Tooltip,
  CircularProgress
} from '@mui/material'
import {
  Save, BellRing, Mail, Smartphone, RefreshCw,
  HardDriveUpload, Cloud, Check, Camera, Trash2, Upload
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useThemeMode } from '@shared/theme/ThemeContext'
import { useAuthStore } from '@store/authStore'
import { useSettings, useUpdateSettings } from '@hooks/useApi'

const Settings: React.FC = () => {
  const theme = useTheme()
  const { mode, toggleTheme } = useThemeMode()
  const isDark = mode === 'dark'
  const { user, avatarUrl, setAvatarUrl } = useAuthStore()

  const { data: serverSettings, isLoading } = useSettings()
  const updateSettingsMutation = useUpdateSettings()

  const [activeTab, setActiveTab] = useState(0)
  const [settings, setSettings] = useState<any>({
    lockout_hours: 48,
    defaulter_threshold: 75,
    consecutive_absences_alert: 3,
    email_alerts: true,
    sms_alerts: false,
    auto_backup: true,
    lms_sync: true,
  })

  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [avatarNotice, setAvatarNotice] = useState<string | null>(null)

  useEffect(() => {
    if (serverSettings) {
      setSettings((prev: any) => ({ ...prev, ...serverSettings }))
    }
  }, [serverSettings])

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const handleChange = (field: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, [field]: value }))
  }

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setAvatarNotice('File size must be under 2MB')
        return
      }
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result as string
        setAvatarUrl(result)
        setAvatarNotice('Profile picture updated!')
        setTimeout(() => setAvatarNotice(null), 3000)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveAvatar = () => {
    setAvatarUrl(null)
    setAvatarNotice('Profile picture removed. Showing initials.')
    setTimeout(() => setAvatarNotice(null), 3000)
  }

  const handleSave = async () => {
    setSaving(true)
    setSuccess(false)
    try {
      await updateSettingsMutation.mutateAsync(settings)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (error) {
      console.error('Failed to save settings:', error)
    } finally {
      setSaving(false)
    }
  }

  const tabContent = [
    // 0: Profile & Account
    <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <Stack spacing={2.5}>
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, flexDirection: { xs: 'column', sm: 'row' }, gap: 2.5, mb: 3 }}>
            {/* Avatar with Upload Trigger */}
            <Box sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
              <Avatar
                src={avatarUrl || undefined}
                sx={{
                  width: 64,
                  height: 64,
                  bgcolor: alpha(brandTeal, 0.12),
                  color: brandTeal,
                  border: `2px solid ${brandTeal}`,
                  fontWeight: 600,
                  fontSize: '1.2rem',
                }}
              >
                {!avatarUrl && (user?.name ? user.name.split(' ').map(n => n[0]).join('').slice(0, 3) : 'MSK')}
              </Avatar>

              <label htmlFor="avatar-file-input" style={{ position: 'absolute', bottom: -4, right: -4, cursor: 'pointer' }}>
                <input
                  id="avatar-file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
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

            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem', color: 'text.primary' }}>
                  {user?.name || 'Dr. M. Sai Krishna'}
                </Typography>
                <Chip
                  label="Verified Faculty"
                  size="small"
                  icon={<Check size={12} />}
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    bgcolor: alpha('#10b981', 0.12),
                    color: '#10b981',
                    border: 'none',
                    '& .MuiChip-icon': { color: '#10b981' }
                  }}
                />
              </Box>

              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: '0.8rem', fontWeight: 400 }}>
                Associate Professor · Department of Computer Science & Engineering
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

          <Divider sx={{ mb: 2.5, borderColor: border }} />

          {/* Key-Value Details Grid */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Institutional Email
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                {user?.email || 'm_sai_krishna@mrcet.ac.in'}
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Faculty ID / Roll
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', fontFamily: 'monospace', color: brandTeal }}>
                FAC-CSE-2024-042
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Department & Campus
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                Computer Science & Engg · MRCET Hyderabad
              </Typography>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Assigned Portal Axis
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                {user?.role?.toUpperCase() || 'FACULTY'} (Academic Self-Service)
              </Typography>
            </Box>
          </Box>
        </Card>
      </Stack>
    </motion.div>,

    // 1: Alerts & Rules
    <motion.div key="alerts" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <Stack spacing={2.5}>
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5, fontSize: '0.92rem' }}>Attendance Thresholds & Triggers</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 3, fontSize: '0.74rem' }}>
            Configure automatic threshold flagging for enrolled students across your courses.
          </Typography>

          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Critical Defaulter Threshold</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: brandTeal, fontSize: '0.82rem' }}>{settings.defaulter_threshold}%</Typography>
            </Box>
            <Slider
              value={settings.defaulter_threshold}
              onChange={(_, v) => handleChange('defaulter_threshold', v)}
              min={50} max={90} step={5}
              sx={{ color: brandTeal }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
              Students below this percentage will be highlighted with red badges on attendance rosters.
            </Typography>
          </Box>

          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Consecutive Absences Alert</Typography>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: brandTeal, fontSize: '0.82rem' }}>{settings.consecutive_absences_alert} Consecutive Classes</Typography>
            </Box>
            <Slider
              value={settings.consecutive_absences_alert}
              onChange={(_, v) => handleChange('consecutive_absences_alert', v)}
              min={2} max={8} step={1}
              sx={{ color: brandTeal }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
              Automatically dispatch student warning notifications after consecutive unattended lectures.
            </Typography>
          </Box>
        </Card>

        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5, fontSize: '0.92rem' }}>Notification Gateways</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2, fontSize: '0.74rem' }}>
            Control delivery channels for system-generated alerts and daily digest memos.
          </Typography>

          <Stack spacing={1.5}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Mail size={16} color={theme.palette.text.secondary} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Email Digest & Alerts</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Send daily session summary digests and warning copies.</Typography>
                </Box>
              </Box>
              <Switch checked={settings.email_alerts} onChange={(e) => handleChange('email_alerts', e.target.checked)} sx={{ '& .Mui-checked': { color: `${brandTeal} !important` }, '& .Mui-checked + .MuiSwitch-track': { backgroundColor: `${brandTeal} !important` } }} />
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Smartphone size={16} color={theme.palette.text.secondary} />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Mobile App Push Notifications</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Real-time alerts for leave approvals and timetable changes.</Typography>
                </Box>
              </Box>
              <Switch checked={settings.sms_alerts} onChange={(e) => handleChange('sms_alerts', e.target.checked)} sx={{ '& .Mui-checked': { color: `${brandTeal} !important` }, '& .Mui-checked + .MuiSwitch-track': { backgroundColor: `${brandTeal} !important` } }} />
            </Box>
          </Stack>
        </Card>
      </Stack>
    </motion.div>,

    // 2: Integrations
    <motion.div key="data" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5, fontSize: '0.92rem' }}>Systems Integration & Data Sync</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5, fontSize: '0.74rem' }}>
          Connection status to institutional LMS, ERP student databases, and automatic backups.
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: `1px solid ${border}`, borderRadius: 2, bgcolor: headerBg, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: alpha('#10b981', 0.1), color: '#10b981' }}>
              <Cloud size={18} />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>University LMS & Moodle Sync</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Status: Connected · Last synchronized 14 mins ago</Typography>
            </Box>
          </Box>
          <Button variant="outlined" size="small" startIcon={<RefreshCw size={12} />} sx={{ borderRadius: 1.5, fontSize: '0.72rem', fontWeight: 500, borderColor: border, color: brandTeal }}>
            Sync Now
          </Button>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, border: `1px solid ${border}`, borderRadius: 2, bgcolor: headerBg }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
              <HardDriveUpload size={18} />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Automated Cloud Backups</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Daily incremental sync for attendance rosters and syllabus notes.</Typography>
            </Box>
          </Box>
          <Switch checked={settings.auto_backup} onChange={(e) => handleChange('auto_backup', e.target.checked)} sx={{ '& .Mui-checked': { color: `${brandTeal} !important` }, '& .Mui-checked + .MuiSwitch-track': { backgroundColor: `${brandTeal} !important` } }} />
        </Box>
      </Card>
    </motion.div>,

    // 3: Appearance
    <motion.div key="appearance" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5, fontSize: '0.92rem' }}>Interface Theme</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5, fontSize: '0.74rem' }}>
          Choose your preferred interface appearance for the dashboard.
        </Typography>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, bgcolor: headerBg, borderRadius: 2, border: `1px solid ${border}` }}>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Global Color Mode</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Currently using {isDark ? 'OLED Dark Mode' : 'Light Clean Mode'}</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff', borderRadius: 1.5, border: `1px solid ${border}` }}>
            <Button
              size="small"
              variant={!isDark ? 'contained' : 'text'}
              onClick={() => { if (isDark) toggleTheme() }}
              sx={{
                borderRadius: 1,
                fontWeight: 500,
                fontSize: '0.75rem',
                minWidth: 70,
                py: 0.35,
                bgcolor: !isDark ? brandTeal : 'transparent',
                color: !isDark ? '#fff' : 'text.secondary'
              }}
            >
              Light
            </Button>
            <Button
              size="small"
              variant={isDark ? 'contained' : 'text'}
              onClick={() => { if (!isDark) toggleTheme() }}
              sx={{
                borderRadius: 1,
                fontWeight: 500,
                fontSize: '0.75rem',
                minWidth: 70,
                py: 0.35,
                bgcolor: isDark ? brandTeal : 'transparent',
                color: isDark ? '#fff' : 'text.secondary'
              }}
            >
              Dark
            </Button>
          </Box>
        </Box>
      </Card>
    </motion.div>
  ]

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            System & Account Settings
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Manage your account preferences, threshold rules, and interface appearance.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="small"
          startIcon={saving ? <RefreshCw className="animate-spin" size={13} /> : <Save size={13} />}
          onClick={handleSave}
          disabled={saving}
          sx={{
            borderRadius: 2,
            fontWeight: 500,
            fontSize: '0.78rem',
            px: 2.25,
            py: 0.75,
            bgcolor: brandTeal,
            '&:hover': { bgcolor: '#0f766e' }
          }}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </Box>

      {/* Success Alert */}
      <AnimatePresence>
        {success && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Alert severity="success" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
              Configuration preferences updated and applied successfully.
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Tab Navigation ───────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ px: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
          <Tabs
            value={activeTab}
            onChange={(_, v) => setActiveTab(v)}
            TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
            sx={{ minHeight: 38 }}
          >
            <Tab label="Profile & Account" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, mr: 1.5, color: activeTab === 0 ? `${brandTeal} !important` : 'text.secondary' }} />
            <Tab label="Alert Thresholds" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, mr: 1.5, color: activeTab === 1 ? `${brandTeal} !important` : 'text.secondary' }} />
            <Tab label="Integrations" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, mr: 1.5, color: activeTab === 2 ? `${brandTeal} !important` : 'text.secondary' }} />
            <Tab label="Appearance" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, color: activeTab === 3 ? `${brandTeal} !important` : 'text.secondary' }} />
          </Tabs>
        </Box>

        <Box sx={{ p: 2.5 }}>
          <AnimatePresence mode="wait">
            {tabContent[activeTab]}
          </AnimatePresence>
        </Box>
      </Card>
    </Box>
  )
}

export default Settings
