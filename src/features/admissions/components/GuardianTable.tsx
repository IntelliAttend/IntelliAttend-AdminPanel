import {
  Box,
  Button,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { Plus, Trash2, UserPlus, Users } from 'lucide-react'
import { AdmissionTextField } from './AdmissionSectionCard'
import type { StudentGuardian } from '../types'

interface Props {
  value: StudentGuardian[]
  onChange: (next: StudentGuardian[]) => void
  readOnly?: boolean
}

const RELATIONS = ['Father', 'Mother', 'Guardian', 'Brother', 'Sister', 'Uncle', 'Aunt', 'Grandfather', 'Grandmother', 'Other']
const TEAL = '#0d9488'

export default function GuardianTable({ value, onChange, readOnly = false }: Props) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const add = () => onChange([...value, { name: '', is_primary: value.length === 0 }])
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const update = (i: number, patch: Partial<StudentGuardian>) =>
    onChange(value.map((g, idx) => (idx === i ? { ...g, ...patch } : g)))

  if (value.length === 0) {
    return (
      <Box sx={{
        px: 2, py: 3.5, borderRadius: 2.5, border: '1.5px dashed', borderColor: 'divider',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, textAlign: 'center',
      }}>
        <UserPlus size={22} style={{ opacity: 0.45 }} />
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>No guardians added yet</Typography>
          <Typography variant="caption" color="text.secondary">Add a parent or guardian contact for this student.</Typography>
        </Box>
        {!readOnly && (
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={add} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add guardian
          </Button>
        )}
      </Box>
    )
  }

  return (
    <Stack spacing={1.5}>
      {value.map((g, i) => {
        const primary = Boolean(g.is_primary)
        return (
          <Box
            key={g.id ?? i}
            sx={{
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: primary ? alpha(TEAL, 0.45) : 'divider',
              bgcolor: primary ? alpha(TEAL, isDark ? 0.08 : 0.035) : 'background.paper',
              overflow: 'hidden',
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{
                px: 1.75, py: 1.1,
                borderBottom: '1px solid', borderColor: 'divider',
                bgcolor: isDark ? alpha('#fff', 0.02) : '#fafbfc',
              }}
            >
              <Box sx={{
                width: 28, height: 28, borderRadius: 1.5, flexShrink: 0,
                display: 'grid', placeItems: 'center',
                bgcolor: alpha(TEAL, isDark ? 0.2 : 0.1), color: TEAL,
              }}>
                <Users size={14} />
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>
                Guardian {i + 1}
                {g.name ? <Box component="span" sx={{ fontWeight: 500, color: 'text.secondary' }}>{` · ${g.name}`}</Box> : null}
              </Typography>
              {readOnly ? (
                primary && <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Primary</Typography>
              ) : (
                <>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Primary</Typography>
                    <Switch
                      size="small"
                      checked={primary}
                      onChange={(e) => update(i, { is_primary: e.target.checked })}
                      slotProps={{ input: { 'aria-label': `Guardian ${i + 1} primary contact` } }}
                    />
                  </Stack>
                  <IconButton
                    size="small"
                    aria-label={`Remove guardian ${i + 1}`}
                    onClick={() => remove(i)}
                    sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
                  >
                    <Trash2 size={15} />
                  </IconButton>
                </>
              )}
            </Stack>

            <Grid container spacing={1.5} sx={{ p: 1.75 }}>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField select size="small" label="Relation" fullWidth value={g.relation ?? ''} onChange={(e) => update(i, { relation: e.target.value })} readOnly={readOnly}>
                  <MenuItem value="">Select relation</MenuItem>
                  {g.relation && !RELATIONS.includes(g.relation) && (
                    <MenuItem value={g.relation}>{g.relation}</MenuItem>
                  )}
                  {RELATIONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                </AdmissionTextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Name" fullWidth value={g.name} onChange={(e) => update(i, { name: e.target.value })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Occupation" fullWidth value={g.occupation ?? ''} onChange={(e) => update(i, { occupation: e.target.value })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Qualification" fullWidth value={g.qualification ?? ''} onChange={(e) => update(i, { qualification: e.target.value })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Annual income" type="number" fullWidth value={g.annual_income ?? ''} onChange={(e) => update(i, { annual_income: e.target.value ? Number(e.target.value) : null })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Mobile" fullWidth value={g.mobile_phone ?? ''} onChange={(e) => update(i, { mobile_phone: e.target.value })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Land phone" fullWidth value={g.land_phone ?? ''} onChange={(e) => update(i, { land_phone: e.target.value })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="Email" fullWidth value={g.email ?? ''} onChange={(e) => update(i, { email: e.target.value })}  readOnly={readOnly} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <AdmissionTextField size="small" label="PAN (last 4)" fullWidth value={g.pancard_no ?? ''} onChange={(e) => update(i, { pancard_no: e.target.value })} placeholder="••••••••XXXX"  readOnly={readOnly} />
              </Grid>
            </Grid>
          </Box>
        )
      })}
      <Box>
        {!readOnly && (
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={add} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add guardian
          </Button>
        )}
      </Box>
    </Stack>
  )
}
