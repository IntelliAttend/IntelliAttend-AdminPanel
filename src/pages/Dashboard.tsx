import React, { useMemo } from 'react'
import {
  Box, Typography, Card, Stack, Alert,
  useTheme, alpha, Chip
} from '@mui/material'
import {
  Users, BookOpen, AlertCircle, School, Building2,
  TrendingUp, CalendarDays, CalendarOff
} from 'lucide-react'
import { LineChart, Line, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useDashboardStats, useActiveSessions } from '../hooks/useApi'
import { StatsCard } from '../components/StatsCard'

const Dashboard: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()

  const { data: stats, isLoading: statsLoading, error: statsError } = useDashboardStats()
  const { data: sessions, isLoading: sessionsLoading } = useActiveSessions()

  const isLoading = statsLoading || sessionsLoading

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
        {/* Department Attendance */}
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
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Department Attendance
            </Typography>
          </Box>

          <Box
            sx={{
              p: 2,
              flexGrow: 1,
              overflowY: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Stack spacing={1.5} alignItems="center" sx={{ py: 6 }}>
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2,
                  bgcolor: alpha('#71717a', 0.08),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <CalendarOff size={24} color="#71717a" />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                No attendance data available
              </Typography>
              <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.74rem', textAlign: 'center', maxWidth: 240 }}>
                Department attendance will appear here once sessions are active.
              </Typography>
            </Stack>
          </Box>
        </Card>

        {/* Active Sessions */}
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
                Active Sessions
              </Typography>
            </Box>
            {sessions && sessions.length > 0 && (
              <Chip
                label={`${sessions.length} live`}
                size="small"
                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none' }}
              />
            )}
          </Box>

          <Box sx={{ p: 2, flexGrow: 1, overflowY: 'auto' }}>
            {sessionsLoading ? (
              <Stack spacing={1.25}>
                {[1, 2, 3].map((i) => (
                  <Box key={i} sx={{ p: 1.5, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: '1px solid', borderColor: border }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: alpha('#71717a', 0.12) }} />
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ width: '60%', height: 12, borderRadius: 1, bgcolor: alpha('#71717a', 0.12), mb: 0.5 }} />
                        <Box sx={{ width: '40%', height: 10, borderRadius: 1, bgcolor: alpha('#71717a', 0.08) }} />
                      </Box>
                    </Box>
                  </Box>
                ))}
              </Stack>
            ) : !sessions || sessions.length === 0 ? (
              <Stack spacing={1.5} alignItems="center" sx={{ py: 6 }}>
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 2,
                    bgcolor: alpha('#71717a', 0.08),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <CalendarOff size={24} color="#71717a" />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                  No active sessions right now
                </Typography>
                <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.74rem', textAlign: 'center', maxWidth: 240 }}>
                  Sessions will appear here when faculty start lectures.
                </Typography>
              </Stack>
            ) : (
              <Stack spacing={1.25}>
                {sessions.slice(0, 8).map((session) => {
                  const sectionName = session.section_id || ''
                  const sectionParts = sectionName.split('-')
                  const deptCode = sectionParts[0] || ''
                  const sectionLetter = sectionParts[sectionParts.length - 1] || ''

                  return (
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
                          {session.subject_name || 'Active Session'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                          {deptCode && sectionLetter ? `${deptCode} — Section ${sectionLetter}` : session.section_id}
                        </Typography>
                      </Box>

                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <Chip
                          label={`${session.present_count ?? 0} present`}
                          size="small"
                          sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none' }}
                        />
                      </Stack>
                    </Box>
                  )
                })}
              </Stack>
            )}
          </Box>
        </Card>
      </Box>
    </Box>
  )
}

export default Dashboard
