import { Box, Grid, Stack, Typography, alpha, useTheme } from '@mui/material'
import { Building2, Home } from 'lucide-react'
import { AdmissionTextField } from './AdmissionSectionCard'
import type { StudentAddress } from '../types'

interface Props {
  kind: 'correspondence' | 'permanent'
  value: StudentAddress | undefined
  onChange: (next: StudentAddress) => void
  readOnly?: boolean
}

export default function AddressFields({ kind, value, onChange, readOnly = false }: Props) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const v = value ?? { kind }
  const set = (patch: Partial<StudentAddress>) => onChange({ ...v, kind, ...patch })
  const label = kind === 'correspondence' ? 'Correspondence address' : 'Permanent address'
  const Icon = kind === 'correspondence' ? Home : Building2
  const tint = kind === 'correspondence' ? '#0d9488' : '#6366f1'

  return (
    <Box sx={{ borderRadius: 2.5, border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{
          px: 1.75, py: 1.1,
          borderBottom: '1px solid', borderColor: 'divider',
          bgcolor: isDark ? alpha('#fff', 0.02) : '#fafbfc',
        }}
      >
        <Box sx={{
          width: 28, height: 28, borderRadius: 1.5, flexShrink: 0,
          display: 'grid', placeItems: 'center',
          bgcolor: alpha(tint, isDark ? 0.2 : 0.1), color: tint,
        }}>
          <Icon size={14} />
        </Box>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography>
      </Stack>
      <Grid container spacing={1.5} sx={{ p: 1.75 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <AdmissionTextField size="small" label="H.No" fullWidth value={v.house_no ?? ''} onChange={(e) => set({ house_no: e.target.value })}  readOnly={readOnly} />
        </Grid>
        <Grid size={{ xs: 12, sm: 8 }}>
          <AdmissionTextField size="small" label="Street" fullWidth value={v.street ?? ''} onChange={(e) => set({ street: e.target.value })}  readOnly={readOnly} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <AdmissionTextField size="small" label="City" fullWidth value={v.city ?? ''} onChange={(e) => set({ city: e.target.value })}  readOnly={readOnly} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <AdmissionTextField size="small" label="State" fullWidth value={v.state_name ?? ''} onChange={(e) => set({ state_name: e.target.value })}  readOnly={readOnly} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <AdmissionTextField size="small" label="Country" fullWidth value={v.country ?? ''} onChange={(e) => set({ country: e.target.value })}  readOnly={readOnly} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <AdmissionTextField size="small" label="Pincode" fullWidth value={v.pincode ?? ''} onChange={(e) => set({ pincode: e.target.value })}  readOnly={readOnly} />
        </Grid>
      </Grid>
    </Box>
  )
}
