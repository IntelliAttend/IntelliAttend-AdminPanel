import { Box, Button, Grid, IconButton, Stack, Typography } from '@mui/material'
import { Plus, Trash2, UsersRound } from 'lucide-react'
import { useAdmissionEdit } from './AdmissionEditContext'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab, AdmissionTextField } from './AdmissionSectionCard'
import type { StudentSibling } from '../types'

interface Props {
  value: StudentSibling[]
  onChange: (next: StudentSibling[]) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
}

export default function SiblingTab({ value, onChange, onSave, saving, readOnly = false }: Props) {
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))
  const add = () => onChange([...value, { name: '', relation: '', course_studying: '', institution: '' }])
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const update = (i: number, patch: Partial<StudentSibling>) =>
    onChange(value.map((s, idx) => (idx === i ? { ...s, ...patch } : s)))

  return (
    <AdmissionTab title="Sibling" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save siblings">
      <AdmissionSectionCard
        icon={UsersRound}
        title="Siblings"
        subtitle="Brothers or sisters studying in this or another institution."
        tint="#ec4899"
        editKey="siblings" editArea="siblings"
        action={(!editing('siblings') ? undefined : ((
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={add} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add sibling
          </Button>
        )))}
      >
        {value.length === 0 ? (
          <AdmissionEmptyState
            icon={UsersRound}
            title="No siblings added"
            hint={readOnly ? 'No siblings recorded.' : 'Add a sibling if one is linked to this student.'}
            action={(!editing('siblings') ? undefined : (<Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={add} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>Add sibling</Button>))}
          />
        ) : (
          <Stack spacing={1.5}>
            {value.map((s, i) => (
              <Box key={s.id ?? i} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                    Sibling {i + 1}{s.name ? ` · ${s.name}` : ''}
                  </Typography>
                  {editing('siblings') && (<IconButton size="small" aria-label={`Remove sibling ${i + 1}`} onClick={() => remove(i)} sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
                    <Trash2 size={14} />
                    </IconButton>)}
                </Stack>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionTextField size="small" label="Name" fullWidth value={s.name} onChange={(e) => update(i, { name: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionTextField size="small" label="Relation" fullWidth value={s.relation ?? ''} onChange={(e) => update(i, { relation: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionTextField size="small" label="Course studying" fullWidth value={s.course_studying ?? ''} onChange={(e) => update(i, { course_studying: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionTextField size="small" label="Institution" fullWidth value={s.institution ?? ''} onChange={(e) => update(i, { institution: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                </Grid>
              </Box>
            ))}
          </Stack>
        )}
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
