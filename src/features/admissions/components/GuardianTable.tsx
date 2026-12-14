import { Box, Button, IconButton, Table, TableBody, TableCell, TableHead, TableRow, TextField } from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'
import type { StudentGuardian } from '../types'

interface Props {
  value: StudentGuardian[]
  onChange: (next: StudentGuardian[]) => void
}

const RELATIONS = ['Father', 'Mother', 'Guardian', 'Brother', 'Sister', 'Uncle', 'Aunt', 'Grandfather', 'Grandmother', 'Other']

export default function GuardianTable({ value, onChange }: Props) {
  const add = () => onChange([...value, { name: '', is_primary: value.length === 0 }])
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const update = (i: number, patch: Partial<StudentGuardian>) =>
    onChange(value.map((g, idx) => (idx === i ? { ...g, ...patch } : g)))

  return (
    <Box>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Relation</TableCell>
            <TableCell>Name</TableCell>
            <TableCell>Occupation</TableCell>
            <TableCell>Qualification</TableCell>
            <TableCell>Annual income</TableCell>
            <TableCell>Mobile</TableCell>
            <TableCell>Land phone</TableCell>
            <TableCell>Email</TableCell>
            <TableCell>PAN (last 4)</TableCell>
            <TableCell>Primary</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {value.map((g, i) => (
            <TableRow key={i}>
              <TableCell>
                <TextField select size="small" value={g.relation ?? ''} onChange={(e) => update(i, { relation: e.target.value })} SelectProps={{ native: true }}>
                  <option value="">Select</option>
                  {RELATIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </TextField>
              </TableCell>
              <TableCell><TextField size="small" value={g.name} onChange={(e) => update(i, { name: e.target.value })} /></TableCell>
              <TableCell><TextField size="small" value={g.occupation ?? ''} onChange={(e) => update(i, { occupation: e.target.value })} /></TableCell>
              <TableCell><TextField size="small" value={g.qualification ?? ''} onChange={(e) => update(i, { qualification: e.target.value })} /></TableCell>
              <TableCell><TextField size="small" type="number" value={g.annual_income ?? ''} onChange={(e) => update(i, { annual_income: e.target.value ? Number(e.target.value) : null })} /></TableCell>
              <TableCell><TextField size="small" value={g.mobile_phone ?? ''} onChange={(e) => update(i, { mobile_phone: e.target.value })} /></TableCell>
              <TableCell><TextField size="small" value={g.land_phone ?? ''} onChange={(e) => update(i, { land_phone: e.target.value })} /></TableCell>
              <TableCell><TextField size="small" value={g.email ?? ''} onChange={(e) => update(i, { email: e.target.value })} /></TableCell>
              <TableCell><TextField size="small" value={g.pancard_no ?? ''} onChange={(e) => update(i, { pancard_no: e.target.value })} placeholder="••••••••XXXX" /></TableCell>
              <TableCell>
                <input type="checkbox" checked={!!g.is_primary} onChange={(e) => update(i, { is_primary: e.target.checked })} />
              </TableCell>
              <TableCell>
                <IconButton size="small" onClick={() => remove(i)}><Trash2 size={14} /></IconButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button size="small" startIcon={<Plus size={14} />} onClick={add} sx={{ mt: 1 }}>Add guardian</Button>
    </Box>
  )
}