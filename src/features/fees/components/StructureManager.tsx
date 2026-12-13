import { useState } from 'react'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { Alert, Box, Button, Card, MenuItem, Select, Stack, TextField, Typography } from '@mui/material'
import { formatCurrency } from '@shared/utils/currency'
import { useCreateFeeStructure, useFeeStructures, useReviseFeeStructure } from '../hooks/useFees'
import { usePrograms } from '../../structure/api/useStructure'
import { useCampuses } from '../../structure/api/useStructure'
import { useTerminology } from '@hooks/useTerminology'
import { useSettings } from '@hooks/useApi'

export default function StructureManager() {
  const { data: structures = [], isLoading, isError } = useFeeStructures()
  const createStructure = useCreateFeeStructure()
  const reviseStructure = useReviseFeeStructure()
  const [form, setForm] = useState({ code: '', name: '', academic_year: '', programme_id: '', campus_id: '', service: '', lines: 'term1:25000' })
  const { data: programs = [] } = usePrograms()
  const { data: campuses = [] } = useCampuses()
  const { data: settings } = useSettings()
  const services = Array.isArray(settings?.admission_services)
    ? (settings?.admission_services as unknown[]).filter((x): x is string => typeof x === 'string')
    : ['DayScholar', 'Residential', 'Semi-Residential', 'Transport']
  const t = useTerminology()
  const [revise, setRevise] = useState({ structureId: '', name: '', lines: 'term1:25000' })
  const [msg, setMsg] = useState<string | null>(null)

  const parseLines = (raw: string) => raw.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    const [head_code, amount] = s.split(':')
    return { head_code: head_code.trim(), amount: Number(amount) }
  })

  const onCreate = async () => {
    setMsg(null)
    try {
      await createStructure.mutateAsync({
        code: form.code, name: form.name,
        academic_year: form.academic_year || null,
        programme_id: form.programme_id || null,
        campus_id: form.campus_id || null,
        service: form.service || null,
        lines: parseLines(form.lines),
      })
      setMsg('Structure created')
    } catch (e: any) { setMsg(apiErrorDetail(e, 'Failed to create structure')) }
  }
  const onRevise = async () => {
    setMsg(null)
    try {
      await reviseStructure.mutateAsync({ structureId: revise.structureId, name: revise.name || undefined, lines: parseLines(revise.lines) })
      setMsg('Structure revised')
    } catch (e: any) { setMsg(apiErrorDetail(e, 'Failed to revise structure')) }
  }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('Failed') ? 'error' : 'success'}>{msg}</Alert>}
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Create structure</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap">
          <TextField size="small" label="Code" value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} />
          <TextField size="small" label="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <TextField size="small" label="Academic year" value={form.academic_year} onChange={e => setForm({ ...form, academic_year: e.target.value })} />
          <Select size="small" value={form.programme_id} onChange={e => setForm({ ...form, programme_id: e.target.value })} displayEmpty sx={{ minWidth: 180 }}>
            <MenuItem value="">All {t.programs.toLowerCase()}</MenuItem>
            {programs.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </Select>
          <Select size="small" value={form.campus_id} onChange={e => setForm({ ...form, campus_id: e.target.value })} displayEmpty sx={{ minWidth: 150 }}>
            <MenuItem value="">All campuses</MenuItem>
            {campuses.map(c => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </Select>
          <Select size="small" value={form.service} onChange={e => setForm({ ...form, service: e.target.value })} displayEmpty sx={{ minWidth: 160 }}>
            <MenuItem value="">All services</MenuItem>
            {services.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </Select>
          <TextField size="small" label="Lines head:amount,..." value={form.lines} onChange={e => setForm({ ...form, lines: e.target.value })} helperText="Negative amount on a head = discount line" sx={{ minWidth: 280 }} />
          <Button variant="contained" onClick={onCreate} disabled={createStructure.isPending}>Create</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Revise structure</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap">
          <TextField size="small" label="Structure ID" value={revise.structureId} onChange={e => setRevise({ ...revise, structureId: e.target.value })} />
          <TextField size="small" label="New name (optional)" value={revise.name} onChange={e => setRevise({ ...revise, name: e.target.value })} />
          <TextField size="small" label="Lines head:amount,..." value={revise.lines} onChange={e => setRevise({ ...revise, lines: e.target.value })} helperText="Negative amount on a head = discount line" sx={{ minWidth: 280 }} />
          <Button variant="contained" onClick={onRevise} disabled={reviseStructure.isPending}>Revise</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Structures</Typography>
        {isLoading && <Typography>Loading...</Typography>}
        {isError && <Typography color="error">Failed to load structures.</Typography>}
        {structures.map(s => (
          <Box key={s.id} sx={{ mb: 1, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="body2">
              <b>{s.code}</b> - {s.name} - {s.service || 'All services'} - {s.academic_year ?? '-'} - total {formatCurrency(s.total, s.currency_code ?? 'INR')}
              {(s.discount_total ?? 0) < 0 ? ` (discount ${formatCurrency(Math.abs(s.discount_total ?? 0), s.currency_code ?? 'INR')})` : ''}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              version {s.version ?? '-'} - effective {s.effective_from ?? '-'} to {s.effective_to ?? 'open'}
              {s.superseded_by_id ? ` - superseded by ${s.superseded_by_id}` : ''} - id {s.id}
            </Typography>
          </Box>
        ))}
        {!isLoading && structures.length === 0 && <Typography color="text.secondary">No structures yet.</Typography>}
      </Card>
    </Stack>
  )
}
