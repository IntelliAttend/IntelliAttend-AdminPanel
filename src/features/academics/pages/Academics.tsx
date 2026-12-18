/**
 * Academics - grade scales, report cards and transcripts.
 *
 * The grade scale is the point. It holds the bands and the pass mark, so a
 * school passes at whatever it passes at, and a programme can have its own
 * scale without touching code.
 */

import { useState } from 'react'
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Award, GraduationCap, ScrollText } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import {
  useCreateGradeScale,
  useGradeScales,
  useSectionReportCards,
  useTranscript,
} from '../hooks/useAcademics'

export default function Academics() {
  const [scaleOpen, setScaleOpen] = useState(false)
  const [cycleId, setCycleId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [scaleForm, setScaleForm] = useState({
    code: '',
    name: '',
    passing_percentage: '40',
    bands: 'A:Distinction:75:100,B:Pass:40:74.99,F:Fail:0:39.99',
  })
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: scales = [], isLoading } = useGradeScales()
  const { data: cards } = useSectionReportCards(cycleId.trim() || undefined)
  const { data: transcript } = useTranscript(studentId.trim() || undefined)
  const createScale = useCreateGradeScale()

  const submitScale = async () => {
    // "A:Distinction:75:100" - the bands are typed in, not coded.
    const bands = scaleForm.bands
      .split(',')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [code, name, min, max] = line.split(':')
        return {
          code: (code ?? '').trim(),
          name: (name ?? code ?? '').trim(),
          min_percentage: Number(min ?? 0),
          max_percentage: Number(max ?? 100),
          is_passing: (name ?? '').toLowerCase().includes('pass'),
        }
      })
    if (bands.length === 0 || bands.some((b) => !b.code)) {
      setSnack({ message: 'Each band needs code:name:min:max.', severity: 'error' })
      return
    }
    try {
      await createScale.mutateAsync({
        code: scaleForm.code.trim(),
        name: scaleForm.name.trim(),
        bands,
        passing_percentage: Number(scaleForm.passing_percentage) || 40,
      })
      setSnack({ message: 'Grade scale created.', severity: 'success' })
      setScaleOpen(false)
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Could not create the scale.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1300, mx: 'auto' }}>
      <Reveal>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Academics
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Grade scales, report cards and transcripts. The pass mark is configuration.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Award size={16} />} onClick={() => setScaleOpen(true)}>
            New grade scale
          </Button>
        </Stack>
      </Reveal>

      <Reveal delay={80}>
        <Card sx={{ mb: 3 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              Grade scales
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Scale</TableCell>
                  <TableCell>Scope</TableCell>
                  <TableCell align="right">Pass mark</TableCell>
                  <TableCell>Bands</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && scales.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        No grade scale yet. Without one, marks cannot be graded.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {scales.map((s) => (
                  <TableRow key={s.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {s.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" fontFamily="monospace">
                        {s.code}
                      </Typography>
                    </TableCell>
                    <TableCell>{s.scope_type}</TableCell>
                    <TableCell align="right">{s.passing_percentage}%</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap">
                        {s.bands.map((b) => (
                          <Chip
                            key={b.code}
                            size="small"
                            variant="outlined"
                            color={b.is_passing ? 'success' : 'default'}
                            label={`${b.code} ${b.min_percentage}-${b.max_percentage}`}
                          />
                        ))}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <Reveal delay={120}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <TextField
            label="Exam cycle id"
            value={cycleId}
            onChange={(e) => setCycleId(e.target.value)}
            size="small"
            helperText="The cards for every candidate in that exam."
          />
          <TextField
            label="Student id"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            size="small"
            helperText="Their transcript, every mark ever earned."
          />
        </Stack>
      </Reveal>

      {cards && cards.cards.length > 0 && (
        <Reveal delay={160}>
          <Card sx={{ mb: 3 }}>
            <Box sx={{ p: 2 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <GraduationCap size={18} color="#0d9488" />
                <Typography variant="subtitle1" fontWeight={700}>
                  Report cards · {cards.count} candidate(s)
                </Typography>
              </Stack>
            </Box>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Student</TableCell>
                    <TableCell align="right">Obtained</TableCell>
                    <TableCell align="right">Maximum</TableCell>
                    <TableCell align="right">%</TableCell>
                    <TableCell>Grade</TableCell>
                    <TableCell>Result</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {cards.cards.map((c) => (
                    <TableRow key={c.student_id} hover>
                      <TableCell>
                        <Typography variant="body2" fontFamily="monospace">
                          {c.roll_number ?? c.student_id}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">{c.total_obtained}</TableCell>
                      <TableCell align="right">{c.total_maximum}</TableCell>
                      <TableCell align="right">{c.percentage}%</TableCell>
                      <TableCell>
                        {c.grade ?? '—'}
                        {c.grade_name && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {c.grade_name}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" color={c.is_pass ? 'success' : 'error'} label={c.is_pass ? 'Pass' : 'Fail'} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Reveal>
      )}

      {transcript && transcript.count > 0 && (
        <Reveal delay={200}>
          <Card>
            <Box sx={{ p: 2 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <ScrollText size={18} color="#0d9488" />
                <Typography variant="subtitle1" fontWeight={700}>
                  Transcript · {transcript.student_id}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {transcript.total_obtained} of {transcript.total_maximum} · {transcript.percentage}%
              </Typography>
            </Box>
            <Divider />
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Exam</TableCell>
                    <TableCell>Subject</TableCell>
                    <TableCell align="right">Marks</TableCell>
                    <TableCell align="right">Max</TableCell>
                    <TableCell>Grade</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {transcript.entries.map((e, i) => (
                    <TableRow key={i} hover>
                      <TableCell>
                        {e.exam}
                        {e.academic_year && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            {e.academic_year}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{e.subject_name}</TableCell>
                      <TableCell align="right">{e.marks_obtained ?? '—'}</TableCell>
                      <TableCell align="right">{e.max_marks}</TableCell>
                      <TableCell>{e.grade ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Reveal>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={scaleOpen} onClose={() => setScaleOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">New grade scale</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Code"
              value={scaleForm.code}
              onChange={(e) => setScaleForm({ ...scaleForm, code: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Name"
              value={scaleForm.name}
              onChange={(e) => setScaleForm({ ...scaleForm, name: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Pass mark (%)"
              value={scaleForm.passing_percentage}
              onChange={(e) => setScaleForm({ ...scaleForm, passing_percentage: e.target.value })}
              size="small"
            />
            <TextField
              label="Bands"
              value={scaleForm.bands}
              onChange={(e) => setScaleForm({ ...scaleForm, bands: e.target.value })}
              size="small"
              multiline
              minRows={3}
              helperText="code:name:min:max, comma separated"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setScaleOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitScale} disabled={createScale.isPending}>
            Create scale
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
