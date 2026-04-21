import { Box, Typography, Card, CardContent, useTheme } from '@mui/material';
import { Users, UserCheck, BookOpen, AlertCircle } from 'lucide-react';
import { StatsCard } from '../components/StatsCard';
import { useStats } from '../hooks/useStats';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';
import { ChartSkeleton } from '../components/LoadingSkeleton';

const attendanceHistory = [
  { name: 'Mon', attendance: 85 },
  { name: 'Tue', attendance: 88 },
  { name: 'Wed', attendance: 92 },
  { name: 'Thu', attendance: 78 },
  { name: 'Fri', attendance: 84 },
];

const departmentData = [
  { name: 'CSE', count: 450 },
  { name: 'ECE', count: 380 },
  { name: 'MECH', count: 320 },
  { name: 'CIVIL', count: 280 },
  { name: 'IT', count: 410 },
];

const Dashboard: React.FC = () => {
  const theme = useTheme();
  const { data: stats, isLoading } = useStats();

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          System Overview
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Real-time insights into institutional attendance and operations.
        </Typography>
      </Box>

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

      {/* Main Charts Grid */}
      <Box sx={{ 
        display: 'grid', 
        gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, 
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
            <Typography variant="h6" sx={{ mb: 3, fontWeight: 600 }}>Students by Department</Typography>
            {isLoading ? <ChartSkeleton /> : (
              <Box sx={{ height: 350, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={false} />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} />
                    <Tooltip 
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{ borderRadius: 8, border: 'none', boxShadow: theme.shadows[3] }}
                    />
                    <Bar 
                      dataKey="count" 
                      fill={theme.palette.secondary.main} 
                      radius={[0, 4, 4, 0]} 
                      barSize={20}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default Dashboard;
