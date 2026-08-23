import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, CardContent, Stack, Avatar, Alert,
  useTheme, Tabs, Tab, alpha, Chip, Button
} from '@mui/material'
import {
  Users, BookOpen, AlertCircle, School, Building2,
  TrendingUp, CalendarDays, Radio, ArrowUpRight, CheckCircle2
} from 'lucide-react'
import { LineChart, Line, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useDashboardStats, useActiveSessions, useSecurityEvents } from '../hooks/useApi'
import { StatsCard } from '../components/StatsCard'

const Dashboard: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()

  const { data: stats, isLoading: statsLoading, error: statsError } = useDashboardStats()
  const { data: sessions, isLoading: sessionsLoading } = useActiveSessions()
  const { data: events, isLoading: eventsLoading } = useSecurityEvents(10)

  const isLoading = statsLoading || sessionsLoading || eventsLoading

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const dummyTrendData = useMemo(() => [
    { value: 40 }, { value: 65 }, { value: 45 }, { value: 80 }, { value: 55 }, { value: 90 }, { value: 85 }
  ], [])

  const renderLineChart = (color: string) => (
    <Box sx={{ width: '100%', height: '100%' }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dummyTrendData}>
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </Box>
  )

  const renderPieChart = (color: string, value: number, total: number) => {
    const data = [
      { name: 'Value', value: value },
      { name: 'Remaining', value: Math.max(0, total - value) }
    ]
    return (
      <Box sx={{ width: '100%', height: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              innerRadius={12}
              outerRadius={18}
              paddingAngle={0}
              dataKey="value"
              stroke="none"
              isAnimationActive={false}
            >
              <Cell key="cell-0" fill={color} />
              <Cell key="cell-1" fill={alpha(color, 0.15)} />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </Box>
    )
  }

  const liveClassesData = [
    { name: '4th Year AIML-A', id: 'sec-cse-aiml-a', icon: '4', present: 54, total: 70, color: '#0d9488' },
    { name: '4th Year CSE-B', id: 'sec-cse-b', icon: '4', present: 60, total: 65, color: '#0d9488' },
    { name: '3rd Year ECE-A', id: 'sec-ece-a', icon: '3', present: 45, total: 50, color: '#0284c7' },
    { name: '3rd Year IT-B', id: 'sec-it-b', icon: '3', present: 55, total: 60, color: '#0284c7' },
    { name: '2nd Year CSE-A', id: 'sec-cse-a', icon: '2', present: 68, total: 70, color: '#10b981' },
    { name: '2nd Year AIML-B', id: 'sec-cse-aiml-b', icon: '2', present: 48, total: 55, color: '#10b981' },
    { name: '1st Year EEE-A', id: 'sec-eee-a', icon: '1', present: 30, total: 40, color: '#f59e0b' },
    { name: '1st Year MECH-B', id: 'sec-mech-b', icon: '1', present: 25, total: 35, color: '#f59e0b' },
    { name: '4th Year DS-A', id: 'sec-ds-a', icon: '4', present: 50, total: 52, color: '#0d9488' },
    { name: '3rd Year EEE-B', id: 'sec-eee-b', icon: '3', present: 38, total: 45, color: '#0284c7' },
    { name: '2nd Year ECE-B', id: 'sec-ece-b', icon: '2', present: 41, total: 48, color: '#10b981' },
    { name: '1st Year CIVIL-A', id: 'sec-civ-a', icon: '1', present: 33, total: 35, color: '#f59e0b' },
  ]

  const groupedClasses = useMemo(() => {
    return liveClassesData.reduce((acc, curr) => {
      const parts = curr.name.split(' ')
      const deptAndSection = parts[parts.length - 1]
      const dept = deptAndSection.split('-')[0]
      if (!acc[dept]) acc[dept] = []
      acc[dept].push(curr)
      return acc
    }, {} as Record<string, typeof liveClassesData>)
  }, [])

  const departments = useMemo(() => Object.keys(groupedClasses).sort(), [groupedClasses])
  const [activeTab, setActiveTab] = useState(0)

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue)
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Academic Operations Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Institutional overview of live sessions, student enrollment, and department-wise attendance.
          </Typography>
        </Box>
      </Box>

      {statsError && (
        <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Sign in to view live statistics.
        </Alert>
      )}

      {/* ── 8 KPI Metrics Grid ────────────────────────────────────────── */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)', xl: 'repeat(4, 1fr)', xxl: 'repeat(8, 1fr)' },
          gap: 2
        }}
      >
        <StatsCard
          title="Total Students"
          value={stats?.total_students ?? 2450}
          icon={<Users size={20} />}
          color="#0d9488"
          loading={isLoading}
          onClick={() => navigate('students')}
          chart={renderLineChart('#0d9488')}
        />
        <StatsCard
          title="Total Faculty"
          value={stats?.total_faculty ?? 142}
          icon={<School size={20} />}
          color="#6366f1"
          loading={isLoading}
          onClick={() => navigate('faculty')}
          chart={renderPieChart('#6366f1', stats?.total_faculty ?? 142, 200)}
        />
        <StatsCard
          title="Avg Attendance"
          value={stats ? `${stats.avg_attendance.toFixed(1)}%` : '86.4%'}
          icon={<TrendingUp size={20} />}
          color="#10b981"
          loading={isLoading}
          chart={renderLineChart('#10b981')}
        />
        <StatsCard
          title="Active Sessions"
          value={sessions?.length ?? stats?.active_sessions ?? 18}
          icon={<BookOpen size={20} />}
          color="#f59e0b"
          loading={isLoading}
          onClick={() => navigate('sessions')}
          chart={renderPieChart('#f59e0b', sessions?.length ?? stats?.active_sessions ?? 18, 30)}
        />
        <StatsCard
          title="Defaulters (<75%)"
          value={stats?.defaulters_count ?? 64}
          icon={<AlertCircle size={20} />}
          color="#ef4444"
          loading={isLoading}
          chart={renderLineChart('#ef4444')}
        />
        <StatsCard
          title="Today's Sessions"
          value={stats?.today_sessions ?? 156}
          icon={<CalendarDays size={20} />}
          color="#0284c7"
          loading={isLoading}
          onClick={() => navigate('sessions')}
          chart={renderPieChart('#0284c7', stats?.today_sessions ?? 156, 200)}
        />
        <StatsCard
          title="Departments"
          value={stats?.total_departments ?? 8}
          icon={<Building2 size={20} />}
          color="#8b5cf6"
          loading={isLoading}
          onClick={() => navigate('rooms?tab=departments')}
          chart={renderLineChart('#8b5cf6')}
        />
        <StatsCard
          title="Sections"
          value={stats?.total_sections ?? 32}
          icon={<Users size={20} />}
          color="#ec4899"
          loading={isLoading}
          onClick={() => navigate('classes')}
          chart={renderPieChart('#ec4899', stats?.total_sections ?? 32, 50)}
        />
      </Box>

      {/* ── Lower Section: Live Attendance & Active Sessions ──────────── */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
          gap: 2.5
        }}
      >
        {/* Department-wise Live Attendance */}
        <Card
          sx={{
            borderRadius: 2.5,
            boxShadow: 'none',
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            height: { xs: 'auto', sm: 460 }
          }}
        >
          <Box sx={{ p: 2, pb: 1, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Department-wise Live Attendance
            </Typography>
            <Tabs
              value={activeTab}
              onChange={handleTabChange}
              variant="scrollable"
              scrollButtons="auto"
              sx={{
                minHeight: 34,
                mt: 1,
                '& .MuiTab-root': {
                  minHeight: 34,
                  py: 0.25,
                  px: 1.5,
                  fontWeight: 500,
                  fontSize: '0.76rem',
                  textTransform: 'none',
                  color: 'text.secondary',
                  '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 }
                },
                '& .MuiTabs-indicator': { bgcolor: brandTeal, height: 2 }
              }}
            >
              {departments.map((dept) => (
                <Tab key={dept} label={dept} />
              ))}
            </Tabs>
          </Box>

          <Box
            sx={{
              p: 2,
              flexGrow: 1,
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(180px, 1fr))' },
              gap: 1.25,
              alignContent: 'start'
            }}
          >
            {groupedClasses[departments[activeTab]]?.sort((a, b) => {
              if (a.icon !== b.icon) return b.icon.localeCompare(a.icon)
              return a.name.localeCompare(b.name)
            }).map((section, idx) => {
              const pct = Math.round((section.present / section.total) * 100)
              return (
                <Box
                  key={idx}
                  onClick={() => navigate(`/dashboard/academic/classes/${section.id}`)}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    p: 1.25,
                    px: 1.5,
                    borderRadius: 2,
                    bgcolor: isDark ? '#18181b' : '#fafafa',
                    border: '1px solid',
                    borderColor: border,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: brandTeal,
                      bgcolor: isDark ? '#202024' : '#f1f5f9',
                      transform: 'translateY(-1px)'
                    }
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        borderRadius: 1.5,
                        bgcolor: alpha(section.color, 0.12),
                        color: section.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600,
                        fontSize: '0.72rem',
                        flexShrink: 0
                      }}
                    >
                      {section.icon}
                    </Box>
                    <Typography variant="body2" noWrap sx={{ fontWeight: 500, fontSize: '0.78rem', color: 'text.primary' }}>
                      {section.name}
                    </Typography>
                  </Box>

                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      bgcolor: alpha(pct >= 75 ? '#10b981' : '#f59e0b', 0.12),
                      px: 0.75,
                      py: 0.25,
                      borderRadius: 1.5,
                      flexShrink: 0
                    }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.68rem', color: pct >= 75 ? '#10b981' : '#f59e0b' }}>
                      {section.present}/{section.total}
                    </Typography>
                  </Box>
                </Box>
              )
            })}
          </Box>
        </Card>

        {/* Active Sessions Live Feed */}
        <Card
          sx={{
            borderRadius: 2.5,
            boxShadow: 'none',
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            height: { xs: 'auto', sm: 460 }
          }}
        >
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#10b981' }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                Live Active Sessions
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Real-time RFID & Camera Streams
            </Typography>
          </Box>

          <Box sx={{ p: 2, flexGrow: 1, overflowY: 'auto' }}>
            {!sessions || sessions.length === 0 ? (
              <Stack spacing={1.25}>
                {[
                  { id: 'sess-1', name: 'CS401 — Advanced Algorithms', section: 'CSE-A', room: 'Room 301', present: 54, absent: 6 },
                  { id: 'sess-2', name: 'DS302 — Machine Learning Lab', section: 'CSE-B', room: 'Lab 4', present: 48, absent: 4 },
                  { id: 'sess-3', name: 'EC201 — Digital Signal Processing', section: 'ECE-A', room: 'Room 204', present: 45, absent: 5 },
                  { id: 'sess-4', name: 'IT301 — Cloud Computing Systems', section: 'IT-A', room: 'Room 102', present: 52, absent: 3 },
                  { id: 'sess-5', name: 'ME204 — Applied Thermodynamics', section: 'MECH-A', room: 'Room 401', present: 38, absent: 7 },
                ].map((s) => (
                  <Box
                    key={s.id}
                    onClick={() => navigate(`/dashboard/academic/sessions/${s.id}`)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      p: 1.25,
                      px: 1.5,
                      borderRadius: 2,
                      bgcolor: isDark ? '#18181b' : '#fafafa',
                      border: '1px solid',
                      borderColor: border,
                      cursor: 'pointer',
                      transition: 'all 0.12s',
                      '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' }
                    }}
                  >
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 1.5,
                        bgcolor: alpha(brandTeal, 0.12),
                        color: brandTeal,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600,
                        fontSize: '0.78rem',
                        flexShrink: 0
                      }}
                    >
                      {s.name[0]}
                    </Box>

                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 500, fontSize: '0.82rem', color: 'text.primary' }}>
                        {s.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                        {s.section} · {s.room}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Chip
                        label={`${s.present} Present`}
                        size="small"
                        sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none' }}
                      />
                      <Chip
                        label={`${s.absent} Absent`}
                        size="small"
                        sx={{ height: 20, fontSize: '0.68rem', fontWeight: 500, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444', border: 'none' }}
                      />
                    </Stack>
                  </Box>
                ))}
              </Stack>
            ) : (
              <Stack spacing={1.25}>
                {sessions.slice(0, 8).map((session) => (
                  <Box
                    key={session.id}
                    onClick={() => navigate(`/dashboard/academic/sessions/${session.id}`)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      p: 1.25,
                      px: 1.5,
                      borderRadius: 2,
                      bgcolor: isDark ? '#18181b' : '#fafafa',
                      border: '1px solid',
                      borderColor: border,
                      cursor: 'pointer',
                      transition: 'all 0.12s',
                      '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' }
                    }}
                  >
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: 1.5,
                        bgcolor: alpha(brandTeal, 0.12),
                        color: brandTeal,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 600,
                        fontSize: '0.78rem',
                        flexShrink: 0
                      }}
                    >
                      {session.subject_name?.[0] || 'S'}
                    </Box>

                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 500, fontSize: '0.82rem', color: 'text.primary' }}>
                        {session.subject_name || `Active Lecture Session`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                        {session.section_id} · {session.room_id || 'Classroom Stream'}
                      </Typography>
                    </Box>

                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Chip
                        label={`${session.present_count ?? 0} Present`}
                        size="small"
                        sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none' }}
                      />
                      <Chip
                        label={`${session.absent_count ?? 0} Absent`}
                        size="small"
                        sx={{ height: 20, fontSize: '0.68rem', fontWeight: 500, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444', border: 'none' }}
                      />
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </Box>
        </Card>
      </Box>
    </Box>
  )
}

export default Dashboard
