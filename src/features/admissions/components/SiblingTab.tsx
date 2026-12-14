import { Box, Button, Card, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import type { StudentSibling } from '../types'

interface Props {
  value: StudentSibling[]
  onChange: (next: StudentSibling[]) => void
  onSave: () => void
  saving: boolean
}

export default function SiblingTab({ value, onChange, onSave, saving }: Props) {
  const add = () => onChange([...value, { name: '', relation: '', course_studying: '', institution: '' }])
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const update = (i: number, patch: Partial<StudentSibling>) =>
    onChange(value.map((s, idx) => (idx === i ? { ...s, ...patch } : s)))

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Sibling</Typography>
      <Card>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Relation</TableCell>
              <TableCell>Course studying</TableCell>
              <TableCell>Institution</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {value.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No siblings added.</Typography>
                </TableCell>
              </TableRow>
            ) : (
              value.map((s, i) => (
                <TableRow key={s.id ?? i}>
                  <TableCell><TextField size="small" value={s.name} onChange={(e) => update(i, { name: e.target.value })} /></TableCell>
                  <TableCell><TextField size="small" value={s.relation ?? ''} onChange={(e) => update(i, { relation: e.target.value })} /></TableCell>
                  <TableCell><TextField size="small" value={s.course_studying ?? ''} onChange={(e) => update(i, { course_studying: e.target.value })} /></TableCell>
                  <TableCell><TextField size="small" value={s.institution ?? ''} onChange={(e) => update(i, { institution: e.target.value })} /></TableCell>
                  <TableCell><Button size="small" onClick={() => remove(i)}>Remove</Button></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Box sx={{ p: 2, display: 'flex', gap: 1, justifyContent: 'space-between' }}>
          <Button size="small" variant="outlined" onClick={add}>Add sibling</Button>
          <Button size="small" variant="contained" onClick={onSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save siblings'}
          </Button>
        </Box>
      </Card>
    </Box>
  )
}
