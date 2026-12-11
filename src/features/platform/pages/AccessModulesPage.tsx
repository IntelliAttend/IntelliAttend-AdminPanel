import { Box, Card, CardContent, Grid, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

const FEATURES: Array<{ code: string; label: string; route: string; description: string }> = [
  { code: 'dashboard', label: 'Dashboard', route: '/dashboard/academic', description: 'Overview and analytics' },
  { code: 'classes', label: 'Classes', route: '/dashboard/academic/classes', description: 'Sections and class management' },
  { code: 'students', label: 'Students', route: '/dashboard/academic/students', description: 'Student records and profiles' },
  { code: 'faculty', label: 'Faculty', route: '/dashboard/academic/faculty', description: 'Faculty records and profiles' },
  { code: 'curriculum', label: 'Curriculum', route: '/dashboard/academic/curriculum', description: 'Curriculum and topics' },
  { code: 'admissions', label: 'Admissions', route: '/dashboard/academic/admissions', description: 'Enquiry to enrolment pipeline' },
  { code: 'fees', label: 'Fees', route: '/dashboard/academic/fees', description: 'Fee structures, agreements, receipts' },
  { code: 'exams', label: 'Examinations', route: '/dashboard/academic/exams', description: 'Exam calendar and results' },
  { code: 'smartboards', label: 'SmartBoards', route: '/dashboard/academic/smartboards', description: 'Classroom board profiles' },
  { code: 'notifications', label: 'Notifications', route: '/dashboard/academic/notifications', description: 'Notifications and preferences' },
  { code: 'messaging', label: 'Communication', route: '/dashboard/academic/messaging', description: 'WhatsApp, SMS, email and app push' },
  { code: 'resources', label: 'Resources', route: '/dashboard/academic/resources', description: 'Resource library' },
  { code: 'transport', label: 'Transport', route: '/dashboard/academic/transport', description: 'Bus devices, trips, boardings' },
  { code: 'leave', label: 'Leave approvals', route: '/dashboard/academic/leave', description: 'Leave requests and approvals' },
  { code: 'reports', label: 'Reports', route: '/dashboard/academic/reports', description: 'Report catalog and exports' },
  { code: 'structure', label: 'Structure', route: '/dashboard/academic/structure', description: 'Departments, programs, sections' },
  { code: 'settings', label: 'Settings', route: '/dashboard/academic/settings', description: 'Institution settings' },
  { code: 'profile', label: 'Profile', route: '/dashboard/academic/profile', description: 'User profile' },
  { code: 'workflow', label: 'Workflow', route: '/dashboard/academic/workflow', description: 'Workflow inbox' },
  { code: 'documents', label: 'Documents', route: '/dashboard/academic/documents', description: 'Document series' },
  { code: 'integrations', label: 'Integrations', route: '/dashboard/academic/integrations', description: 'Integrations' },
  { code: 'rooms', label: 'Rooms', route: '/dashboard/academic/rooms', description: 'Room management' },
  { code: 'storage', label: 'Storage', route: '/dashboard/academic/storage', description: 'Storage management' },
  { code: 'allocation', label: 'Allocation', route: '/dashboard/academic/allocation', description: 'Allocation' },
  { code: 'progression', label: 'Progression', route: '/dashboard/academic/progression', description: 'Progression' },
  { code: 'exit', label: 'Exit / TC', route: '/dashboard/academic/transfers', description: 'Exit and transfer certificate' },
  { code: 'withdrawal', label: 'Withdrawal', route: '/dashboard/academic/withdrawal', description: 'Withdrawal' },
  { code: 'discipline', label: 'Discipline', route: '/dashboard/academic/discipline', description: 'Discipline records' },
  { code: 'updates', label: 'Updates', route: '/dashboard/academic/updates', description: 'Update management' },
  { code: 'access', label: 'Access & modules', route: '/dashboard/infrastructure/access', description: 'Access and modules' },
];

export default function AccessModulesPage() {
  const navigate = useNavigate();

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Access & Modules</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        All modules and features. Click a card to open.
      </Typography>

      <Grid container spacing={2}>
        {FEATURES.map((f) => (
          <Grid key={f.code} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <Card
              variant="outlined"
              sx={{
                cursor: 'pointer',
                '&:hover': { boxShadow: 2, borderColor: 'primary.main' },
                height: '100%',
              }}
              onClick={() => navigate(f.route)}
            >
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 0.5 }}>{f.label}</Typography>
                <Typography variant="caption" color="text.secondary">{f.description}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}