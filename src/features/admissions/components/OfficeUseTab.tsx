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
import { BadgeCheck, ClipboardList, FileText, MessageSquare, Plus, Trash2 } from 'lucide-react'
import { useAdmissionEdit } from './AdmissionEditContext'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab, AdmissionDateField, AdmissionTextField } from './AdmissionSectionCard'
import type { StudentOfficeFlag, StudentOfficeUse } from '../types'

interface Props {
  value: StudentOfficeUse | null
  onChange: (next: StudentOfficeUse) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
  facilitiesReadOnly?: boolean
}

const EMPTY: StudentOfficeUse = {
  admission_status: 'Admitted',
  hostel_allotted: false,
  transport_allotted: false,
  bus_route: '',
  stage: '',
  special_care: '',
  declaration: '',
  special_observations: '',
  special_instructions: '',
  fee_adjustments: '',
  remarks: ['', '', '', '', ''],
  flags: [],
}

export default function OfficeUseTab({ value, onChange, onSave, saving, readOnly = false, facilitiesReadOnly = false }: Props) {
  const theme = useTheme()
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))
  const isDark = theme.palette.mode === 'dark'
  const v: StudentOfficeUse = { ...EMPTY, ...(value ?? {}), remarks: value?.remarks?.length ? value.remarks : EMPTY.remarks, flags: value?.flags ?? [] }
  const set = (patch: Partial<StudentOfficeUse>) => onChange({ ...v, ...patch })
  const remarks = [...(v.remarks ?? ['', '', '', '', ''])]
  while (remarks.length < 5) remarks.push('')

  const flags = v.flags ?? []
  const setFlags = (next: StudentOfficeFlag[]) => set({ flags: next })
  const updateFlag = (i: number, patch: Partial<StudentOfficeFlag>) => {
    const next = [...flags]
    next[i] = { ...flags[i], ...patch }
    setFlags(next)
  }
  const addFlag = () => setFlags([...flags, { particular: '', kind: 'approval', approved: false, approval_date: null, issued_date: null, collected: false, collected_date: null, remarks: '' }])

  const facilityToggle = (
    checked: boolean,
    onToggle: (next: boolean) => void,
    label: string,
    ariaLabel: string,
  ) => (
    <Box sx={{
      display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, py: 1,
      borderRadius: 2.25, border: '1px solid',
      borderColor: checked ? alpha('#0ea5e9', 0.45) : 'divider',
      bgcolor: checked ? alpha('#0ea5e9', isDark ? 0.14 : 0.05) : 'background.paper',
    }}>
      <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>{label}</Typography>
      {(facilitiesReadOnly || !editing('office_facilities')) ? (
        <Typography variant="body2" sx={{ fontWeight: 700, flexShrink: 0 }}>{checked ? 'Yes' : 'No'}</Typography>
      ) : (
        <Switch
          size="small"
          checked={checked}
          onChange={(e) => onToggle(e.target.checked)}
          slotProps={{ input: { 'aria-label': ariaLabel } }}
        />
      )}
    </Box>
  )

  return (
    <AdmissionTab title="Office use" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save office use">
      <AdmissionSectionCard
        icon={ClipboardList}
        title="Admission & facilities"
        subtitle="Office status and current hostel / transport allotment."
        tint="#0ea5e9"
        editKey="office_facilities" editArea={['office_use', 'hostel_transport']}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField select size="small" label="Admission status" fullWidth value={v.admission_status ?? ''} onChange={(e) => set({ admission_status: e.target.value })} readOnly={readOnly}>
              <MenuItem value="Admitted">Admitted</MenuItem>
              <MenuItem value="Pending">Pending</MenuItem>
              <MenuItem value="Waitlisted">Waitlisted</MenuItem>
              {v.admission_status && !['Admitted', 'Pending', 'Waitlisted'].includes(v.admission_status) && (
                <MenuItem value={v.admission_status}>{v.admission_status}</MenuItem>
              )}
            </AdmissionTextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Stage" fullWidth value={v.stage ?? ''} onChange={(e) => set({ stage: e.target.value })}  readOnly={readOnly || facilitiesReadOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Bus route" fullWidth value={v.bus_route ?? ''} onChange={(e) => set({ bus_route: e.target.value })}  readOnly={readOnly || facilitiesReadOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            {facilityToggle(Boolean(v.hostel_allotted), (next) => set({ hostel_allotted: next }), 'Hostel allotted', 'Office hostel allotted')}
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            {facilityToggle(Boolean(v.transport_allotted), (next) => set({ transport_allotted: next }), 'Transport allotted', 'Office transport allotted')}
          </Grid>
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={FileText}
        title="Office notes & care"
        subtitle="Special care, declarations and fee adjustments recorded by the office."
        tint="#8b5cf6"
        editKey="office_notes" editArea="office_use"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Special care" fullWidth value={v.special_care ?? ''} onChange={(e) => set({ special_care: e.target.value })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Declaration" fullWidth value={v.declaration ?? ''} onChange={(e) => set({ declaration: e.target.value })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Special observations" fullWidth multiline minRows={2} value={v.special_observations ?? ''} onChange={(e) => set({ special_observations: e.target.value })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Special instructions" fullWidth multiline minRows={2} value={v.special_instructions ?? ''} onChange={(e) => set({ special_instructions: e.target.value })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Fee adjustments" fullWidth value={v.fee_adjustments ?? ''} onChange={(e) => set({ fee_adjustments: e.target.value })}  readOnly={readOnly} />
          </Grid>
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={MessageSquare}
        title="Remarks"
        subtitle="Up to five office remarks."
        tint="#f59e0b"
        editKey="office_remarks" editArea="office_use"
      >
        <Grid container spacing={2}>
          {remarks.slice(0, 5).map((r, i) => (
            <Grid key={i} size={{ xs: 12, sm: 6 }}>
              <AdmissionTextField
                size="small"
                label={`Remark ${i + 1}`}
                fullWidth
                multiline
                minRows={2}
                value={r}
                onChange={(e) => { const next = [...remarks]; next[i] = e.target.value; set({ remarks: next.slice(0, 5) }) }}
               readOnly={readOnly} />
            </Grid>
          ))}
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={BadgeCheck}
        title="Approval / collection flags"
        subtitle="Track approvals, issued items and collections for this student."
        tint="#0d9488"
        editKey="office_flags" editArea="office_use"
        action={(!editing('office_flags') ? undefined : ((
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={addFlag} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add flag
          </Button>
        )))}
      >
        {flags.length === 0 ? (
          <AdmissionEmptyState
            icon={BadgeCheck}
            title="No approval / collection flags"
            hint={readOnly ? 'No flags recorded.' : 'Add a flag to track an item.'}
            action={(!editing('office_flags') ? undefined : (<Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={addFlag} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>Add flag</Button>))}
          />
        ) : (
          <Stack spacing={1.5}>
            {flags.map((f, i) => (
              <Box key={f.id ?? i} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1, flexWrap: 'wrap', rowGap: 0.5 }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                    Flag {i + 1}{f.particular ? ` · ${f.particular}` : ''}
                  </Typography>
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    {(readOnly || !editing('office_flags')) ? (
                      <>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Approved: {f.approved ? 'Yes' : 'No'} · Collected: {f.collected ? 'Yes' : 'No'}</Typography>
                      </>
                    ) : (
                      <>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Approved</Typography>
                        <Switch size="small" checked={!!f.approved} onChange={(e) => updateFlag(i, { approved: e.target.checked })} slotProps={{ input: { 'aria-label': `Flag ${i + 1} approved` } }} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Collected</Typography>
                        <Switch size="small" checked={!!f.collected} onChange={(e) => updateFlag(i, { collected: e.target.checked })} slotProps={{ input: { 'aria-label': `Flag ${i + 1} collected` } }} />
                      </>
                    )}
                    {editing('office_flags') && (<IconButton size="small" aria-label={`Remove flag ${i + 1}`} onClick={() => setFlags(flags.filter((_, idx) => idx !== i))} sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
                      <Trash2 size={14} />
                    </IconButton>)}
                  </Stack>
                </Stack>
                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <AdmissionTextField size="small" label="Particular" fullWidth value={f.particular ?? ''} onChange={(e) => updateFlag(i, { particular: e.target.value })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <AdmissionDateField size="small" label="Approval date" value={f.approval_date ?? ''} onChange={(next) => updateFlag(i, { approval_date: next || null })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <AdmissionDateField size="small" label="Issued date" value={f.issued_date ?? ''} onChange={(next) => updateFlag(i, { issued_date: next || null })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                    <AdmissionDateField size="small" label="Collected date" value={f.collected_date ?? ''} onChange={(next) => updateFlag(i, { collected_date: next || null })}  readOnly={readOnly} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 8 }}>
                    <AdmissionTextField size="small" label="Remarks" fullWidth value={f.remarks ?? ''} onChange={(e) => updateFlag(i, { remarks: e.target.value })}  readOnly={readOnly} />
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
