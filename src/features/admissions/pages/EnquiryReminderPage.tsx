import { Box, Button, Card, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import { Bell, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useAdmissions, useAdmissionAction } from '../hooks/useAdmissions'
import { STATE_LABELS, STATE_COLORS } from './Admissions'

export default function EnquiryReminderPage() {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const { data: admissions = [], isLoading, refetch } = useAdmissions()
  const actAdmission = useAdmissionAction()

  const pending = admissions.filter((a) => a.state === 'draft' || a.state === 'registered')

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  const selectAll = () => {
    if (selected.size === pending.length) setSelected(new Set())
    else setSelected(new Set(pending.map((a) => a.id)))
  }

  const sendReminders = () => {
    // Bulk reminder — wired to notification service later
    alert(`Reminders queued for ${selected.size} enquiries.`)
    setSelected(new Set())
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Enquiry Reminders</Typography>
          <Typography variant="body2" color="text.secondary">Bulk reminder to pending enquiries.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => void refetch()}>Refresh</Button>
          <Button variant="contained" startIcon={<Bell size={16} />} disabled={selected.size === 0} onClick={sendReminders}>
            Send reminders ({selected.size})
          </Button>
        </Stack>
      </Stack>

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <input type="checkbox" checked={selected.size === pending.length && pending.length > 0} onChange={selectAll} />
                </TableCell>
                <TableCell>Student</TableCell>
                <TableCell>Guardian</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>State</TableCell>
                <TableCell>Created</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={6}><Typography sx={{ py: 3, textAlign: 'center' }}>Loading...</Typography></TableCell></TableRow>}
              {!isLoading && pending.length === 0 && <TableRow><TableCell colSpan={6}><Typography sx={{ py: 3, textAlign: 'center' }} color="text.secondary">No pending enquiries.</Typography></TableCell></TableRow>}
              {pending.map((row) => (
                <TableRow key={row.id} hover onClick={() => toggle(row.id)} sx={{ cursor: 'pointer' }}>
                  <TableCell padding="checkbox">
                    <input type="checkbox" checked={selected.has(row.id)} onChange={() => toggle(row.id)} />
                  </TableCell>
                  <TableCell>{row.student_name}</TableCell>
                  <TableCell>{row.guardian_name ?? '—'}</TableCell>
                  <TableCell>{row.guardian_phone ?? '—'}</TableCell>
                  <TableCell><Chip size="small" label={STATE_LABELS[row.state] ?? row.state} color={STATE_COLORS[row.state] ?? 'default'} /></TableCell>
                  <TableCell>{row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  )
}