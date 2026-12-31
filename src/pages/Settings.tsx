import React, { useState, useEffect, useRef } from 'react'
import {
  Box, Typography, Card, Button, Alert, Switch,
  Divider, Stack, Tabs, Tab, alpha, useTheme, Slider, Chip, Avatar,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, MenuItem, Select,
} from '@mui/material'
import {
  Save, Mail, Smartphone, RefreshCw,
  HardDriveUpload, Cloud, Check, Camera, Trash2,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import { useTabParam } from '@shared/hooks/useTabParam'
import { useThemeMode } from '@shared/theme/ThemeContext'
import { useAuthStore } from '@store/authStore'
import { useEffectiveAxis } from '@hooks/useMeContext'
import { useInstitutionSettings, useUpdateInstitutionSettings } from '@hooks/useApi'
import { useStudentProfile } from '@features/student-self/hooks/useStudent'
import { useFacultyProfile } from '@features/faculty-self/hooks/useFaculty'
import { normaliseApiError } from '@shared/lib/apiError'
import { ADMISSION_LOCK_AREAS, parseAdmissionLocks } from '@features/admissions/locks'

const Settings: React.FC = () => {
  const theme = useTheme()
  const { mode, toggleTheme } = useThemeMode()
  const isDark = mode === 'dark'
  const { user, avatarUrl, setAvatarUrl } = useAuthStore()
  const currentAxis = useEffectiveAxis()
  const isStudent = currentAxis === 'student'
  const isFaculty = currentAxis === 'faculty'
  const { data: studentProfile } = useStudentProfile()
  const { data: facultyProfile } = useFacultyProfile()

  const facultyName = facultyProfile?.profile?.name || facultyProfile?.name || facultyProfile?.full_name || undefined
  const facultyEmail = facultyProfile?.profile?.email || facultyProfile?.email || undefined
  const facultyDept = facultyProfile?.profile?.department || facultyProfile?.department || undefined
  const facultyDesignation = facultyProfile?.profile?.designation || facultyProfile?.designation || undefined

  const { data: settingsSnapshot } = useInstitutionSettings()
  const serverSettings = settingsSnapshot?.values
  const lockedKeys = settingsSnapshot?.locked_keys ?? []
  const isLocked = (key: string) => lockedKeys.includes(key)
  const updateSettingsMutation = useUpdateInstitutionSettings()
  const ALLOWED_SETTINGS = [
    'admission_number_prefix', 'receipt_number_prefix', 'fiscal_year_start_month',
    'archetype', 'student_email_domain', 'working_days',
    'label_department', 'label_program', 'label_section', 'label_term',
    'admission_edit_locks',
  ] as const
  const LABEL_KEYS = new Set(['label_department', 'label_program', 'label_section', 'label_term'])
  const isDirty = useRef(false)

  const [activeTab, setActiveTab] = useTabParam(0)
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
  const [saveError, setSaveError] = useState<string | null>(null)
  const [, setAvatarNotice] = useState<string | null>(null)

  useEffect(() => {
    // Window-focus refetches must never overwrite unsaved typing.
    if (serverSettings && !isDirty.current) {
      setSettings((prev: any) => ({ ...prev, ...serverSettings }))
    }
  }, [serverSettings])

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const handleChange = (field: string, value: any) => {
    isDirty.current = true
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
    setSaveError(null)
    try {
      const values: Record<string, unknown> = {}
      for (const key of ALLOWED_SETTINGS) {
        // Locked keys are refused by the server (403); never send them.
        if (isLocked(key)) continue
        const value = settings[key]
        if (value === undefined) continue
        // Empty label overrides are meaningful: they restore the preset.
        if (!LABEL_KEYS.has(key) && typeof value === 'string' && value.trim() === '') continue
        values[key] = value
      }
      await updateSettingsMutation.mutateAsync(values)
      isDirty.current = false
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    } catch (error) {
      // UI-004: a failed save must be visible. Previously only console.error
      // ran, so the spinner stopped and the user believed it had worked.
      setSaveError(normaliseApiError(error, 'Failed to save settings'))
    } finally {
      setSaving(false)
    }
  }

  const tabContent = [
    // 0: Profile & Account
    <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
      <Stack spacing={2.5}>
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Institution defaults</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap">
            <TextField size="small" label="Admission number prefix" value={settings.admission_number_prefix ?? ''} disabled={isLocked('admission_number_prefix')} onChange={e => handleChange('admission_number_prefix', e.target.value)} />
            <TextField size="small" label="Receipt number prefix" value={settings.receipt_number_prefix ?? ''} disabled={isLocked('receipt_number_prefix')} onChange={e => handleChange('receipt_number_prefix', e.target.value)} />
            <TextField size="small" type="number" label="Fiscal start month" value={settings.fiscal_year_start_month ?? 7} disabled={isLocked('fiscal_year_start_month')} onChange={e => handleChange('fiscal_year_start_month', Number(e.target.value))} />
            <Select size="small" value={settings.archetype ?? ''} onChange={e => handleChange('archetype', e.target.value)} sx={{ minWidth: 180 }}>
              <MenuItem value="">Not chosen</MenuItem>
              <MenuItem value="k12_school">K-12 School</MenuItem>
              <MenuItem value="engineering_college">Engineering College</MenuItem>
              <MenuItem value="university">University</MenuItem>
              <MenuItem value="coaching_center">Coaching Center</MenuItem>
            </Select>
            <TextField size="small" label="Student email domain" value={settings.student_email_domain ?? ''} onChange={e => handleChange('student_email_domain', e.target.value)} />
            <TextField size="small" label="Working days (comma)" value={Array.isArray(settings.working_days) ? settings.working_days.join(',') : (settings.working_days ?? '')} onChange={e => handleChange('working_days', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} />
          </Stack>
          {lockedKeys.length > 0 && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Locked after institutional handover — requires platform v2 amendment.
            </Typography>
          )}
        </Card>
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>Terminology</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Leave blank to use the archetype preset (e.g. Program / Branch, Term). Plurals are generated automatically.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap">
            <TextField size="small" label="Department label" value={settings.label_department ?? ''} onChange={e => handleChange('label_department', e.target.value)} />
            <TextField size="small" label="Program label" value={settings.label_program ?? ''} onChange={e => handleChange('label_program', e.target.value)} />
            <TextField size="small" label="Section label" value={settings.label_section ?? ''} onChange={e => handleChange('label_section', e.target.value)} />
            <TextField size="small" label="Term label" value={settings.label_term ?? ''} onChange={e => handleChange('label_term', e.target.value)} />
          </Stack>
        </Card>
        <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>Admission edit locks</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Turn on read-only for any admission card or tab. Locked areas show plain text instead of inputs, and the server refuses edits to them.
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1 }}>
            {ADMISSION_LOCK_AREAS.map((area) => (
              <Stack key={area.key} direction="row" alignItems="center" spacing={1}>
                <Switch
                  size="small"
                  checked={Boolean(parseAdmissionLocks(settings.admission_edit_locks)[area.key])}
                  onChange={(e) => handleChange('admission_edit_locks', {
                    ...parseAdmissionLocks(settings.admission_edit_locks),
                    [area.key]: e.target.checked,
                  })}
                />
                <Typography variant="body2">{area.label}</Typography>
              </Stack>
            ))}
          </Box>
        </Card>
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
                {!avatarUrl && ((user as any)?.displayName ? (user as any).displayName.split(' ').map((n: any) => n[0]).join('').slice(0, 3) : 'MSK')}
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
                  {isFaculty ? (facultyName || 'Faculty') : ((user as any)?.displayName || 'Faculty')}
                </Typography>
                <Chip
                  label={isStudent ? 'Verified Student' : 'Verified Faculty'}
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

              {isStudent && studentProfile ? (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: '0.8rem', fontWeight: 400 }}>
                  {studentProfile.enrollments?.[0]
                    ? `${studentProfile.enrollments[0].course_code} · ${studentProfile.enrollments[0].section_id} · ${studentProfile.enrollments[0].academic_year} ${studentProfile.enrollments[0].semester}`
                    : 'Student'}
                </Typography>
              ) : (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, fontSize: '0.8rem', fontWeight: 400 }}>
                  {facultyDesignation || 'Faculty'}{facultyDept ? ` · ${facultyDept}` : ''}
                </Typography>
              )}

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
          {isStudent && studentProfile ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Institutional Email
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                  {studentProfile.email}
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Student ID
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', fontFamily: 'monospace', color: brandTeal }}>
                  {studentProfile.institution_id}
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Assigned Portal Axis
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                  Student (Academic Self-Service)
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Enrolled Courses
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                  {studentProfile.enrollments?.length ?? 0} course{(studentProfile.enrollments?.length ?? 0) !== 1 ? 's' : ''}
                </Typography>
              </Box>
            </Box>
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Institutional Email
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                  {facultyEmail || user?.email || '—'}
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Faculty ID / Roll
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', fontFamily: 'monospace', color: brandTeal }}>
                  {(facultyProfile?.profile?.faculty_id || facultyProfile?.faculty_id || user?.uid || '—')}
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Department & Campus
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                  {facultyDept || '—'}
                </Typography>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.35, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Assigned Portal Axis
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
                  {(user as any)?.role?.toUpperCase() || 'FACULTY'} (Academic Self-Service)
                </Typography>
              </Box>
            </Box>
          )}
        </Card>

        {isStudent && studentProfile && studentProfile.enrollments && studentProfile.enrollments.length > 0 && (
          <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5, fontSize: '0.92rem' }}>Enrolled Courses</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2.5, fontSize: '0.74rem' }}>
              Your current course enrollments for this academic period.
            </Typography>
            <Table size="small">
              <TableHead sx={{ bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc' }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>COURSE</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>SECTION</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>ACADEMIC YEAR</TableCell>
                  <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>SEMESTER</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {studentProfile.enrollments.map((e, i) => (
                  <TableRow key={i} sx={{ '& td': { borderColor: border, py: 1.5 } }}>
                    <TableCell sx={{ fontSize: '0.82rem', fontWeight: 500 }}>{e.course_code}</TableCell>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{e.section_id}</TableCell>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{e.academic_year}</TableCell>
                    <TableCell sx={{ fontSize: '0.82rem' }}>{e.semester}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </Stack>
    </motion.div>,

    // 1: Alerts & Rules (faculty/admin only)
    ...(!isStudent ? [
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

      // 2: Integrations (faculty/admin only)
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
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Integration access is configured by your platform administrator.</Typography>
              </Box>
            </Box>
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
    ] : []),

    // Holidays (admin only)
    // Appearance (shared, index adjusts based on role)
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
    </motion.div>,
  ]

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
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
      </Reveal>

      {/* Save failure — UI-004 */}
      {saveError && (
        <Alert severity="error" sx={{ borderRadius: 2, fontSize: '0.82rem', mb: 2 }} action={
          <Button color="inherit" size="small" onClick={handleSave}>Retry</Button>
        }>
          {saveError}
        </Alert>
      )}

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
      <Reveal as="div" delay={0.12} y={9}>
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ px: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
          <Tabs
            value={activeTab}
            onChange={(_, v) => setActiveTab(v)}
            TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
            sx={{ minHeight: 38 }}
          >
            <Tab label="Profile & Account" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, mr: 1.5, color: activeTab === 0 ? `${brandTeal} !important` : 'text.secondary' }} />
            {!isStudent && <Tab label="Alert Thresholds" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, mr: 1.5, color: activeTab === 1 ? `${brandTeal} !important` : 'text.secondary' }} />}
            {!isStudent && <Tab label="Integrations" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, mr: 1.5, color: activeTab === 2 ? `${brandTeal} !important` : 'text.secondary' }} />}
            <Tab label="Appearance" sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 500, textTransform: 'none', px: 1, color: activeTab === (isStudent ? 1 : 3) ? `${brandTeal} !important` : 'text.secondary' }} />
          </Tabs>
        </Box>

        <Box sx={{ p: 2.5 }}>
          <AnimatePresence mode="wait">
            {tabContent[activeTab]}
          </AnimatePresence>
        </Box>
      </Card>
      </Reveal>
    </Box>
  )
}

export default Settings
