import React from 'react';
import { Box, Typography, Card, CardContent, useTheme, Stack, Avatar, Alert } from '@mui/material';
import { Users, UserCheck, BookOpen, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useRealTimeDashboardStats } from '../hooks/useRealTimeData';
import { StatsCard } from '../components/StatsCard';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';
import { ChartSkeleton } from '../components/LoadingSkeleton';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';

const attendanceHistory = [
  { name: 'Mon', attendance: 85 },
  { name: 'Tue', attendance: 88 },
  { name: 'Wed', attendance: 92 },
  { name: 'Thu', attendance: 78 },
  { name: 'Fri', attendance: 84 },
];


const Dashboard: React.FC = () => {
  const theme = useTheme();
  const { role } = useAuthStore();
  const { stats, loading: isLoading, error: statsError } = useRealTimeDashboardStats();
  const [activities, setActivities] = React.useState<any[]>([]);
  const [activityError, setActivityError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    // Only mount listeners if the user has a valid admin role
    if (role !== 'admin' && role !== 'super_admin') return;

    const q = query(
      collection(db, 'student_attendance'),
      orderBy('marked_at', 'desc'),
      limit(5)
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setActivities(docs);
      },
      (err) => {
        console.error('Activity Feed Error:', err);
        setActivityError(err);
      }
    );

    return () => unsubscribe();
  }, [role]);

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Administrative Overview
        </Typography>
        <Typography variant="body1" color="text.secondary">
          High-level institutional oversight and section-wise analytics.
        </Typography>
      </Box>
      
      {(statsError || activityError) && (
        <Alert severity="warning" sx={{ mb: 4 }}>
          {statsError?.message?.includes('permission') || activityError?.message?.includes('permission') 
            ? "Access Restricted: You don't have permission to view real-time data. Please ensure your account has 'admin' privileges in Firestore." 
            : "Connection Error: Failed to sync with real-time analytics."}
        </Alert>
      )}

      {/* Stats Grid */}
      <Box sx={{ 
        display: 'grid', 
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' }, 
        gap: 3, 
        mb: 4 
      }}>
        <StatsCard 
          title="Total Students" 
          value={stats?.totalStudents || 0} 
          icon={<Users size={24} />} 
          loading={isLoading}
        />
        <StatsCard 
          title="Average Attendance" 
          value={`${stats?.avgAttendance || 0}%`} 
          icon={<UserCheck size={24} />} 
          color="#00A36C"
          loading={isLoading}
        />
        <StatsCard 
          title="Active Sessions" 
          value={stats?.activeSessions || 0} 
          icon={<BookOpen size={24} />} 
          color="#FF9F43"
          loading={isLoading}
        />
        <StatsCard 
          title="Defaulters (<75%)" 
          value={stats?.defaultersCount || 0} 
          icon={<AlertCircle size={24} />} 
          color="#EA5455"
          loading={isLoading}
        />
      </Box>

      {/* Activity and Section Grid */}
      <Box sx={{ 
        display: 'grid', 
        gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' }, 
        gap: 3 
      }}>
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Attendance Trends (Weekly)</Typography>
            {isLoading ? <ChartSkeleton /> : (
              <Box sx={{ height: 350, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={attendanceHistory}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} domain={[0, 100]} />
                    <Tooltip 
                      contentStyle={{ borderRadius: 8, border: 'none', boxShadow: theme.shadows[3] }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="attendance" 
                      stroke={theme.palette.primary.main} 
                      strokeWidth={3} 
                      dot={{ r: 6, fill: theme.palette.primary.main }} 
                      activeDot={{ r: 8 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            )}
          </CardContent>
        </Card>
        
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Live Activity Feed</Typography>
            <Stack spacing={2}>
              {activities.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                  No recent attendance events.
                </Typography>
              ) : (
                activities.map((activity) => (
                  <Box key={activity.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 2, bgcolor: 'rgba(0,0,0,0.02)' }}>
                    <Avatar sx={{ width: 32, height: 32, bgcolor: activity.status === 'present' ? 'success.main' : 'error.main' }}>
                      {activity.student_id?.[0].toUpperCase() || 'S'}
                    </Avatar>
                    <Box sx={{ flexGrow: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {activity.student_id}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {activity.status === 'present' ? 'Marked Present' : 'Suspicious Activity'} • {activity.session_id}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {activity.marked_at?.toDate ? activity.marked_at.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                    </Typography>
                  </Box>
                ))
              )}
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default Dashboard;
