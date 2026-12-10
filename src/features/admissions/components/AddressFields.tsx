import { Box, Grid, TextField, Typography } from '@mui/material'
import type { StudentAddress } from '../types'

interface Props {
  kind: 'correspondence' | 'permanent'
  value: StudentAddress | undefined
  onChange: (next: StudentAddress) => void
}

export default function AddressFields({ kind, value, onChange }: Props) {
  const v = value ?? { kind }
  const set = (patch: Partial<StudentAddress>) => onChange({ ...v, kind, ...patch })
  const label = kind === 'correspondence' ? 'Correspondence address' : 'Permanent address'
  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>{label}</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" label="H.No" fullWidth value={v.house_no ?? ''} onChange={(e) => set({ house_no: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 8 }}><TextField size="small" label="Street" fullWidth value={v.street ?? ''} onChange={(e) => set({ street: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" label="City" fullWidth value={v.city ?? ''} onChange={(e) => set({ city: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" label="State" fullWidth value={v.state_name ?? ''} onChange={(e) => set({ state_name: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" label="Country" fullWidth value={v.country ?? ''} onChange={(e) => set({ country: e.target.value })} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" label="Pincode" fullWidth value={v.pincode ?? ''} onChange={(e) => set({ pincode: e.target.value })} /></Grid>
      </Grid>
    </Box>
  )
}