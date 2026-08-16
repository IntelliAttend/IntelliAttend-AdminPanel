import React, { useMemo } from 'react';
import { Box, Typography, Card, CardContent, Stack, Avatar, Alert, useTheme } from '@mui/material';
import { Users, BookOpen, AlertCircle, School, Building2, TrendingUp, CalendarDays } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDashboardStats, useActiveSessions, useSecurityEvents, useAttendanceTrends } from '../hooks/useApi';
import { StatsCard } from '../components/StatsCard';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from 'recharts';

const Dashboard: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { data: stats, isLoading: statsLoading, error: statsError } = useDashboardStats();
  const { data: sessions, isLoading: sessionsLoading } = useActiveSessions();
  const { data: events, isLoading: eventsLoading } = useSecurityEvents(10);
  const { data: trends } = useAttendanceTrends(14);

  const isLoading = statsLoading || sessionsLoading || eventsLoading;

  const chartData = useMemo(() => {
    if (!trends) return [];
    return trends.slice(-14).map((t) => {
      const d = new Date(t.date);
      return {
        name: `${d.getDate()}/${d.getMonth() + 1}`,
        percentage: parseFloat(t.avg_pct.toFixed(1)),
      };
    });
  }, [trends]);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            Administrative Overview
          </Typography>
          <Typography variant="body1" color="text.secondary">
            High-level institutional oversight and section-wise analytics.
          </Typography>
        </Box>
      </Box>

      {statsError && (
        <Alert severity="info" sx={{ mb: 4 }}>
          Sign in to view live statistics.
        </Alert>
      )}

      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)', xl: 'repeat(4, 1fr)', xxl: 'repeat(8, 1fr)' },
        gap: { xs: 2, sm: 3 },
        mb: 4
      }}>
        <StatsCard
          title="Total Students"
          value={stats?.total_students ?? 0}
          icon={<Users size={24} />}
          loading={isLoading}
          onClick={() => navigate('students')}
        />
        <StatsCard
          title="Total Faculty"
          value={stats?.total_faculty ?? 0}
          icon={<School size={24} />}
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
          value={sessions?.length ?? stats?.active_sessions ?? 0}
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
          title="Departments"
          value={stats?.total_departments ?? 0}
          icon={<Building2 size={24} />}
          color="#F59E0B"
          loading={isLoading}
          onClick={() => navigate('rooms?tab=departments')}
        />
        <StatsCard
          title="Sections"
          value={stats?.total_sections ?? 0}
          icon={<Users size={24} />}
          color="#EC4899"
          loading={isLoading}
          onClick={() => navigate('classes')}
        />
      </Box>

      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
        gap: 3,
        mb: 4
      }}>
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
                      <linearGradient id="attendanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={theme.palette.primary.main} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={theme.palette.primary.main} stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.palette.divider} />
                    <XAxis 
                      dataKey="name" 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: theme.palette.text.secondary, fontSize: 11 }}
                    />
                    <YAxis 
                      domain={[0, 100]} 
                      tickLine={false} 
                      axisLine={false} 
                      tick={{ fill: theme.palette.text.secondary, fontSize: 11 }}
                    />
                    <ChartTooltip 
                      contentStyle={{ 
                        backgroundColor: theme.palette.background.paper, 
                        border: `1px solid ${theme.palette.divider}`,
                        borderRadius: 8,
                        boxShadow: theme.palette.mode === 'light' ? '0 4px 12px rgba(0,0,0,0.05)' : '0 4px 12px rgba(0,0,0,0.3)'
                      }} 
                      labelStyle={{ fontWeight: 600, color: theme.palette.text.primary }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="percentage" 
                      stroke={theme.palette.primary.main} 
                      strokeWidth={2}
                      fillOpacity={1} 
                      fill="url(#attendanceGrad)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Active Sessions</Typography>
            {!sessions || sessions.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                No active sessions right now.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {sessions.slice(0, 8).map((session) => (
                  <Box
                    key={session.id}
                    onClick={() => navigate(`/dashboard/academic/sessions/${session.id}`)}
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 2,
                      bgcolor: theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)',
                      cursor: 'pointer', transition: 'all 0.12s',
                      '&:hover': { bgcolor: 'rgba(68,114,196,0.06)', borderColor: '#4472C4' },
                    }}
                  >
                    <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 14 }}>
                      {session.subject_name?.[0] || 'S'}
                    </Avatar>
                    <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                        {session.subject_name || `Session`}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {session.section_id} • {session.room_id || 'No room'}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#16A34A' }}>
                        {session.present_count ?? 0}P
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, color: '#DC2626' }}>
                        {session.absent_count ?? 0}A
                      </Typography>
                    </Stack>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#00A36C', flexShrink: 0 }} />
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Recent Security Events</Typography>
          {!events || events.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              No recent security events.
            </Typography>
          ) : (
            <Stack spacing={1.5}>
              {events.slice(0, 5).map((event) => (
                <Box key={event.event_id || event.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 2, bgcolor: theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)' }}>
                  <Avatar sx={{ width: 32, height: 32, bgcolor: event.resolved ? 'success.main' : 'warning.main', fontSize: 14 }}>
                    {event.action_type?.[0] || 'E'}
                  </Avatar>
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {event.action_type}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {event.description || `${event.resource} • ${event.actor_id?.slice(0, 12)}...`}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default Dashboard;
