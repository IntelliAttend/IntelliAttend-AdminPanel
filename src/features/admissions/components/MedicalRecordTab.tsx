import { Box, Button, Card, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import DateField from '@shared/components/DateField'
import type { AdmissionCreatePayload, StudentIllnessRecord, StudentMedicalObservation } from '../types'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
}

export default function MedicalRecordTab({ value, onChange, onSave, saving }: Props) {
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
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Medical record</Typography>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Medical notes</Typography>
      <TextField
        size="small"
        label="Medical notes"
        fullWidth
        multiline
        minRows={3}
        value={noteText}
        onChange={(e) => setNote(e.target.value)}
        sx={{ mb: 3 }}
      />

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Observations (Date / Type / Result)</Typography>
      <Card sx={{ mb: 3 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Result</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {observations.length === 0 ? (
              <TableRow><TableCell colSpan={4} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No observations.</Typography></TableCell></TableRow>
            ) : observations.map((o, i) => (
              <TableRow key={o.id ?? i}>
                <TableCell><DateField size="small" fullWidth={false} placeholder="Select date" sx={{ width: 140 }} value={o.observed_on ?? ''} onChange={(next) => updateObs(i, { observed_on: next || null })} /></TableCell>
                <TableCell><TextField size="small" value={o.obs_type ?? ''} onChange={(e) => updateObs(i, { obs_type: e.target.value })} /></TableCell>
                <TableCell><TextField size="small" value={o.result ?? ''} onChange={(e) => updateObs(i, { result: e.target.value })} /></TableCell>
                <TableCell><Button size="small" onClick={() => removeObs(i)}>Remove</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Box sx={{ p: 2 }}><Button size="small" variant="outlined" onClick={addObs}>Add observation</Button></Box>
      </Card>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Illness records</Typography>
      <Card sx={{ mb: 3 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Time</TableCell>
              <TableCell>Reported by</TableCell>
              <TableCell>Illness details</TableCell>
              <TableCell>Treatment details</TableCell>
              <TableCell>Further details</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {illnessRecords.length === 0 ? (
              <TableRow><TableCell colSpan={7} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No illness records.</Typography></TableCell></TableRow>
            ) : illnessRecords.map((r, i) => (
              <TableRow key={r.id ?? i}>
                <TableCell><DateField size="small" fullWidth={false} placeholder="Select date" sx={{ width: 140 }} value={r.recorded_on ?? ''} onChange={(next) => updateIllness(i, { recorded_on: next || null })} /></TableCell>
                <TableCell><TextField size="small" type="time" value={r.recorded_at ?? ''} onChange={(e) => updateIllness(i, { recorded_at: e.target.value || null })} InputLabelProps={{ shrink: true }} /></TableCell>
                <TableCell><TextField size="small" value={r.reported_by ?? ''} onChange={(e) => updateIllness(i, { reported_by: e.target.value })} /></TableCell>
                <TableCell><TextField size="small" value={r.illness_details ?? ''} onChange={(e) => updateIllness(i, { illness_details: e.target.value })} /></TableCell>
                <TableCell><TextField size="small" value={r.treatment_details ?? ''} onChange={(e) => updateIllness(i, { treatment_details: e.target.value })} /></TableCell>
                <TableCell><TextField size="small" value={r.further_details ?? ''} onChange={(e) => updateIllness(i, { further_details: e.target.value })} /></TableCell>
                <TableCell><Button size="small" onClick={() => removeIllness(i)}>Remove</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Box sx={{ p: 2 }}><Button size="small" variant="outlined" onClick={addIllness}>Add illness record</Button></Box>
      </Card>

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={onSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save medical record'}
        </Button>
      </Box>
    </Box>
  )
}
