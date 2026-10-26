import React from 'react'
import {
  Box,
  Typography,
  Card,
  useTheme,
  alpha,
} from '@mui/material'
import {
  HelpCircle,
  Monitor,
  Wifi,
  MonitorX,
  LogIn,
  Unlock,
  Activity,
  Snowflake,
  KeyRound,
  ClipboardList,
  RefreshCcw,
  AlertTriangle,
  UserX,
  Save,
  Percent,
  AlertCircle,
  History,
  Pencil,
  CalendarX,
  CalendarClock,
  UserCheck,
  UploadCloud,
  FolderOpen,
  CalendarCheck,
  Timer,
  FileText,
  LayoutDashboard,
  BarChart2,
  Calendar,
  List,
  UserCog,
  Bell,
  LifeBuoy,
} from 'lucide-react'
import { motion, type Variants } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'

const containerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
}

const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } },
}

const WA_NUMBER = '919493615849'

interface Topic {
  id: string
  label: string
  icon: React.ElementType
  whatsappMessage?: string
}

interface Category {
  id: string
  title: string
  topics: Topic[]
}

const CATEGORIES: Category[] = [
  {
    id: 'smartboard',
    title: 'SmartBoard',
    topics: [
      {
        id: 'sb-not-working',
        label: 'SmartBoard Not Working',
        icon: Monitor,
        whatsappMessage: 'SmartBoard is not working.',
      },
      {
        id: 'sb-connection',
        label: 'SmartBoard Connection Issue',
        icon: Wifi,
        whatsappMessage: 'There is an issue connecting to the SmartBoard.',
      },
      {
        id: 'sb-display',
        label: 'SmartBoard Display Issue',
        icon: MonitorX,
        whatsappMessage: 'There is an issue with the SmartBoard display.',
      },
      {
        id: 'sb-login-issue',
        label: 'SmartBoard Login Issue',
        icon: LogIn,
        whatsappMessage: 'Unable to log in to SmartBoard.',
      },
      {
        id: 'sb-access-issue',
        label: 'SmartBoard Access Issue',
        icon: Unlock,
        whatsappMessage: 'Unable to access SmartBoard.',
      },
      {
        id: 'sb-frozen',
        label: 'SmartBoard Frozen',
        icon: Snowflake,
        whatsappMessage: 'SmartBoard is frozen.',
      },
      {
        id: 'sb-not-responding',
        label: 'SmartBoard Not Responding',
        icon: Activity,
        whatsappMessage: 'SmartBoard is not responding.',
      },
      {
        id: 'sb-pin-session',
        label: 'Login PIN / Session Issue',
        icon: KeyRound,
        whatsappMessage: 'There is an issue with the SmartBoard login PIN or session.',
      },
    ],
  },
  {
    id: 'attendance',
    title: 'Attendance',
    topics: [
      {
        id: 'todays-attendance',
        label: "Today's Attendance Issue",
        icon: ClipboardList,
        whatsappMessage: 'There is an issue with today\u2019s attendance.',
      },
      {
        id: 'not-updated',
        label: 'Attendance Not Updated',
        icon: RefreshCcw,
        whatsappMessage: 'Today\u2019s attendance has not been updated.',
      },
      {
        id: 'unable-mark',
        label: 'Unable to Mark Attendance',
        icon: AlertTriangle,
        whatsappMessage: 'Unable to mark attendance for the session.',
      },
      {
        id: 'student-att',
        label: 'Student Attendance Issue',
        icon: UserX,
        whatsappMessage: 'There is an issue with a student\u2019s attendance.',
      },
      {
        id: 'att-not-saving',
        label: 'Attendance Not Saving',
        icon: Save,
        whatsappMessage: 'Attendance is not being saved.',
      },
      {
        id: 'wrong-count',
        label: 'Wrong Attendance Count',
        icon: Percent,
        whatsappMessage: 'The attendance count is incorrect.',
      },
      {
        id: 'showing-incorrectly',
        label: 'Attendance Showing Incorrectly',
        icon: AlertCircle,
        whatsappMessage: 'Attendance is showing incorrectly.',
      },
      {
        id: 'previous-missing',
        label: 'Previous Attendance Missing',
        icon: History,
        whatsappMessage: 'Previous attendance records are missing.',
      },
      {
        id: 'att-edit',
        label: 'Attendance Edit Issue',
        icon: Pencil,
        whatsappMessage: 'There is an issue editing attendance.',
      },
      {
        id: 'session-not-showing',
        label: 'Attendance Session Not Showing',
        icon: CalendarX,
        whatsappMessage: 'The attendance session is not showing.',
      },
      {
        id: 'wrong-student',
        label: 'Attendance Marked for Wrong Student',
        icon: UserX,
        whatsappMessage: 'Attendance was marked for the wrong student.',
      },
    ],
  },
  {
    id: 'dashboard-other',
    title: 'Dashboard',
    topics: [
      {
        id: 'session-timetable',
        label: 'Session / Timetable Issue',
        icon: CalendarClock,
        whatsappMessage: 'There is an issue with the session or timetable.',
      },
      {
        id: 'student-details',
        label: 'Student Details Issue',
        icon: UserCheck,
        whatsappMessage: 'There is an issue with the student details.',
      },
      {
        id: 'resources-issue',
        label: 'Resources Issue',
        icon: FolderOpen,
        whatsappMessage: 'There is an issue with resources.',
      },
      {
        id: 'upload-issue',
        label: 'Upload Issue',
        icon: UploadCloud,
        whatsappMessage: 'Unable to upload a file.',
      },
      {
        id: 'leave-issue',
        label: 'Leave Issue',
        icon: FileText,
        whatsappMessage: 'There is an issue with leave.',
      },
      {
        id: 'apply-leave-issue',
        label: 'Apply Leave Issue',
        icon: CalendarCheck,
        whatsappMessage: 'Unable to apply for leave.',
      },
      {
        id: 'dashboard-not-loading',
        label: 'Dashboard Data Not Loading',
        icon: LayoutDashboard,
        whatsappMessage: 'Dashboard data is not loading.',
      },
      {
        id: 'dashboard-incorrect',
        label: 'Dashboard Showing Incorrect Data',
        icon: BarChart2,
        whatsappMessage: 'Dashboard data is showing incorrectly.',
      },
      {
        id: 'classes-not-showing',
        label: 'Classes Not Showing',
        icon: Calendar,
        whatsappMessage: 'Classes are not showing on the dashboard.',
      },
      {
        id: 'recent-sessions',
        label: 'Recent Sessions Not Showing',
        icon: List,
        whatsappMessage: 'Recent sessions are not showing.',
      },
      {
        id: 'faculty-profile',
        label: 'Faculty Profile Issue',
        icon: UserCog,
        whatsappMessage: 'There is an issue with the faculty profile.',
      },
      {
        id: 'notification',
        label: 'Notification Issue',
        icon: Bell,
        whatsappMessage: 'There is an issue with notifications.',
      },
      {
        id: 'login-issue',
        label: 'Login Issue',
        icon: LogIn,
        whatsappMessage: 'Unable to log in.',
      },
      {
        id: 'session-issue',
        label: 'Session Issue',
        icon: Timer,
        whatsappMessage: 'There is an issue with the session.',
      },
    ],
  },
  {
    id: 'other',
    title: 'Other',
    topics: [
      {
        id: 'other-general',
        label: 'Other / General Support',
        icon: LifeBuoy,
      },
    ],
  },
]

const openWhatsApp = (message?: string) => {
  const url = message
    ? `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${WA_NUMBER}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

const FacultySupport: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const handleTopicClick = (topic: Topic) => {
    openWhatsApp(topic.whatsappMessage)
  }

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 2.5 }}
    >
      {/* ── Page header ──────────────────────────────────────────────── */}
      <Box component={motion.div} variants={item}>
        <Reveal as="div" delay={0.02} y={9}>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Help &amp; Support
          </Typography>
        </Reveal>
      </Box>

      {/* ── How can we help? card ─────────────────────────────────────── */}
      <Box component={motion.div} variants={item}>
        <Reveal as="div" delay={0.05} y={9}>
          <Card
            sx={{
              borderRadius: 2.5,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              overflow: 'hidden',
            }}
          >
            {/* Card header */}
            <Box
              sx={{
                p: 2.25,
                borderBottom: '1px solid',
                borderColor: border,
                bgcolor: headerBg,
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 1.5,
                  bgcolor: alpha(brandTeal, 0.12),
                  color: brandTeal,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <HelpCircle size={18} />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.98rem' }}>
                How can we help?
              </Typography>
            </Box>

            {/* ── Support categories ───────────────────────────────────── */}
            <Box sx={{ p: 2.25, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              {CATEGORIES.map((category) => (
                <Box key={category.id}>
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      mb: 1.25,
                      fontWeight: 700,
                      fontSize: '0.7rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'text.secondary',
                    }}
                  >
                    {category.title}
                  </Typography>

                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.1 }}>
                    {category.topics.map(({ id, label, icon: Icon, whatsappMessage }) => (
                      <Box
                        key={id}
                        component="button"
                        type="button"
                        onClick={() => handleTopicClick({ id, label, icon: Icon, whatsappMessage })}
                        sx={{
                          m: 0,
                          fontFamily: 'inherit',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1,
                          px: 1.9,
                          py: 1.15,
                          borderRadius: 999,
                          border: '1px solid',
                          borderColor: border,
                          bgcolor: isDark ? alpha('#fff', 0.03) : '#fafafa',
                          color: 'text.secondary',
                          cursor: 'pointer',
                          userSelect: 'none',
                          transition: 'all 0.15s ease',
                          '&:hover': {
                            borderColor: brandTeal,
                            bgcolor: alpha(brandTeal, isDark ? 0.1 : 0.05),
                            color: brandTeal,
                            transform: 'translateY(-1px)',
                            boxShadow: `0 3px 10px ${alpha(brandTeal, 0.15)}`,
                          },
                          '&:focus-visible': {
                            outline: `2px solid ${alpha(brandTeal, 0.6)}`,
                            outlineOffset: 2,
                          },
                        }}
                      >
                        <Icon size={16} strokeWidth={2} />
                        <Typography
                          component="span"
                          sx={{
                            fontSize: '0.85rem',
                            fontWeight: 500,
                            lineHeight: 1.3,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {label}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>
          </Card>
        </Reveal>
      </Box>
    </Box>
  )
}

export default FacultySupport
