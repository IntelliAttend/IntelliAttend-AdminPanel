import { useMemo, useState } from 'react'
import { Box, Typography, Card, CardContent, Stack, Avatar, useTheme } from '@mui/material'
import { Users, UserSquare2, BookOpen, TrendingUp, AlertCircle, CalendarDays } from 'lucide-react'
import { useHodProfile, useHodDashboardStats, useHodAttendanceTrends, useHodActiveSessions, useHodDayView } from '../hooks/useHod'
import { StatsCard } from '@/components/StatsCard'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from 'recharts'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { useSections, useFaculty } from '../../../hooks/useApi'
import { toISTDate } from '../../../shared/utils/date'
import DayViewPanel from '../../../components/DayViewPanel'

const HodDashboard = () => {
  const theme = useTheme()
  const navigate = useNavigate()
  const { data: profile } = useHodProfile()
  const { data: stats, isLoading: statsLoading } = useHodDashboardStats()
  const { data: trends } = useHodAttendanceTrends(14)
  const { data: activeSessions } = useHodActiveSessions()
  const { data: sections } = useSections()
  const { data: allFaculty } = useFaculty(200)

  const [viewDate, setViewDate] = useState<string | null>(null)
  const effectiveDate = viewDate ?? toISTDate(new Date())
  const { data: dayView, isLoading: dayViewLoading } = useHodDayView(effectiveDate)

  const facultyMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const f of allFaculty ?? []) map.set(f.id, f.name)
    return map
  }, [allFaculty])

  const chartData = useMemo(() => {
    if (!trends) return []
    return trends.slice(-14).map((t) => {
      const d = new Date(t.date)
      return {
        name: `${d.getDate()}/${d.getMonth() + 1}`,
        percentage: parseFloat(t.avg_pct.toFixed(1)),
      }
    })
  }, [trends])

  const isLoading = statsLoading

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            Department Overview
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {profile?.department_name ? `${profile.department_name} — ` : ''}Attendance analytics and department insights.
          </Typography>
        </Box>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 3, mb: 4 }}>
        <StatsCard
          title="Department Students"
          value={stats?.total_students ?? 0}
          icon={<Users size={24} />}
          loading={isLoading}
          onClick={() => navigate('students')}
        />
        <StatsCard
          title="Department Faculty"
          value={stats?.total_faculty ?? 0}
          icon={<UserSquare2 size={24} />}
          color="#7C3AED"
          loading={isLoading}
          onClick={() => navigate('faculty')}
        />
        <StatsCard
          title="Avg Attendance"
          value={stats ? `${stats.avg_attendance.toFixed(1)}%` : '0%'}
          icon={<TrendingUp size={24} />}
          color="#00A36C"
          loading={isLoading}
        />
        <StatsCard
          title="Active Sessions"
          value={activeSessions?.length ?? stats?.active_sessions ?? 0}
          icon={<BookOpen size={24} />}
          color="#FF9F43"
          loading={isLoading}
          onClick={() => navigate('sessions')}
        />
        <StatsCard
          title="Defaulters (<75%)"
          value={stats?.defaulters_count ?? 0}
          icon={<AlertCircle size={24} />}
          color="#EA5455"
          loading={isLoading}
        />
        <StatsCard
          title="Today's Sessions"
          value={stats?.today_sessions ?? 0}
          icon={<CalendarDays size={24} />}
          color="#0EA5E9"
          loading={isLoading}
          onClick={() => navigate('sessions')}
        />
        <StatsCard
          title="Sections"
          value={stats?.total_sections ?? 0}
          icon={<Users size={24} />}
          color="#EC4899"
          loading={isLoading}
        />
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.19} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mb: 4 }}>
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Attendance Trend (Last 14 Days)</Typography>
            {!trends || trends.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                No trend data available yet.
              </Typography>
            ) : (
              <Box sx={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="hodAttendanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={theme.palette.primary.main} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={theme.palette.primary.main} stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.palette.divider} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 11 }} />
                    <ChartTooltip
                      contentStyle={{
                        backgroundColor: theme.palette.background.paper,
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: 8,
                      }}
                      labelStyle={{ fontWeight: 600, color: theme.palette.text.primary }}
                    />
                    <Area type="monotone" dataKey="percentage" stroke={theme.palette.primary.main} strokeWidth={2} fillOpacity={1} fill="url(#hodAttendanceGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Active Sessions</Typography>
            {!activeSessions || activeSessions.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                No active sessions right now.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {activeSessions.slice(0, 8).map((session) => (
                  <Box key={session.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 2, bgcolor: theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)' }}>
                    <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 14 }}>
                      {session.subject_name?.[0] || 'S'}
                    </Avatar>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                        {session.subject_name || 'Session'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {session.faculty_name || session.faculty_id} • {session.present_count ?? 0} present
                      </Typography>
                    </Box>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#00A36C', flexShrink: 0 }} />
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Box>
      </Reveal>

      {stats && stats.defaulters_count > 0 && (
        <Reveal as="div" delay={0.26} y={9}>
        <Card>
          <CardContent>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 1 }}>
              <AlertCircle size={20} color={theme.palette.error.main} />
              <Typography variant="h6" sx={{ fontWeight: 600 }}>Low Attendance Alert</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {stats.defaulters_count} student{stats.defaulters_count !== 1 ? 's' : ''} in your department have attendance below 75%.
            </Typography>
          </CardContent>
        </Card>
        </Reveal>
      )}

      <Reveal as="div" delay={0.32} y={9}>
        <DayViewPanel
          date={effectiveDate}
          onDateChange={setViewDate}
          dayView={dayView}
          loading={dayViewLoading}
          sections={sections}
          facultyMap={facultyMap}
          basePath="/dashboard/academic"
        />
      </Reveal>
    </Box>
  )
}

export default HodDashboard
