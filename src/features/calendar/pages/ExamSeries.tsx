import React, { useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { Check, Pencil, Plus } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useCreateExamSeries, useExamSeries, useUpdateExamSeries,
  type CalendarExamSeries, type CalendarExamSeriesPayload,
} from '@hooks/useApi'

const today = new Date().toISOString().slice(0, 10)

const emptyForm: CalendarExamSeriesPayload = {
  code: '', name: '', term_id: '', exam_kind: 'regular',
  starts_on: today, ends_on: today, fee_start_on: '', fee_end_on: '',
  eligible_batches: [], session_windows: ['FN', 'AN'],
  result_release_at: '', result_release_note: '', status: 'draft', source_notice_ref: '',
}

const ExamSeries: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brand = '#6366f1'

  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<CalendarExamSeriesPayload>(emptyForm)
  const [batches, setBatches] = useState('')
  const [windows, setWindows] = useState('FN,AN')
  const [error, setError] = useState('')

  const { data: series = [] } = useExamSeries()
  const createMutation = useCreateExamSeries()
  const updateMutation = useUpdateExamSeries()

  const setField = (field: keyof CalendarExamSeriesPayload, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const openForm = (row?: CalendarExamSeries) => {
    setError('')
    setEditingId(row?.id ?? null)
    setBatches(row?.eligible_batches?.join(',') || '')
    setWindows(row?.session_windows?.join(',') || 'FN,AN')
    setForm(row ? {
      code: row.code, name: row.name, term_id: row.term_id, exam_kind: row.exam_kind,
      regulation_id: row.regulation_id, program_id: row.program_id,
      starts_on: row.starts_on, ends_on: row.ends_on,
      fee_start_on: row.fee_start_on || '', fee_end_on: row.fee_end_on || '',
      eligible_batches: row.eligible_batches, session_windows: row.session_windows,
      result_release_at: row.result_release_at || '', result_release_note: row.result_release_note || '',
      status: row.status, source_notice_ref: row.source_notice_ref || '',
    } : { ...emptyForm })
    setOpen(true)
  }

  const save = async () => {
    setError('')
    if (!form.code.trim() || !form.name.trim()) { setError('Code and name are required'); return }
    if (!form.term_id.trim()) { setError('Term ID is required'); return }
    if ((form.ends_on || '') < (form.starts_on || '')) { setError('End must not precede start'); return }
    const payload: CalendarExamSeriesPayload = {
      ...form,
      eligible_batches: batches.split(',').map((v) => Number(v.trim())).filter((v) => Number.isInteger(v) && v > 0),
      session_windows: windows.split(',').map((v) => v.trim().toUpperCase()).filter(Boolean),
      fee_start_on: form.fee_start_on || null,
      fee_end_on: form.fee_end_on || null,
      result_release_at: form.result_release_at ? new Date(form.result_release_at).toISOString() : null,
      regulation_id: form.regulation_id || null,
      program_id: form.program_id || null,
    }
    try {
      if (editingId) await updateMutation.mutateAsync({ id: editingId, payload })
      else await createMutation.mutateAsync(payload)
      setOpen(false)
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save exam series')
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Exam Series</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
              Published exam cycles — regulation, eligible batches, fee windows and result release in one versioned authority.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Plus size={14} />} onClick={() => openForm()}
            sx={{ textTransform: 'none', borderRadius: 2, bgcolor: brand, '&:hover': { bgcolor: '#4f46e5' } }}>
            Add series
          </Button>
        </Box>
      </Reveal>

      <Reveal as="div" delay={0.09} y={9}>
        <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
          {series.length === 0 ? (
            <Box sx={{ p: 5, textAlign: 'center', color: 'text.secondary' }}>
              <Check size={28} style={{ opacity: 0.3, marginBottom: 8 }} />
              <Typography sx={{ fontSize: '0.82rem' }}>No exam series declared yet.</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>SERIES</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>KIND / WINDOW</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>BATCHES</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>FEES / RESULT</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>STATUS</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {series.map((row) => (
                    <TableRow key={row.id} hover>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{row.name}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>
                          {row.code} · {row.term_id}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.74rem' }}>
                        {row.exam_kind} · {row.starts_on}→{row.ends_on}
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {row.session_windows.join('/')}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.74rem' }}>{row.eligible_batches.join(', ') || '—'}</TableCell>
                      <TableCell sx={{ fontSize: '0.72rem' }}>
                        {row.fee_start_on || '—'}{row.fee_end_on ? `→${row.fee_end_on}` : ''}
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {row.result_release_at ? row.result_release_at.slice(0, 16) : 'no release set'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={`${row.status} v${row.version_no}`} sx={{ fontSize: '0.62rem', height: 20, bgcolor: alpha(brand, 0.12), color: brand }} />
                      </TableCell>
                      <TableCell>
                        <Tooltip title="Publish new version"><IconButton aria-label="Publish new version" size="small" onClick={() => openForm(row)} sx={{ color: brand }}><Pencil size={12} /></IconButton></Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1" sx={{ fontSize: '0.95rem', fontWeight: 600 }}>
          {editingId ? 'Publish new version' : 'Add exam series'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Code" value={form.code} onChange={(e) => setField('code', e.target.value)} fullWidth size="small" />
              <TextField select label="Kind" value={form.exam_kind} onChange={(e) => setField('exam_kind', e.target.value)} fullWidth size="small">
                {['mid', 'regular', 'supplementary', 'honors'].map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
              </TextField>
            </Box>
            <TextField label="Name" value={form.name} onChange={(e) => setField('name', e.target.value)} fullWidth size="small" />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Term ID" value={form.term_id} onChange={(e) => setField('term_id', e.target.value)} fullWidth size="small" />
              <TextField label="Regulation ID" value={form.regulation_id || ''} onChange={(e) => setField('regulation_id', e.target.value)} fullWidth size="small" />
              <TextField label="Program ID" value={form.program_id || ''} onChange={(e) => setField('program_id', e.target.value)} fullWidth size="small" />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Starts" type="date" value={form.starts_on} onChange={(e) => setField('starts_on', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Ends" type="date" value={form.ends_on} onChange={(e) => setField('ends_on', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Fee start" type="date" value={form.fee_start_on || ''} onChange={(e) => setField('fee_start_on', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Fee end" type="date" value={form.fee_end_on || ''} onChange={(e) => setField('fee_end_on', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Eligible batch IDs" value={batches} onChange={(e) => setBatches(e.target.value)} fullWidth size="small" helperText="comma-separated admission batch IDs" />
              <TextField label="Session windows" value={windows} onChange={(e) => setWindows(e.target.value)} fullWidth size="small" helperText="FN,AN or EVENING" />
            </Box>
            <TextField label="Result release at" type="datetime-local" value={form.result_release_at ? form.result_release_at.slice(0, 16) : ''} onChange={(e) => setField('result_release_at', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
            <TextField label="Source notice" value={form.source_notice_ref || ''} onChange={(e) => setField('source_notice_ref', e.target.value)} fullWidth size="small" />
            <TextField select label="Status" value={form.status || 'draft'} onChange={(e) => setField('status', e.target.value)} fullWidth size="small">
              {['draft', 'published', 'cancelled'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
            {error && <Alert severity="error" sx={{ fontSize: '0.76rem' }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ fontSize: '0.78rem' }}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={createMutation.isPending || updateMutation.isPending} sx={{ fontSize: '0.78rem', bgcolor: brand }}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default ExamSeries
