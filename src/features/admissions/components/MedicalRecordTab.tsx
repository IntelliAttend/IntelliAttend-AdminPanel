import { Box, Button, Grid, IconButton, Stack, Typography } from '@mui/material'
import { HeartPulse, Plus, Stethoscope, Thermometer, Trash2 } from 'lucide-react'
import { useAdmissionEdit } from './AdmissionEditContext'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab, AdmissionDateField, AdmissionTextField } from './AdmissionSectionCard'
import type { AdmissionCreatePayload, StudentIllnessRecord, StudentMedicalObservation } from '../types'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
}

export default function MedicalRecordTab({ value, onChange, onSave, saving, readOnly = false }: Props) {
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))
  const noteText = value.medical_note?.notes ?? ''
  const observations = value.medical_observations ?? []
  const illnessRecords = value.illness_records ?? []

  const setNote = (notes: string) => onChange({ medical_note: { ...(value.medical_note ?? {}), notes } })
  const setObservations = (next: StudentMedicalObservation[]) => onChange({ medical_observations: next })
  const addObs = () => setObservations([...observations, { observed_on: '', obs_type: '', result: '' }])
  const updateObs = (i: number, patch: Partial<StudentMedicalObservation>) =>
    setObservations(observations.map((o, idx) => (idx === i ? { ...o, ...patch } : o)))
  const removeObs = (i: number) => setObservations(observations.filter((_, idx) => idx !== i))

  const setIllness = (next: StudentIllnessRecord[]) => onChange({ illness_records: next })
  const addIllness = () =>
    setIllness([...illnessRecords, { recorded_on: '', recorded_at: '', reported_by: '', illness_details: '', treatment_details: '', further_details: '', attachments: [] }])
  const updateIllness = (i: number, patch: Partial<StudentIllnessRecord>) =>
    setIllness(illnessRecords.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const removeIllness = (i: number) => setIllness(illnessRecords.filter((_, idx) => idx !== i))

  return (
    <AdmissionTab title="Medical record" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save medical record">
      <AdmissionSectionCard
        icon={Stethoscope}
        title="Medical notes"
        subtitle="Allergies, ongoing conditions or any medical context the school should know."
        tint="#ef4444"
        editKey="medical_notes" editArea="medical"
      >
        <AdmissionTextField
          size="small"
          label="Medical notes"
          fullWidth
          multiline
          minRows={3}
          value={noteText}
          onChange={(e) => setNote(e.target.value)}
         readOnly={readOnly} />
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={HeartPulse}
        title="Observations"
        subtitle="Measured observations such as height, weight or vision."
        tint="#8b5cf6"
        editKey="medical_observations" editArea="medical"
        action={(!editing('medical_observations') ? undefined : ((
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={addObs} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add observation
          </Button>
        )))}
      >
        {observations.length === 0 ? (
          <AdmissionEmptyState
            icon={HeartPulse}
            title="No observations recorded"
            hint={readOnly ? 'No observations recorded.' : 'Add a measured observation if available.'}
            action={(!editing('medical_observations') ? undefined : (<Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={addObs} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>Add observation</Button>))}
          />
        ) : (
          <Stack spacing={1.5}>
            {observations.map((o, i) => (
              <Box key={o.id ?? i} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>Observation {i + 1}</Typography>
                  {editing('medical_observations') && (<IconButton size="small" aria-label={`Remove observation ${i + 1}`} onClick={() => removeObs(i)} sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
                    <Trash2 size={14} />
                    </IconButton>)}
                </Stack>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <AdmissionDateField size="small" label="Observed on" value={o.observed_on ?? ''} onChange={(next) => updateObs(i, { observed_on: next || null })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <AdmissionTextField size="small" label="Type" fullWidth value={o.obs_type ?? ''} onChange={(e) => updateObs(i, { obs_type: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <AdmissionTextField size="small" label="Result" fullWidth value={o.result ?? ''} onChange={(e) => updateObs(i, { result: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                </Grid>
              </Box>
            ))}
          </Stack>
        )}
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={Thermometer}
        title="Illness records"
        subtitle="Incidents reported at school with treatment and follow-up details."
        tint="#f59e0b"
        editKey="medical_illness" editArea="medical"
        action={(!editing('medical_illness') ? undefined : ((
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={addIllness} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add illness record
          </Button>
        )))}
      >
        {illnessRecords.length === 0 ? (
          <AdmissionEmptyState
            icon={Thermometer}
            title="No illness records"
            hint={readOnly ? 'No illness records recorded.' : 'Add a record when a student reports an illness at school.'}
            action={(!editing('medical_illness') ? undefined : (<Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={addIllness} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>Add illness record</Button>))}
          />
        ) : (
          <Stack spacing={1.5}>
            {illnessRecords.map((r, i) => (
              <Box key={r.id ?? i} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>Illness record {i + 1}</Typography>
                  {editing('medical_illness') && (<IconButton size="small" aria-label={`Remove illness record ${i + 1}`} onClick={() => removeIllness(i)} sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
                    <Trash2 size={14} />
                    </IconButton>)}
                </Stack>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionDateField size="small" label="Recorded on" value={r.recorded_on ?? ''} onChange={(next) => updateIllness(i, { recorded_on: next || null })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionTextField size="small" type="time" label="Time" fullWidth slotProps={{ inputLabel: { shrink: true } }} value={r.recorded_at ?? ''} onChange={(e) => updateIllness(i, { recorded_at: e.target.value || null })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <AdmissionTextField size="small" label="Reported by" fullWidth value={r.reported_by ?? ''} onChange={(e) => updateIllness(i, { reported_by: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 9 }}>
                    <AdmissionTextField size="small" label="Illness details" fullWidth multiline minRows={2} value={r.illness_details ?? ''} onChange={(e) => updateIllness(i, { illness_details: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <AdmissionTextField size="small" label="Treatment details" fullWidth multiline minRows={2} value={r.treatment_details ?? ''} onChange={(e) => updateIllness(i, { treatment_details: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <AdmissionTextField size="small" label="Further details" fullWidth multiline minRows={2} value={r.further_details ?? ''} onChange={(e) => updateIllness(i, { further_details: e.target.value })}  readOnly={readOnly} />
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
