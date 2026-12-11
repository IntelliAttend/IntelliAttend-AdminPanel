import { useMemo, useState } from 'react'
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, MenuItem, Stack, Table,
  TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useFaculty } from '@features/faculty/hooks/useFaculty'
import {
  useAssignSubstitution, useCancelSubstitution, useSubstitutionPreview,
} from '../api/useTimetableAdmin'

interface Props {
  open: boolean
  leaveRequestId: string | null
  onClose: () => void
  onDone: (message: string) => void
}

export default function SubstitutionDialog({ open, leaveRequestId, onClose, onDone }: Props) {
  const { faculty } = useFaculty()
  const { data: preview, isLoading } = useSubstitutionPreview(open ? leaveRequestId : null)
  const assign = useAssignSubstitution()
  const cancel = useCancelSubstitution()
  const [substituteChoice, setSubstituteChoice] = useState<string | null>(null)
  const [roomId, setRoomId] = useState('')
  const [deselected, setDeselected] = useState<Set<number>>(new Set())
  const [error, setError] = useState('')

  const substituteId = substituteChoice ?? preview?.substitute_faculty_id ?? ''
  const selected = useMemo(
    () =>
      new Set(
        (preview?.affected ?? [])
          .map((item) => item.entry_id)
          .filter((entryId) => !deselected.has(entryId)),
      ),
    [preview, deselected],
  )

  const affectedDates = useMemo(
    () => Array.from(new Set(preview?.affected.map((item) => item.date) ?? [])).sort(),
    [preview],
  )

  const toggle = (entryId: number) => {
    setDeselected((current) => {
      const next = new Set(current)
      if (next.has(entryId)) next.delete(entryId)
      else next.add(entryId)
      return next
    })
  }

  const handleAssign = async () => {
    if (!leaveRequestId || !substituteId) return
    setError('')
    try {
      const result = await assign.mutateAsync({
        leave_request_id: leaveRequestId,
        substitute_faculty_id: substituteId,
        entry_ids: Array.from(selected),
        room_id: roomId || undefined,
      })
      onDone(`Substitute assigned for ${result.created} period(s).`)
      onClose()
    } catch (err: any) {
      setError(err?.response?.data?.detail?.message || err?.response?.data?.detail || err?.message || 'Assignment failed')
    }
  }

  const handleCancel = async () => {
    if (!leaveRequestId) return
    try {
      const result = await cancel.mutateAsync(leaveRequestId)
      onDone(`Substitution cancelled (${result.cancelled} period(s)).`)
      onClose()
    } catch (err: any) {
      setError(err?.response?.data?.detail?.message || err?.message || 'Cancel failed')
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Assign Substitute</DialogTitle>
      <DialogContent dividers>
        {isLoading && <CircularProgress size={24} />}
        {preview && (
          <Stack spacing={2}>
            <Box>
              <Typography variant="body2">
                Leave: {preview.from_date} – {preview.to_date} · status <strong>{preview.status}</strong>
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Faculty on leave: {preview.faculty_id}
              </Typography>
            </Box>

            {!preview.can_assign && (
              <Alert severity="info">Approve the leave first, then assign a substitute.</Alert>
            )}

            {preview.conflicts.length > 0 && (
              <Alert severity="warning">
                Conflicts for the nominated substitute:
                <ul style={{ margin: '4px 0 0 16px' }}>
                  {preview.conflicts.slice(0, 5).map((conflict, index) => (
                    <li key={index}>{JSON.stringify(conflict)}</li>
                  ))}
                </ul>
              </Alert>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                size="small"
                label="Substitute faculty"
                value={substituteId}
                onChange={(event) => setSubstituteChoice(event.target.value)}
              >
                {faculty.map((member) => (
                  <MenuItem key={member.id} value={member.id}>
                    {member.full_name || member.name || member.email}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                fullWidth
                size="small"
                label="Room override (optional)"
                value={roomId}
                onChange={(event) => setRoomId(event.target.value)}
              />
            </Stack>

            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>
                Affected periods ({selected.size}/{preview.affected.length})
              </Typography>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell />
                    <TableCell>Date</TableCell>
                    <TableCell>Period</TableCell>
                    <TableCell>Course</TableCell>
                    <TableCell>Section</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {preview.affected.map((item) => (
                    <TableRow key={`${item.entry_id}-${item.date}`}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          size="small"
                          checked={selected.has(item.entry_id)}
                          onChange={() => toggle(item.entry_id)}
                        />
                      </TableCell>
                      <TableCell>{item.date}</TableCell>
                      <TableCell>
                        P{item.period_number ?? '?'} · {item.period_start}–{item.period_end}
                      </TableCell>
                      <TableCell>
                        {item.course_code}
                        {item.is_lab && <Chip size="small" label="Lab" sx={{ ml: 1 }} />}
                      </TableCell>
                      <TableCell>{item.section_id}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {affectedDates.length > 0 && (
                <Typography variant="caption" color="text.secondary">
                  Dates: {affectedDates.join(', ')}
                </Typography>
              )}
            </Box>

            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {preview?.substitute_faculty_id && (
          <Button color="error" onClick={handleCancel} disabled={cancel.isPending}>
            Cancel Substitution
          </Button>
        )}
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="contained"
          onClick={handleAssign}
          disabled={!preview?.can_assign || !substituteId || selected.size === 0 || assign.isPending}
        >
          Assign
        </Button>
      </DialogActions>
    </Dialog>
  )
}
