import { Box, Card, Stack, Typography } from '@mui/material'
import { BarChart3 } from 'lucide-react'
import { useAdmissions } from '../hooks/useAdmissions'

export default function EnquiryReportPage() {
  const { data: admissions = [] } = useAdmissions()

  const bySource: Record<string, number> = {}
  const byState: Record<string, number> = {}
  for (const a of admissions) {
    const src = a.source ?? 'Unknown'
    bySource[src] = (bySource[src] ?? 0) + 1
    byState[a.state] = (byState[a.state] ?? 0) + 1
  }

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Enquiry Report</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Conversion funnel and source analysis.</Typography>

      <Stack spacing={2}>
        <Card sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>By state</Typography>
          <Stack spacing={0.5}>
            {Object.entries(byState).map(([state, count]) => (
              <Typography key={state} variant="body2">{state}: {count}</Typography>
            ))}
            {Object.keys(byState).length === 0 && <Typography variant="body2" color="text.secondary">No data.</Typography>}
          </Stack>
        </Card>

        <Card sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>By source</Typography>
          <Stack spacing={0.5}>
            {Object.entries(bySource).map(([source, count]) => (
              <Typography key={source} variant="body2">{source}: {count}</Typography>
            ))}
            {Object.keys(bySource).length === 0 && <Typography variant="body2" color="text.secondary">No data.</Typography>}
          </Stack>
        </Card>

        <Card sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Summary</Typography>
          <Typography variant="body2">Total enquiries: {admissions.length}</Typography>
          <Typography variant="body2">Enrolled: {admissions.filter((a) => a.state === 'student').length}</Typography>
          <Typography variant="body2">Conversion rate: {admissions.length > 0 ? Math.round((admissions.filter((a) => a.state === 'student').length / admissions.length) * 100) : 0}%</Typography>
        </Card>
      </Stack>
    </Box>
  )
}