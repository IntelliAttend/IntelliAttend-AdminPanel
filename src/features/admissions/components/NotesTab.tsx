import { Box, Button, Card, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import type { StudentNote } from '../types'

interface Props {
  value: StudentNote[]
  onChange: (next: StudentNote[]) => void
  onSave: () => void
  saving: boolean
}

export default function NotesTab({ value, onChange, onSave, saving }: Props) {
  const [draft, setDraft] = useState('')

  const addNote = () => {
    const text = draft.trim()
    if (!text) return
    onChange([...value, { note_text: text }])
    setDraft('')
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Notes</Typography>

      <Card sx={{ p: 2, mb: 3 }}>
        <TextField
          size="small"
          label="Add note"
          fullWidth
          multiline
          minRows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          sx={{ mb: 1.5 }}
        />
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <Button size="small" variant="outlined" onClick={addNote} disabled={!draft.trim()}>Add note</Button>
          <Button size="small" variant="contained" onClick={onSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save notes'}
          </Button>
        </Box>
      </Card>

      <Card>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Note</TableCell>
              <TableCell>Recorded by</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {value.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No notes yet.</Typography>
                </TableCell>
              </TableRow>
            ) : (
              value.map((n, i) => (
                <TableRow key={n.id ?? i}>
                  <TableCell>{n.created_at ? n.created_at.slice(0, 10) : '—'}</TableCell>
                  <TableCell sx={{ whiteSpace: 'pre-wrap' }}>{n.note_text}</TableCell>
                  <TableCell>{n.recorded_by ?? '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </Box>
  )
}
