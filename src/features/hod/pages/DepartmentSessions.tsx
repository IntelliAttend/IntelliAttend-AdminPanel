import { Box, Typography, Card, Table, TableBody, TableCell, TableHead, TableRow, Chip, CircularProgress, alpha, useTheme } from '@mui/material'
import { useHodSessions } from '../hooks/useHod'
import type { DepartmentSession } from '../types'

const DepartmentSessions = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: sessions, isLoading } = useHodSessions(100, 0)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Session History</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>All attendance sessions conducted in your department.</Typography>

      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Faculty</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Present</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>
            ) : !sessions || sessions.length === 0 ? (
              <TableRow><TableCell colSpan={7} align="center" sx={{ py: 6, color: 'text.secondary' }}>No sessions found.</TableCell></TableRow>
            ) : sessions.map((s: DepartmentSession) => (
              <TableRow key={s.id} hover>
                <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{s.course_code || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.section_id || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.faculty_name || s.faculty_id || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.session_type || '-'}</Typography></TableCell>
                <TableCell><Chip label={s.status} size="small" color={s.status === 'ACTIVE' ? 'success' : 'default'} variant="outlined" /></TableCell>
                <TableCell><Typography variant="caption">{s.present_count ?? '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.created_at ? new Date(s.created_at).toLocaleDateString() : '-'}</Typography></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Box>
  )
}

export default DepartmentSessions
