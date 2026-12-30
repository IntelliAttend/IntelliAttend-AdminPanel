import { Box, Button, Stack, Typography } from '@mui/material'
import { History, MessageSquarePlus, StickyNote } from 'lucide-react'
import { useState } from 'react'
import { useAdmissionEdit } from './AdmissionEditContext'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab, AdmissionTextField } from './AdmissionSectionCard'
import type { StudentNote } from '../types'

interface Props {
  value: StudentNote[]
  onChange: (next: StudentNote[]) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
}

export default function NotesTab({ value, onChange, onSave, saving, readOnly = false }: Props) {
  const [draft, setDraft] = useState('')
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))

  const addNote = () => {
    const text = draft.trim()
    if (!text) return
    onChange([...value, { note_text: text }])
    setDraft('')
  }

  return (
    <AdmissionTab title="Notes" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save notes">
      {editing('notes') && (
        <AdmissionSectionCard
          icon={MessageSquarePlus}
          title="Add note"
          subtitle="Notes are kept as a running log for this admission."
          tint="#6366f1"
        >
          <AdmissionTextField
            size="small"
            label="New note"
            fullWidth
            multiline
            minRows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            readOnly={false}
          />
          <Box sx={{ mt: 1.5, display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<MessageSquarePlus size={14} />}
              onClick={addNote}
              disabled={!draft.trim()}
              sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
            >
              Add note
            </Button>
          </Box>
        </AdmissionSectionCard>
      )}

      <AdmissionSectionCard
        icon={History}
        title="Notes history"
        subtitle={`${value.length} note${value.length === 1 ? '' : 's'} recorded`}
        tint="#f59e0b"
        editKey="notes" editArea="notes"
      >
        {value.length === 0 ? (
          <AdmissionEmptyState
            icon={StickyNote}
            title="No notes yet"
            hint={readOnly ? 'No notes were recorded.' : 'Add the first note using the section above.'}
          />
        ) : (
          <Stack spacing={1.25}>
            {value.map((n, i) => (
              <Box key={n.id ?? i} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontWeight: 500, lineHeight: 1.55 }}>
                  {n.note_text}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  {n.created_at ? n.created_at.slice(0, 10) : '—'}
                  {n.recorded_by ? ` · ${n.recorded_by}` : ''}
                </Typography>
              </Box>
            ))}
          </Stack>
        )}
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
