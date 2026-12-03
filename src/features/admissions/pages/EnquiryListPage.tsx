import { Box, Button, Card, Chip, CircularProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { FilePlus2, RefreshCw, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAdmissions, useAdmissionAction } from '../hooks/useAdmissions'
import { STATE_LABELS, STATE_COLORS } from './Admissions'

export default function EnquiryListPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const { data: admissions = [], isLoading, refetch, isFetching } = useAdmissions()
  const actAdmission = useAdmissionAction()

  const enquiries = admissions.filter((a) => a.state === 'draft' || a.state === 'registered')

  const filtered = enquiries.filter((a) => {
    const term = search.trim().toLowerCase()
    if (!term) return true
    return (
      a.student_name?.toLowerCase().includes(term) ||
      a.application_no?.toLowerCase().includes(term) ||
      (a.guardian_phone ?? '').includes(term)
    )
  })

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Enquiry Pipeline</Typography>
          <Typography variant="body2" color="text.secondary">Capture and track walk-in enquiries before admission.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => void refetch()} disabled={isFetching}>Refresh</Button>
          <Button variant="contained" startIcon={<FilePlus2 size={16} />} onClick={() => navigate('/dashboard/academic/admissions/new')}>New enquiry</Button>
        </Stack>
      </Stack>

      <TextField
        size="small"
        placeholder="Search name, application number, phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        InputProps={{ startAdornment: <Search size={16} /> }}
        sx={{ mb: 2, minWidth: 320 }}
      />

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Application No</TableCell>
                <TableCell>Student</TableCell>
                <TableCell>Guardian</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Source</TableCell>
                <TableCell>State</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow><TableCell colSpan={7}><Box sx={{ textAlign: 'center', py: 3 }}><CircularProgress size={22} /></Box></TableCell></TableRow>
              )}
              {!isLoading && filtered.length === 0 && (
                <TableRow><TableCell colSpan={7}><Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>No enquiries yet. Create one to get started.</Typography></TableCell></TableRow>
              )}
              {filtered.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell><Typography variant="body2" fontFamily="monospace">{row.application_no}</Typography></TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600} sx={{ cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
                      onClick={() => navigate(`/dashboard/academic/admissions/${row.id}`)}>
                      {row.student_name}
                    </Typography>
                  </TableCell>
                  <TableCell>{row.guardian_name ?? '—'}</TableCell>
                  <TableCell>{row.guardian_phone ?? '—'}</TableCell>
                  <TableCell>{row.source ?? '—'}</TableCell>
                  <TableCell><Chip size="small" label={STATE_LABELS[row.state] ?? row.state} color={STATE_COLORS[row.state] ?? 'default'} /></TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      {row.state === 'draft' && (
                        <Button size="small" variant="outlined" onClick={async () => {
                          await actAdmission.mutateAsync({ admissionId: row.id, action: 'submit' })
                        }}>Submit</Button>
                      )}
                      <Button size="small" variant="text" onClick={() => navigate(`/dashboard/academic/admissions/${row.id}/edit`)}>Edit</Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  )
}