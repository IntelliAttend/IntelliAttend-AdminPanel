import { Box, Button, Grid, TextField, Typography } from '@mui/material'
import { useSections } from '@hooks/useApi'
import { useCampuses } from '../../structure/api/useStructure'
import type { AdmissionCreatePayload, StudentAddress } from '../types'
import GuardianTable from './GuardianTable'
import AddressFields from './AddressFields'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
}

const CATEGORIES = ['DayScholar', 'Residential', 'Transport']
const ADMISSION_TYPES = ['Regular', 'Lateral', 'Transfer', 'Management']

export default function AdmissionInfoTab({ value, onChange, onSave, saving }: Props) {
  const { data: sections = [] } = useSections()
  const { data: campuses = [] } = useCampuses()
  const programs = Array.from(new Set(sections.map((s: any) => s.program_id).filter(Boolean)))

  const correspondence = value.addresses?.find((a) => a.kind === 'correspondence')
  const permanent = value.addresses?.find((a) => a.kind === 'permanent')

  const setAddresses = (next: StudentAddress[]) => onChange({ addresses: next })



  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Admission info</Typography>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Identity & placement</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Admission date" type="date" fullWidth InputLabelProps={{ shrink: true }} value={value.admission_date ?? ''} onChange={(e) => onChange({ admission_date: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Branch (board)" fullWidth value={value.branch ?? ''} onChange={(e) => onChange({ branch: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Category" fullWidth SelectProps={{ native: true }} value={value.category ?? ''} onChange={(e) => onChange({ category: (e.target.value || null) as AdmissionCreatePayload['category'] })}>
            <option value="">Select category</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Study session" fullWidth value={value.study_session ?? ''} onChange={(e) => onChange({ study_session: e.target.value || null })} placeholder="2026-27" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Date of joining" type="date" fullWidth InputLabelProps={{ shrink: true }} value={value.date_of_joining ?? ''} onChange={(e) => onChange({ date_of_joining: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Student mobile" fullWidth value={value.student_mobile ?? ''} onChange={(e) => onChange({ student_mobile: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Student email" fullWidth value={value.student_email ?? ''} onChange={(e) => onChange({ student_email: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Performance contact" fullWidth value={value.performance_contact ?? ''} onChange={(e) => onChange({ performance_contact: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Emergency contact" fullWidth value={value.emergency_contact ?? ''} onChange={(e) => onChange({ emergency_contact: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Contact emails" fullWidth value={value.contact_emails ?? ''} onChange={(e) => onChange({ contact_emails: e.target.value || null })} />
        </Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Student name</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="First name" fullWidth value={value.first_name ?? ''} onChange={(e) => onChange({ first_name: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Middle name" fullWidth value={value.middle_name ?? ''} onChange={(e) => onChange({ middle_name: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Last name" fullWidth value={value.last_name ?? ''} onChange={(e) => onChange({ last_name: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Student name (canonical) *" fullWidth required value={value.student_name} onChange={(e) => onChange({ student_name: e.target.value })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Admission type" fullWidth SelectProps={{ native: true }} value={value.admission_type ?? ''} onChange={(e) => onChange({ admission_type: e.target.value || null })}>
            <option value="">Select type</option>
            {ADMISSION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Campus" fullWidth SelectProps={{ native: true }} value={value.campus_id ?? ''} onChange={(e) => onChange({ campus_id: e.target.value || null })}>
            <option value="">Select campus</option>
            {campuses.map((c: any) => <option key={c.id} value={c.id}>{c.name ?? c.code ?? c.id}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Programme" fullWidth SelectProps={{ native: true }} value={value.programme_id ?? ''} onChange={(e) => onChange({ programme_id: e.target.value || null })}>
            <option value="">Select programme</option>
            {programs.map((p: string) => <option key={p} value={p}>{p}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Section" fullWidth SelectProps={{ native: true }} value={value.section_id ?? ''} onChange={(e) => onChange({ section_id: e.target.value || null })}>
            <option value="">Select section</option>
            {sections.filter((s: any) => !value.programme_id || s.program_id === value.programme_id).map((s: any) => <option key={s.id} value={s.id}>{s.name ?? s.id}</option>)}
          </TextField>
        </Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Guardians</Typography>
      <GuardianTable value={value.guardians ?? []} onChange={(g) => onChange({ guardians: g })} />

      <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 3, mb: 1.5, color: 'text.secondary' }}>Addresses</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <AddressFields kind="correspondence" value={correspondence} onChange={(a) => {
            const rest = (value.addresses ?? []).filter((x) => x.kind !== 'correspondence')
            setAddresses([...rest, a])
          }} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <AddressFields kind="permanent" value={permanent} onChange={(a) => {
            const rest = (value.addresses ?? []).filter((x) => x.kind !== 'permanent')
            setAddresses([...rest, a])
          }} />
        </Grid>
      </Grid>

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={onSave} disabled={saving || !value.student_name.trim()}>
          {saving ? 'Saving...' : 'Save admission info'}
        </Button>
      </Box>
    </Box>
  )
}