import { Box, Button, Card, Checkbox, Grid, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import DateField from '@shared/components/DateField'
import type { StudentOfficeFlag, StudentOfficeUse } from '../types'

interface Props {
  value: StudentOfficeUse | null
  onChange: (next: StudentOfficeUse) => void
  onSave: () => void
  saving: boolean
}

const EMPTY: StudentOfficeUse = {
  admission_status: 'Admitted',
  hostel_allotted: false,
  transport_allotted: false,
  bus_route: '',
  stage: '',
  special_care: '',
  declaration: '',
  special_observations: '',
  special_instructions: '',
  fee_adjustments: '',
  remarks: ['', '', '', '', ''],
  flags: [],
}

export default function OfficeUseTab({ value, onChange, onSave, saving }: Props) {
  const v: StudentOfficeUse = { ...EMPTY, ...(value ?? {}), remarks: value?.remarks?.length ? value.remarks : EMPTY.remarks, flags: value?.flags ?? [] }
  const set = (patch: Partial<StudentOfficeUse>) => onChange({ ...v, ...patch })
  const remarks = [...(v.remarks ?? ['', '', '', '', ''])]
  while (remarks.length < 5) remarks.push('')

  const flags = v.flags ?? []
  const setFlags = (next: StudentOfficeFlag[]) => set({ flags: next })
  const addFlag = () => setFlags([...flags, { particular: '', kind: 'approval', approved: false, approval_date: null, issued_date: null, collected: false, collected_date: null, remarks: '' }])

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Office use</Typography>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Admission status" fullWidth SelectProps={{ native: true }} value={v.admission_status ?? ''} onChange={(e) => set({ admission_status: e.target.value })}>
            <option value="Admitted">Admitted</option>
            <option value="Pending">Pending</option>
            <option value="Waitlisted">Waitlisted</option>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Stage" fullWidth value={v.stage ?? ''} onChange={(e) => set({ stage: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Bus route" fullWidth value={v.bus_route ?? ''} onChange={(e) => set({ bus_route: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Checkbox checked={!!v.hostel_allotted} onChange={(e) => set({ hostel_allotted: e.target.checked })} />
            <Typography variant="body2">Hostel allotted</Typography>
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Checkbox checked={!!v.transport_allotted} onChange={(e) => set({ transport_allotted: e.target.checked })} />
            <Typography variant="body2">Transport allotted</Typography>
          </Stack>
        </Grid>
      </Grid>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Special care" fullWidth value={v.special_care ?? ''} onChange={(e) => set({ special_care: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Declaration" fullWidth value={v.declaration ?? ''} onChange={(e) => set({ declaration: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Special observations" fullWidth multiline minRows={2} value={v.special_observations ?? ''} onChange={(e) => set({ special_observations: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Special instructions" fullWidth multiline minRows={2} value={v.special_instructions ?? ''} onChange={(e) => set({ special_instructions: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Fee adjustments" fullWidth value={v.fee_adjustments ?? ''} onChange={(e) => set({ fee_adjustments: e.target.value })} /></Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Remarks (5)</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {remarks.slice(0, 5).map((r, i) => (
          <Grid key={i} size={{ xs: 12, sm: 6 }}>
            <TextField size="small" label={`Remark ${i + 1}`} fullWidth multiline minRows={2} value={r} onChange={(e) => { const next = [...remarks]; next[i] = e.target.value; set({ remarks: next.slice(0, 5) }) }} />
          </Grid>
        ))}
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Approval / collection flags</Typography>
      <Card sx={{ mb: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Particular</TableCell>
              <TableCell>Approved</TableCell>
              <TableCell>Approval date</TableCell>
              <TableCell>Issued date</TableCell>
              <TableCell>Collected</TableCell>
              <TableCell>Collected date</TableCell>
              <TableCell>Remarks</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {flags.map((f, i) => (
              <TableRow key={f.id ?? i}>
                <TableCell><TextField size="small" value={f.particular ?? ''} onChange={(e) => { const next = [...flags]; next[i] = { ...f, particular: e.target.value }; setFlags(next) }} /></TableCell>
                <TableCell><Checkbox checked={!!f.approved} onChange={(e) => { const next = [...flags]; next[i] = { ...f, approved: e.target.checked }; setFlags(next) }} /></TableCell>
                <TableCell><DateField size="small" fullWidth={false} placeholder="Select date" sx={{ width: 140 }} value={f.approval_date ?? ''} onChange={(next) => { const rows = [...flags]; rows[i] = { ...f, approval_date: next || null }; setFlags(rows) }} /></TableCell>
                <TableCell><DateField size="small" fullWidth={false} placeholder="Select date" sx={{ width: 140 }} value={f.issued_date ?? ''} onChange={(next) => { const rows = [...flags]; rows[i] = { ...f, issued_date: next || null }; setFlags(rows) }} /></TableCell>
                <TableCell><Checkbox checked={!!f.collected} onChange={(e) => { const next = [...flags]; next[i] = { ...f, collected: e.target.checked }; setFlags(next) }} /></TableCell>
                <TableCell><DateField size="small" fullWidth={false} placeholder="Select date" sx={{ width: 140 }} value={f.collected_date ?? ''} onChange={(next) => { const rows = [...flags]; rows[i] = { ...f, collected_date: next || null }; setFlags(rows) }} /></TableCell>
                <TableCell><TextField size="small" value={f.remarks ?? ''} onChange={(e) => { const next = [...flags]; next[i] = { ...f, remarks: e.target.value }; setFlags(next) }} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Box sx={{ p: 2 }}><Button size="small" variant="outlined" onClick={addFlag}>Add flag</Button></Box>
      </Card>

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={onSave} disabled={saving}>{saving ? 'Saving...' : 'Save office use'}</Button>
      </Box>
    </Box>
  )
}
