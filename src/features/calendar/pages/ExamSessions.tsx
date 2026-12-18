import React, { useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useCreateExamSession, useDeleteExamSession, useExamSessions, useUpdateExamSession,
  type CalendarExamSession, type CalendarExamSessionPayload,
} from '@hooks/useApi'

const emptyForm: CalendarExamSessionPayload = {
  exam_name: '', exam_date: new Date().toISOString().slice(0, 10),
  start_time: '09:00', end_time: '12:00', series: '', session_label: 'FN',
  syllabus: '', course_code: '', section_id: '', seating_start_time: '',
  seating_end_time: '', room_id: '', status: 'published',
}

const ExamSessions: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brand = '#6366f1'

  const [day, setDay] = useState(new Date().toISOString().slice(0, 10))
  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<CalendarExamSessionPayload>(emptyForm)
  const [error, setError] = useState('')

  const { data: sessions = [] } = useExamSessions(day)
  const createMutation = useCreateExamSession()
  const updateMutation = useUpdateExamSession()
  const deleteMutation = useDeleteExamSession()

  const setField = (field: keyof CalendarExamSessionPayload, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const openForm = (session?: CalendarExamSession) => {
    setError('')
    setEditingId(session?.id ?? null)
    setForm(session ? {
      exam_name: session.exam_name,
      exam_date: session.exam_date,
      start_time: session.start_time,
      end_time: session.end_time,
      series: session.series || '',
      session_label: session.session_label || '',
      syllabus: session.syllabus || '',
      course_code: session.course_code || '',
      section_id: session.section_id || '',
      seating_start_time: session.seating_start_time || '',
      seating_end_time: session.seating_end_time || '',
      room_id: session.room_id || '',
      declaration_id: session.declaration_id ?? null,
      status: session.status,
    } : { ...emptyForm, exam_date: day })
    setOpen(true)
  }

  const save = async () => {
    setError('')
    if (!form.exam_name.trim()) { setError('Exam name is required'); return }
    if (form.end_time <= form.start_time) { setError('End time must be after start time'); return }
    try {
      if (editingId) await updateMutation.mutateAsync({ id: editingId, payload: form })
      else await createMutation.mutateAsync(form)
      setOpen(false)
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save exam session')
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Exam Sessions</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
              Server-resolved exam facts for boards, mobile apps and reports — dated, timed and room-bound.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Plus size={14} />} onClick={() => openForm()}
            sx={{ textTransform: 'none', borderRadius: 2, bgcolor: brand, '&:hover': { bgcolor: '#4f46e5' } }}>
            Add exam
          </Button>
        </Box>
      </Reveal>

      <Reveal as="div" delay={0.09} y={9}>
        <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
          <Box sx={{ px: 3, py: 2, display: 'flex', alignItems: 'center', gap: 2, borderBottom: `1px solid ${border}` }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>DATE</Typography>
            <TextField type="date" size="small" value={day} onChange={(e) => setDay(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 190 }} />
            <Chip size="small" label={`${sessions.length} exam session(s)`} sx={{ fontSize: '0.68rem' }} />
          </Box>

          {sessions.length === 0 ? (
            <Box sx={{ p: 5, textAlign: 'center', color: 'text.secondary' }}>
              <Check size={28} style={{ opacity: 0.3, marginBottom: 8 }} />
              <Typography sx={{ fontSize: '0.82rem' }}>No exam sessions on this date.</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>EXAM</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>WINDOW</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>SEATING</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>ROOM / SCOPE</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>STATUS</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sessions.map((session) => (
                    <TableRow key={session.id} hover>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{session.exam_name}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>
                          {[session.series, session.session_label, session.syllabus].filter(Boolean).join(' · ')}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.78rem' }}>{session.start_time}–{session.end_time}</TableCell>
                      <TableCell sx={{ fontSize: '0.74rem' }}>
                        {session.seating_start_time ? `${session.seating_start_time}–${session.seating_end_time || ''}` : '—'}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.74rem' }}>
                        {session.room_id || '—'}{session.section_id ? ` · ${session.section_id}` : ''}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={session.status} sx={{ fontSize: '0.62rem', height: 20, bgcolor: alpha(brand, 0.12), color: brand }} />
                      </TableCell>
                      <TableCell>
                        <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => openForm(session)} sx={{ color: brand }}><Pencil size={12} /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton aria-label="Delete" size="small" onClick={() => deleteMutation.mutate(session.id)} sx={{ color: '#ef4444' }}><Trash2 size={12} /></IconButton></Tooltip>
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
        <DialogTitle id="dialog-title-1" sx={{ fontSize: '0.95rem', fontWeight: 600 }}>{editingId ? 'Edit exam session' : 'Add exam session'}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField label="Exam name" value={form.exam_name} onChange={(e) => setField('exam_name', e.target.value)} fullWidth size="small" />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Date" type="date" value={form.exam_date} onChange={(e) => setField('exam_date', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Series" value={form.series || ''} onChange={(e) => setField('series', e.target.value)} fullWidth size="small" />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Start" type="time" value={form.start_time} onChange={(e) => setField('start_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="End" type="time" value={form.end_time} onChange={(e) => setField('end_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Session" value={form.session_label || ''} onChange={(e) => setField('session_label', e.target.value)} fullWidth size="small" />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Syllabus" value={form.syllabus || ''} onChange={(e) => setField('syllabus', e.target.value)} fullWidth size="small" />
              <TextField label="Course code" value={form.course_code || ''} onChange={(e) => setField('course_code', e.target.value)} fullWidth size="small" />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Seating from" type="time" value={form.seating_start_time || ''} onChange={(e) => setField('seating_start_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Seating to" type="time" value={form.seating_end_time || ''} onChange={(e) => setField('seating_end_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Room" value={form.room_id || ''} onChange={(e) => setField('room_id', e.target.value)} fullWidth size="small" />
              <TextField label="Section" value={form.section_id || ''} onChange={(e) => setField('section_id', e.target.value)} fullWidth size="small" />
              <TextField select label="Status" value={form.status || 'published'} onChange={(e) => setField('status', e.target.value)} fullWidth size="small">
                {['scheduled', 'published', 'cancelled'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </TextField>
            </Box>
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

export default ExamSessions
