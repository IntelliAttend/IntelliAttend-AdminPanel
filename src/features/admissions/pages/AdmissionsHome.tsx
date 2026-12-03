import { Box, Card, CardContent, Grid, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'

const PRE_ADMISSION = [
  { label: 'Manage enquiries', route: '/dashboard/academic/admissions/enquiry', description: 'Capture walk-in enquiries, office-use fields, status tracking' },
  { label: 'Application sale', route: '/dashboard/academic/admissions/application-sale', description: 'Record application form sales to walk-in enquirers' },
  { label: 'Enquiry reminders', route: '/dashboard/academic/admissions/reminders', description: 'Bulk reminder to pending enquiries' },
  { label: 'Enquiry communication', route: '/dashboard/academic/admissions/communication', description: 'Send SMS/voice campaigns to enquiry cohorts' },
  { label: 'Enquiry report', route: '/dashboard/academic/admissions/reports', description: 'Conversion funnel and source analysis' },
]

const ADMISSIONS = [
  { label: 'Admission entry', route: '/dashboard/academic/admissions/new', description: 'Full enquiry to enrolment wizard (5 steps)' },
  { label: 'Admission view', route: '/dashboard/academic/admissions/list', description: 'Filterable list with state chips, search, bulk actions' },
  { label: 'Admission detail', route: '/dashboard/academic/admissions/detail', description: 'Full read-only view of one admission' },
  { label: 'Section allotment', route: '/dashboard/academic/admissions/allotment', description: 'Bulk assign students to sections' },
  { label: 'Roll number allotment', route: '/dashboard/academic/admissions/roll-numbers', description: 'Bulk assign roll numbers' },
  { label: 'Student search', route: '/dashboard/academic/admissions/search', description: 'Search students by name, phone, or roll' },
  { label: 'Promotion', route: '/dashboard/academic/admissions/promotion', description: 'Promote students to next class' },
  { label: 'Withdrawal', route: '/dashboard/academic/admissions/withdrawal', description: 'Withdraw student from institution' },
]

export default function AdmissionsHome() {
  const navigate = useNavigate()
  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Admissions</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        From enquiry to an enrolled student. Select a submodule to get started.
      </Typography>

      <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1, color: 'primary.main' }}>Pre-admission process</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {PRE_ADMISSION.map((m) => (
          <Grid key={m.label} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <Card
              variant="outlined"
              sx={{ cursor: 'pointer', '&:hover': { boxShadow: 2, borderColor: 'primary.main' }, height: '100%' }}
              onClick={() => navigate(m.route)}
            >
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 0.5 }}>{m.label}</Typography>
                <Typography variant="caption" color="text.secondary">{m.description}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1, color: 'primary.main' }}>Admissions</Typography>
      <Grid container spacing={2}>
        {ADMISSIONS.map((m) => (
          <Grid key={m.label} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <Card
              variant="outlined"
              sx={{ cursor: 'pointer', '&:hover': { boxShadow: 2, borderColor: 'primary.main' }, height: '100%' }}
              onClick={() => navigate(m.route)}
            >
              <CardContent>
                <Typography variant="subtitle2" fontWeight={600} sx={{ mb: 0.5 }}>{m.label}</Typography>
                <Typography variant="caption" color="text.secondary">{m.description}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  )
}