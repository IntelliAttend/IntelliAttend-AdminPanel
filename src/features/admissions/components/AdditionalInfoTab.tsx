import { Box, Button, Grid, TextField, Typography } from '@mui/material'
import type { AdmissionCreatePayload, StudentAdditionalInfo } from '../types'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
}

const LANGUAGES = ['Telugu', 'Hindi', 'English', 'Tamil', 'Kannada', 'Malayalam', 'Marathi', 'Bengali', 'Gujarati', 'Punjabi', 'Urdu', 'Sanskrit', 'French', 'German', 'Other']
const RELIGIONS = ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Buddhist', 'Jain', 'Parsi', 'Other']
const CASTE_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other']

export default function AdditionalInfoTab({ value, onChange, onSave, saving }: Props) {
  const ai = value.additional_info ?? {}

  const set = (patch: Partial<StudentAdditionalInfo>) => {
    onChange({ additional_info: { ...ai, ...patch } as StudentAdditionalInfo })
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Additional info</Typography>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Identity & nationality</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Nationality" fullWidth value={ai.nationality ?? ''} onChange={(e) => set({ nationality: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Mother tongue" fullWidth value={ai.mother_tongue ?? ''} onChange={(e) => set({ mother_tongue: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Religion" fullWidth SelectProps={{ native: true }} value={ai.religion ?? ''} onChange={(e) => set({ religion: e.target.value || null })}>
            <option value="">Select</option>
            {RELIGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Caste category" fullWidth SelectProps={{ native: true }} value={ai.caste_category ?? ''} onChange={(e) => set({ caste_category: e.target.value || null })}>
            <option value="">Select</option>
            {CASTE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Caste" fullWidth value={ai.caste ?? ''} onChange={(e) => set({ caste: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="House" fullWidth value={ai.house ?? ''} onChange={(e) => set({ house: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Country" fullWidth value={ai.country ?? ''} onChange={(e) => set({ country: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="District" fullWidth value={ai.district ?? ''} onChange={(e) => set({ district: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Taluka" fullWidth value={ai.taluka ?? ''} onChange={(e) => set({ taluka: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Place of birth" fullWidth value={ai.place_of_birth ?? ''} onChange={(e) => set({ place_of_birth: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Child ID" fullWidth value={ai.child_id ?? ''} onChange={(e) => set({ child_id: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Primary admission no." fullWidth value={ai.primary_admn_no ?? ''} onChange={(e) => set({ primary_admn_no: e.target.value || null })} /></Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>PII identifiers (masked on read)</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Aadhaar card no." fullWidth value={ai.aadhaar_card_no ?? ''} onChange={(e) => set({ aadhaar_card_no: e.target.value || null })} placeholder="••••••••XXXX" /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="PAN / ration card no." fullWidth value={ai.pan_ration_card_no ?? ''} onChange={(e) => set({ pan_ration_card_no: e.target.value || null })} placeholder="••••••••XXXX" /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Father Aadhaar no." fullWidth value={ai.father_aadhaar_no ?? ''} onChange={(e) => set({ father_aadhaar_no: e.target.value || null })} placeholder="••••••••XXXX" /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Mother Aadhaar no." fullWidth value={ai.mother_aadhaar_no ?? ''} onChange={(e) => set({ mother_aadhaar_no: e.target.value || null })} placeholder="••••••••XXXX" /></Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Bank details</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Mother bank account no." fullWidth value={ai.mother_bank_acc_no ?? ''} onChange={(e) => set({ mother_bank_acc_no: e.target.value || null })} placeholder="••••••••XXXX" /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Bank name" fullWidth value={ai.bank_name ?? ''} onChange={(e) => set({ bank_name: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="APAAR ID" fullWidth value={ai.apaar_id ?? ''} onChange={(e) => set({ apaar_id: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="IFSC code" fullWidth value={ai.ifsc_code ?? ''} onChange={(e) => set({ ifsc_code: e.target.value || null })} placeholder="••••••••XXXX" /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Bank branch" fullWidth value={ai.bank_branch ?? ''} onChange={(e) => set({ bank_branch: e.target.value || null })} /></Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Languages & education</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="2nd language" fullWidth SelectProps={{ native: true }} value={ai.second_language ?? ''} onChange={(e) => set({ second_language: e.target.value || null })}>
            <option value="">Select</option>
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="3rd language" fullWidth SelectProps={{ native: true }} value={ai.third_language ?? ''} onChange={(e) => set({ third_language: e.target.value || null })}>
            <option value="">Select</option>
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="Previous school class" fullWidth value={ai.previous_school_class ?? ''} onChange={(e) => set({ previous_school_class: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="PEN no." fullWidth value={ai.pen_no ?? ''} onChange={(e) => set({ pen_no: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}><TextField size="small" label="NCC no." fullWidth value={ai.ncc_no ?? ''} onChange={(e) => set({ ncc_no: e.target.value || null })} /></Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Identification marks</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Identification mark 1" fullWidth value={ai.identification_mark_1 ?? ''} onChange={(e) => set({ identification_mark_1: e.target.value || null })} /></Grid>
        <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" label="Identification mark 2" fullWidth value={ai.identification_mark_2 ?? ''} onChange={(e) => set({ identification_mark_2: e.target.value || null })} /></Grid>
      </Grid>

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={onSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save additional info'}
        </Button>
      </Box>
    </Box>
  )
}