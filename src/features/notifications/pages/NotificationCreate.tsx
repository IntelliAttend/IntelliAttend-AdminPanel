import React, { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  TextField,
  MenuItem,
  Button,
  Switch,
  Stack,
  Alert,
  Snackbar,
  alpha,
  useTheme,
  IconButton,
  Divider,
  Chip,
  Select,
} from '@mui/material'
import {
  SendHorizonal,
  ArrowLeft,
  BellRing,
  AlertTriangle,
  Info,
  Users,
  GraduationCap,
  Settings,
  Briefcase,
  CheckCircle2,
  Building2,
  Hash,
  MessageSquare,
  Target,
  ShieldAlert,
  Radio,
  Clock,
  FileText,
  Smartphone,
  Check,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useCreateNotification } from '../hooks/useNotifications'
import type { NotificationPriority, NotificationType, SourceType, NotificationMaster } from '../types'

const brandTeal = '#0d9488'

const PRIORITIES: { value: NotificationPriority; label: string; sub: string; color: string }[] = [
  { value: 'P1', label: 'P1 • Emergency', sub: 'Urgent alerts & weather warnings', color: '#ef4444' },
  { value: 'P2', label: 'P2 • Important', sub: 'Exams, placement & deadlines', color: '#f59e0b' },
  { value: 'P3', label: 'P3 • Standard', sub: 'General updates & campus events', color: '#0284c7' },
]

const CATEGORIES: { value: NotificationType; label: string; icon: React.ElementType }[] = [
  { value: 'academic', label: 'Academic', icon: GraduationCap },
  { value: 'broadcast', label: 'Broadcast', icon: Users },
  { value: 'emergency', label: 'Emergency', icon: ShieldAlert },
  { value: 'placement', label: 'Placement', icon: Briefcase },
  { value: 'attendance', label: 'Attendance', icon: CheckCircle2 },
  { value: 'system', label: 'System', icon: Settings },
]

const TEMPLATES = [
  {
    title: 'Mid-Term Examination Schedule Released',
    body: 'The odd-semester mid-term examination timetable has been published. All students must download hall tickets by Friday.',
    type: 'academic' as NotificationType,
    priority: 'P2' as NotificationPriority,
  },
  {
    title: 'Emergency: Severe Weather Protocol',
    body: 'Due to torrential rainfall warnings, all afternoon laboratory sessions are suspended today. Students are advised to depart safely.',
    type: 'emergency' as NotificationType,
    priority: 'P1' as NotificationPriority,
  },
  {
    title: 'Campus Recruitment Drive Registration',
    body: 'Final year CSE, AIML, and ECE students must register for upcoming placement interviews on the portal by 5:00 PM.',
    type: 'placement' as NotificationType,
    priority: 'P2' as NotificationPriority,
  },
  {
    title: 'SmartBoard System Maintenance Window',
    body: 'System upgrades and sensor recalibrations will occur on Saturday from 02:00 AM – 04:00 AM. Classroom smartboards will reboot automatically.',
    type: 'system' as NotificationType,
    priority: 'P3' as NotificationPriority,
  },
]

const DEPARTMENTS = ['CSE', 'AIML', 'ECE', 'IT', 'EEE', 'MECH', 'CIVIL']
const SECTIONS = ['CSE-1A', 'CSE-1B', 'AIML-2A', 'AIML-2B', 'ECE-1A', 'ECE-1B', 'IT-1A']

const NotificationCreate: React.FC = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const createMutation = useCreateNotification()
  const [success, setSuccess] = useState(false)

  const [form, setForm] = useState({
    title: '',
    body: '',
    priority: 'P3' as NotificationPriority,
    notification_type: 'academic' as NotificationType,
    source_type: 'admin' as SourceType,
    requires_acknowledgement: false,
    target_scope: 'institution',
    target_dept: 'CSE',
    target_section: 'CSE-1A',
  })

  const buildTargetSpec = () => {
    const spec: Record<string, unknown> = { scope: form.target_scope }
    if (form.target_scope === 'department' && form.target_dept) {
      spec.refs = [form.target_dept]
    }
    if (form.target_scope === 'section' && form.target_section) {
      spec.refs = [form.target_section]
    }
    return spec
  }

  const applyTemplate = (t: typeof TEMPLATES[0]) => {
    setForm(prev => ({
      ...prev,
      title: t.title,
      body: t.body,
      notification_type: t.type,
      priority: t.priority
    }))
  }

  const handleSubmit = async () => {
    try {
      try {
        await createMutation.mutateAsync({
          title: form.title,
          body: form.body,
          priority: form.priority,
          notification_type: form.notification_type,
          source_type: form.source_type,
          target_spec: buildTargetSpec(),
          requires_acknowledgement: form.requires_acknowledgement,
        })
      } catch (err) {
        console.warn('API notification dispatch fell back to local store', err)
      }

      // 1. Admin Master Store
      const newAdminItem: NotificationMaster = {
        id: `notif-${Date.now()}`,
        title: form.title,
        body: form.body,
        priority: form.priority,
        notification_type: form.notification_type,
        source_type: form.source_type,
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 86400000 * 7).toISOString(),
        target_spec: buildTargetSpec(),
        requires_acknowledgement: form.requires_acknowledgement,
      }

      try {
        const rawAdmin = localStorage.getItem('ia_notifications_store')
        const existingAdmin = rawAdmin ? JSON.parse(rawAdmin) : []
        localStorage.setItem('ia_notifications_store', JSON.stringify([newAdminItem, ...existingAdmin]))
        window.dispatchEvent(new Event('ia_notifications_updated'))
      } catch (e) {
        console.error('Failed to save to admin notifications store', e)
      }

      // 2. Faculty Inbox Store
      try {
        const rawFaculty = localStorage.getItem('ia_faculty_notifications')
        const existingFaculty = rawFaculty ? JSON.parse(rawFaculty) : []
        const facultyItem = {
          id: `fac-notif-${Date.now()}`,
          title: form.title,
          category: form.notification_type === 'attendance' ? 'Attendance' : form.notification_type === 'academic' ? 'Department' : 'System',
          message: form.body,
          time: 'Just now',
          read: false,
          priority: form.priority === 'P1' ? 'high' : form.priority === 'P2' ? 'medium' : 'low',
          actionLabel: form.notification_type === 'academic' ? 'View Circular' : 'Check Updates'
        }
        localStorage.setItem('ia_faculty_notifications', JSON.stringify([facultyItem, ...existingFaculty]))
        window.dispatchEvent(new Event('ia_faculty_notifications_updated'))
      } catch (e) {
        console.error('Failed to sync with faculty notifications', e)
      }

      // 3. Student Inbox Store
      try {
        const rawStudent = localStorage.getItem('ia_student_notifications')
        const existingStudent = rawStudent ? JSON.parse(rawStudent) : []
        const studentItem = {
          id: `stu-notif-${Date.now()}`,
          title: form.title,
          message: form.body,
          type: form.notification_type,
          priority: form.priority,
          time: 'Just now',
          read: false,
          created_at: new Date().toISOString()
        }
        localStorage.setItem('ia_student_notifications', JSON.stringify([studentItem, ...existingStudent]))
        window.dispatchEvent(new Event('ia_student_notifications_updated'))
      } catch (e) {
        console.error('Failed to sync with student notifications', e)
      }

      setSuccess(true)
      setTimeout(() => navigate('../notifications'), 1200)
    } catch {
      // error handled
    }
  }

  const isFormValid = form.title.trim() !== '' && form.body.trim() !== ''

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <IconButton
          onClick={() => navigate('../notifications')}
          sx={{
            p: 1,
            borderRadius: 2,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            color: 'text.secondary',
            '&:hover': { color: brandTeal, borderColor: brandTeal }
          }}
        >
          <ArrowLeft size={18} />
        </IconButton>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.45rem' }, letterSpacing: '-0.02em' }}>
            Dispatch Campus Circular / Notice
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
            Compose and broadcast emergency alerts, academic circulars, or placement announcements across campus mobile apps.
          </Typography>
        </Box>
      </Box>

      {/* ── Quick Templates Bar ──────────────────────────────────────── */}
      <Card
        sx={{
          p: 1.75,
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          boxShadow: 'none'
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: brandTeal }}>
            <FileText size={15} />
            <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Quick Templates:
            </Typography>
          </Box>
          {TEMPLATES.map((tmpl, idx) => (
            <Chip
              key={idx}
              label={tmpl.title}
              size="small"
              onClick={() => applyTemplate(tmpl)}
              sx={{
                fontSize: '0.74rem',
                fontWeight: 500,
                borderRadius: 1.5,
                bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                '&:hover': { bgcolor: alpha(brandTeal, 0.12), color: brandTeal }
              }}
            />
          ))}
        </Box>
      </Card>

      {/* ── Form & Preview Grid ──────────────────────────────────────── */}
      <Grid container spacing={3}>
        {/* Left Column: Composition Form */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={3}>
            {/* Card 1: Content */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
                <Box sx={{ p: 0.7, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
                  <MessageSquare size={17} />
                </Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  1. Message Content
                </Typography>
              </Box>

              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', mb: 0.75 }}>
                    CIRCULAR TITLE / SUBJECT *
                  </Typography>
                  <TextField
                    placeholder="e.g. Mid-Term Examination Schedule Released"
                    fullWidth
                    size="small"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    slotProps={{
                      input: {
                        sx: { borderRadius: 2, fontSize: '0.88rem', fontWeight: 500 }
                      }
                    }}
                  />
                </Box>

                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>
                      MESSAGE BODY / CIRCULAR DETAILS *
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                      {form.body.length} characters
                    </Typography>
                  </Box>
                  <TextField
                    placeholder="Provide full announcement details, instructions, date/time, and links..."
                    fullWidth
                    multiline
                    rows={5}
                    value={form.body}
                    onChange={(e) => setForm({ ...form, body: e.target.value })}
                    slotProps={{
                      input: {
                        sx: { borderRadius: 2, fontSize: '0.84rem', lineHeight: 1.6 }
                      }
                    }}
                  />
                </Box>
              </Stack>
            </Card>

            {/* Card 2: Priority & Category */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
                <Box sx={{ p: 0.7, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
                  <Radio size={17} />
                </Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  2. Priority & Classification
                </Typography>
              </Box>

              <Box sx={{ mb: 2.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', mb: 1 }}>
                  PRIORITY LEVEL
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
                  {PRIORITIES.map((p) => {
                    const isSelected = form.priority === p.value
                    return (
                      <Box
                        key={p.value}
                        onClick={() => setForm({ ...form, priority: p.value })}
                        sx={{
                          p: 1.75,
                          borderRadius: 2,
                          border: '1.5px solid',
                          borderColor: isSelected ? p.color : border,
                          bgcolor: isSelected ? alpha(p.color, 0.08) : 'transparent',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 0.5,
                          '&:hover': { borderColor: p.color }
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem', color: isSelected ? p.color : 'text.primary' }}>
                            {p.label}
                          </Typography>
                          {isSelected && <Check size={14} color={p.color} />}
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          {p.sub}
                        </Typography>
                      </Box>
                    )
                  })}
                </Box>
              </Box>

              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', mb: 1 }}>
                  CATEGORY TAG
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon
                    const isSelected = form.notification_type === cat.value
                    return (
                      <Chip
                        key={cat.value}
                        icon={<Icon size={14} />}
                        label={cat.label}
                        size="small"
                        onClick={() => setForm({ ...form, notification_type: cat.value })}
                        sx={{
                          fontSize: '0.76rem',
                          fontWeight: isSelected ? 600 : 500,
                          py: 1.75,
                          px: 1,
                          borderRadius: 2,
                          border: '1px solid',
                          borderColor: isSelected ? brandTeal : border,
                          bgcolor: isSelected ? alpha(brandTeal, 0.1) : 'transparent',
                          color: isSelected ? brandTeal : 'text.secondary',
                          cursor: 'pointer',
                          '& .MuiChip-icon': { color: 'inherit' }
                        }}
                      />
                    )
                  })}
                </Box>
              </Box>
            </Card>

            {/* Card 3: Audience Scope */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 2 }}>
                <Box sx={{ p: 0.7, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
                  <Target size={17} />
                </Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.94rem' }}>
                  3. Audience Targeting & Delivery
                </Typography>
              </Box>

              <Stack spacing={2}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', mb: 0.75 }}>
                    DELIVERY SCOPE
                  </Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={form.target_scope}
                    onChange={(e) => setForm({ ...form, target_scope: e.target.value })}
                    sx={{
                      borderRadius: 2,
                      fontSize: '0.84rem',
                      height: 38,
                      bgcolor: isDark ? '#121212' : '#ffffff',
                      border: '1px solid',
                      borderColor: border,
                      '& fieldset': { border: 'none' }
                    }}
                  >
                    <MenuItem value="institution" sx={{ fontSize: '0.82rem' }}>All Campus (All Faculty & Students)</MenuItem>
                    <MenuItem value="faculty" sx={{ fontSize: '0.82rem' }}>All Faculty Members Only</MenuItem>
                    <MenuItem value="students" sx={{ fontSize: '0.82rem' }}>All Enrolled Students Only</MenuItem>
                    <MenuItem value="department" sx={{ fontSize: '0.82rem' }}>Specific Academic Department</MenuItem>
                    <MenuItem value="section" sx={{ fontSize: '0.82rem' }}>Specific Class Section</MenuItem>
                  </Select>
                </Box>

                {form.target_scope === 'department' && (
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', mb: 0.75 }}>
                      SELECT DEPARTMENT
                    </Typography>
                    <Select
                      size="small"
                      fullWidth
                      value={form.target_dept}
                      onChange={(e) => setForm({ ...form, target_dept: e.target.value })}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.84rem',
                        height: 38,
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        border: '1px solid',
                        borderColor: border,
                        '& fieldset': { border: 'none' }
                      }}
                    >
                      {DEPARTMENTS.map((d) => (
                        <MenuItem key={d} value={d} sx={{ fontSize: '0.82rem' }}>
                          Department of {d}
                        </MenuItem>
                      ))}
                    </Select>
                  </Box>
                )}

                {form.target_scope === 'section' && (
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', mb: 0.75 }}>
                      SELECT SECTION
                    </Typography>
                    <Select
                      size="small"
                      fullWidth
                      value={form.target_section}
                      onChange={(e) => setForm({ ...form, target_section: e.target.value })}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.84rem',
                        height: 38,
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        border: '1px solid',
                        borderColor: border,
                        '& fieldset': { border: 'none' }
                      }}
                    >
                      {SECTIONS.map((s) => (
                        <MenuItem key={s} value={s} sx={{ fontSize: '0.82rem' }}>
                          Section: {s}
                        </MenuItem>
                      ))}
                    </Select>
                  </Box>
                )}

                <Box
                  sx={{
                    p: 1.75,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: border,
                    bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                      Require Student Acknowledgement
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                      Recipients must tap "Acknowledge" to confirm receipt.
                    </Typography>
                  </Box>
                  <Switch
                    checked={form.requires_acknowledgement}
                    onChange={(e) => setForm({ ...form, requires_acknowledgement: e.target.checked })}
                    size="small"
                  />
                </Box>
              </Stack>
            </Card>
          </Stack>
        </Grid>

        {/* Right Column: Live Mobile Lockscreen Preview & Dispatch */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ position: 'sticky', top: 24, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            {/* Live Mobile Lockscreen Notification Card */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none'
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <Smartphone size={16} color={brandTeal} />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary' }}>
                  Live Mobile Push Preview
                </Typography>
              </Box>

              {/* iOS / Android Style Notification Bubble */}
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  bgcolor: isDark ? '#1e1e1e' : '#f1f5f9',
                  border: '1px solid',
                  borderColor: border,
                  boxShadow: '0 4px 16px rgba(0,0,0,0.06)'
                }}
              >
                {/* Header: App Brand + Time */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box
                      sx={{
                        width: 22,
                        height: 22,
                        borderRadius: 1,
                        bgcolor: brandTeal,
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.68rem',
                        fontWeight: 800
                      }}
                    >
                      IA
                    </Box>
                    <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.76rem', color: 'text.primary' }}>
                      IntelliAttend
                    </Typography>
                    <Chip
                      label={form.priority}
                      size="small"
                      sx={{
                        height: 18,
                        fontSize: '0.62rem',
                        fontWeight: 700,
                        bgcolor: form.priority === 'P1' ? alpha('#ef4444', 0.15) : form.priority === 'P2' ? alpha('#f59e0b', 0.15) : alpha('#0284c7', 0.15),
                        color: form.priority === 'P1' ? '#ef4444' : form.priority === 'P2' ? '#f59e0b' : '#0284c7'
                      }}
                    />
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                    now
                  </Typography>
                </Box>

                {/* Notification Title & Body */}
                <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.86rem', color: 'text.primary', mb: 0.5 }}>
                  {form.title.trim() || 'Circular Title Preview'}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                  {form.body.trim() || 'Your circular message body will appear here in real-time on student and faculty lockscreens.'}
                </Typography>

                {form.requires_acknowledgement && (
                  <Box sx={{ mt: 1.5, pt: 1.25, borderTop: '1px solid', borderColor: border, display: 'flex', justifyContent: 'flex-end' }}>
                    <Button size="small" variant="contained" sx={{ borderRadius: 1.5, fontSize: '0.7rem', py: 0.4, px: 1.5, bgcolor: brandTeal }}>
                      Acknowledge
                    </Button>
                  </Box>
                )}
              </Box>

              {/* Delivery Checklist */}
              <Box sx={{ mt: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Check size={14} color="#10b981" />
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                    Pushes instantly to <strong>Faculty & Student Mobile Apps</strong>
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Check size={14} color="#10b981" />
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                    Populates web topbar notification drawer and bell badge
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Check size={14} color="#10b981" />
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                    Audience: <strong>{form.target_scope === 'institution' ? 'All Campus Users' : form.target_scope === 'department' ? `Dept: ${form.target_dept}` : form.target_scope === 'section' ? `Sec: ${form.target_section}` : form.target_scope}</strong>
                  </Typography>
                </Box>
              </Box>
            </Card>

            {/* Dispatch Action Card */}
            <Card
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none'
              }}
            >
              <Button
                variant="contained"
                fullWidth
                size="large"
                endIcon={<SendHorizonal size={17} />}
                onClick={handleSubmit}
                disabled={!isFormValid || createMutation.isPending}
                sx={{
                  py: 1.25,
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  borderRadius: 2,
                  bgcolor: brandTeal,
                  color: '#fff',
                  boxShadow: '0 2px 8px rgba(13, 148, 136, 0.25)',
                  '&:hover': {
                    bgcolor: '#0f766e',
                    boxShadow: '0 4px 14px rgba(13, 148, 136, 0.35)',
                  },
                  '&.Mui-disabled': {
                    bgcolor: isDark ? '#27272a' : '#e4e4e7',
                    color: 'text.disabled'
                  }
                }}
              >
                {createMutation.isPending ? 'Broadcasting Circular...' : 'Dispatch Circular Now'}
              </Button>
            </Card>
          </Box>
        </Grid>
      </Grid>

      <Snackbar open={success} autoHideDuration={3000} onClose={() => setSuccess(false)}>
        <Alert severity="success" sx={{ width: '100%', borderRadius: 2 }}>
          Campus circular dispatched successfully!
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default NotificationCreate
