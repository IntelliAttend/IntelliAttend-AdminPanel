import { useState } from 'react'
import { Box, Typography, Card, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TablePagination, Dialog, DialogTitle, DialogContent, DialogActions, Button, CircularProgress, LinearProgress } from '@mui/material'
import { Eye } from 'lucide-react'
import { useFacultySessionHistory, useFacultyAttendanceSummary } from '../hooks/useFaculty'
import type { SessionRecord, AttendanceRecord } from '../types'

const statusColors: Record<string, 'success' | 'warning' | 'info' | 'default'> = { ACTIVE: 'success', IGNITING: 'warning', CLOSED: 'default', EXPIRED: 'default' }

const FacultySessions = () => {
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(20)
  const [selectedSession, setSelectedSession] = useState<string | null>(null)
  const { data, isLoading } = useFacultySessionHistory(rowsPerPage, page * rowsPerPage)
  const { data: attendance, isLoading: attnLoading } = useFacultyAttendanceSummary(selectedSession || '')

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Session History</Typography>
        <Typography variant="body1" color="text.secondary">View past sessions and attendance records.</Typography>
      </Box>

      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Started</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Ended</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">Attendance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={8}><LinearProgress /></TableCell></TableRow>}
              {data?.sessions?.map((s: SessionRecord) => (
                <TableRow key={s.id} hover>
                  <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{s.course_code}</Typography></TableCell>
                  <TableCell><Typography variant="caption">{s.section_id}</Typography></TableCell>
                  <TableCell><Chip label={s.status} size="small" color={statusColors[s.status] || 'default'} variant="outlined" /></TableCell>
                  <TableCell><Typography variant="caption">{s.session_type}</Typography></TableCell>
                  <TableCell><Typography variant="caption">{s.created_at ? new Date(s.created_at).toLocaleDateString() : '-'}</Typography></TableCell>
                  <TableCell><Typography variant="caption">{s.started_at ? new Date(s.started_at).toLocaleTimeString() : '-'}</Typography></TableCell>
                  <TableCell><Typography variant="caption">{s.ended_at ? new Date(s.ended_at).toLocaleTimeString() : '-'}</Typography></TableCell>
                  <TableCell align="right">
                    <Button size="small" startIcon={<Eye size={14} />} onClick={() => setSelectedSession(s.id)}>View</Button>
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && (!data?.sessions || data.sessions.length === 0) && (
                <TableRow><TableCell colSpan={8} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>No sessions yet</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={data?.total || 0} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }} />
      </Card>

      <Dialog open={Boolean(selectedSession)} onClose={() => setSelectedSession(null)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Attendance — {selectedSession}</DialogTitle>
        <DialogContent dividers>
          {attnLoading ? <CircularProgress /> : attendance ? (
            <>
              <Stack direction="row" spacing={3} sx={{ mb: 2 }}>
                <Box><Typography variant="h6" sx={{ fontWeight: 700, color: 'success.main' }}>{attendance.present}</Typography><Typography variant="caption">Present</Typography></Box>
                <Box><Typography variant="h6" sx={{ fontWeight: 700, color: 'error.main' }}>{attendance.absent}</Typography><Typography variant="caption">Absent</Typography></Box>
                <Box><Typography variant="h6" sx={{ fontWeight: 700 }}>{attendance.total_students}</Typography><Typography variant="caption">Total</Typography></Box>
              </Stack>
              <Table size="small">
                <TableHead>
                  <TableRow><TableCell sx={{ fontWeight: 700 }}>Student ID</TableCell><TableCell sx={{ fontWeight: 700 }}>Status</TableCell><TableCell sx={{ fontWeight: 700 }}>Scanned At</TableCell></TableRow>
                </TableHead>
                <TableBody>
                  {attendance.records?.map((r: AttendanceRecord) => (
                    <TableRow key={r.student_id}>
                      <TableCell><Typography variant="caption">{r.student_id}</Typography></TableCell>
                      <TableCell><Chip label={r.status} size="small" color={r.status === 'present' ? 'success' : 'error'} variant="outlined" /></TableCell>
                      <TableCell><Typography variant="caption">{r.scanned_at ? new Date(r.scanned_at).toLocaleTimeString() : '-'}</Typography></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          ) : <Typography variant="body2" color="text.secondary">No data</Typography>}
        </DialogContent>
        <DialogActions><Button onClick={() => setSelectedSession(null)}>Close</Button></DialogActions>
      </Dialog>
    </Box>
  )
}

export default FacultySessions
