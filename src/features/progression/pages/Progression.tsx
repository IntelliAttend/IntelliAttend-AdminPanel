/**
 * Progression - promotion, transfer and the alumni register.
 *
 * A bulk promotion gives every student in a section their own promotion, so
 * the office can still stop one of them. That is why the bulk dialog says
 * so.
 */

import { useMemo, useState } from 'react'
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
  InputAdornment,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { GraduationCap, Layers, Search, Users } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import {
  useAlumni,
  useBulkPromote,
  useRequestPromotion,
  useRequestTransfer,
} from '../hooks/useProgression'

const PROMOTION_STATUS: Record<string, string> = {
  proposed: 'Proposed',
  approved: 'Approved',
  promoted: 'Promoted',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

export default function Progression() {
  const [tab, setTab] = useState(0)
  const [promoteOpen, setPromoteOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [alumniSearch, setAlumniSearch] = useState('')
  const [promoteForm, setPromoteForm] = useState({
    student_id: '',
    to_section_id: '',
    to_academic_year: '',
    new_roll_number: '',
    reason: '',
  })
  const [transferForm, setTransferForm] = useState({
    student_id: '',
    kind: 'section',
    to_section_id: '',
    reason: '',
  })
  const [bulkForm, setBulkForm] = useState({
    from_section_id: '',
    to_section_id: '',
    to_academic_year: '',
    reason: '',
  })
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: alumni = [], isLoading: alumniLoading } = useAlumni(alumniSearch || undefined)
  const requestPromotion = useRequestPromotion()
  const requestTransfer = useRequestTransfer()
  const bulkPromote = useBulkPromote()

  const alumniCount = useMemo(() => alumni.length, [alumni])

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      setSnack({ message: ok, severity: 'success' })
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'That was refused.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  const submitPromotion = async () => {
    if (!promoteForm.student_id.trim()) {
      setSnack({ message: 'A student is required.', severity: 'error' })
      return
    }
    await run(
      () =>
        requestPromotion.mutateAsync({
          student_id: promoteForm.student_id.trim(),
          to_section_id: promoteForm.to_section_id.trim() || null,
          to_academic_year: promoteForm.to_academic_year.trim() || null,
          new_roll_number: promoteForm.new_roll_number.trim() || null,
          reason: promoteForm.reason.trim() || null,
        }),
      'Promotion proposed.',
    )
    setPromoteOpen(false)
    setPromoteForm({
      student_id: '',
      to_section_id: '',
      to_academic_year: '',
      new_roll_number: '',
      reason: '',
    })
  }

  const submitTransfer = async () => {
    if (!transferForm.student_id.trim()) {
      setSnack({ message: 'A student is required.', severity: 'error' })
      return
    }
    await run(
      () =>
        requestTransfer.mutateAsync({
          student_id: transferForm.student_id.trim(),
          kind: transferForm.kind,
          to_section_id: transferForm.to_section_id.trim() || null,
          reason: transferForm.reason.trim() || null,
        }),
      'Transfer proposed.',
    )
    setTransferOpen(false)
    setTransferForm({ student_id: '', kind: 'section', to_section_id: '', reason: '' })
  }

  const submitBulk = async () => {
    if (!bulkForm.from_section_id.trim() || !bulkForm.to_section_id.trim()) {
      setSnack({ message: 'Both sections are required.', severity: 'error' })
      return
    }
    await run(
      () =>
        bulkPromote.mutateAsync({
          from_section_id: bulkForm.from_section_id.trim(),
          to_section_id: bulkForm.to_section_id.trim(),
          to_academic_year: bulkForm.to_academic_year.trim() || null,
          reason: bulkForm.reason.trim() || null,
        }),
      'Promotions proposed for the section.',
    )
    setBulkOpen(false)
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1300, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Progression
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Promotion, mid-course transfer, and the alumni register.
        </Typography>
      </Reveal>

      <Reveal delay={60}>
        <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
          <Button variant="contained" startIcon={<GraduationCap size={16} />} onClick={() => setPromoteOpen(true)}>
            Propose a promotion
          </Button>
          <Button variant="outlined" startIcon={<Layers size={16} />} onClick={() => setTransferOpen(true)}>
            Propose a transfer
          </Button>
          <Button variant="outlined" startIcon={<Users size={16} />} onClick={() => setBulkOpen(true)}>
            Bulk promote a section
          </Button>
        </Stack>
      </Reveal>

      <Reveal delay={100}>
        <Card>
          <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ px: 2 }}>
            <Tab label={`Alumni (${alumniCount})`} />
            <Tab label="How promotion works" />
          </Tabs>

          {tab === 0 && (
            <Box sx={{ p: 2 }}>
              <TextField
                size="small"
                placeholder="Search the alumni register"
                value={alumniSearch}
                onChange={(e) => setAlumniSearch(e.target.value)}
                sx={{ mb: 2, minWidth: 300 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} />
                    </InputAdornment>
                  ),
                }}
              />
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Roll No</TableCell>
                      <TableCell>Batch</TableCell>
                      <TableCell>Left On</TableCell>
                      <TableCell>Destination</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {alumniLoading && (
                      <TableRow>
                        <TableCell colSpan={5}>
                          <Box sx={{ textAlign: 'center', py: 3 }}>
                            <CircularProgress size={22} />
                          </Box>
                        </TableCell>
                      </TableRow>
                    )}
                    {!alumniLoading && alumni.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5}>
                          <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                            No alumni yet.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                    {alumni.map((a) => (
                      <TableRow key={a.id} hover>
                        <TableCell>{a.full_name}</TableCell>
                        <TableCell>{a.roll_number ?? '—'}</TableCell>
                        <TableCell>{a.batch_year ?? '—'}</TableCell>
                        <TableCell>{a.left_on ?? '—'}</TableCell>
                        <TableCell>{a.destination ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {tab === 1 && (
            <Box sx={{ p: 3 }}>
              <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
                The promotion flow
              </Typography>
              <Stack spacing={1}>
                {(
                  [
                    ['proposed', 'A promotion is proposed for one student.'],
                    ['approved', 'Somebody with promotion:approve signs it off.'],
                    ['promoted', 'The move is applied: section, programme, roll number and enrolments.'],
                  ] as const
                ).map(([state, text]) => (
                  <Stack key={state} direction="row" spacing={1} alignItems="center">
                    <Chip size="small" label={PROMOTION_STATUS[state]} />
                    <Typography variant="body2">{text}</Typography>
                  </Stack>
                ))}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                A bulk promotion proposes one promotion per student, so the office can still
                reject any one of them. The move is applied by a subscriber reacting to one
                event, so a year-end run and a single promotion take exactly the same path.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Transfers run the same way, sideways: proposed, approved, applied.
              </Typography>
            </Box>
          )}
        </Card>
      </Reveal>

      {/* promote */}
      <Dialog aria-labelledby="dialog-title-1" open={promoteOpen} onClose={() => setPromoteOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Propose a promotion</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Student id"
              value={promoteForm.student_id}
              onChange={(e) => setPromoteForm({ ...promoteForm, student_id: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="New section"
              value={promoteForm.to_section_id}
              onChange={(e) => setPromoteForm({ ...promoteForm, to_section_id: e.target.value })}
              size="small"
            />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Academic year"
                value={promoteForm.to_academic_year}
                onChange={(e) => setPromoteForm({ ...promoteForm, to_academic_year: e.target.value })}
                size="small"
                placeholder="2026-27"
              />
              <TextField
                label="New roll number"
                value={promoteForm.new_roll_number}
                onChange={(e) => setPromoteForm({ ...promoteForm, new_roll_number: e.target.value })}
                size="small"
              />
            </Stack>
            <TextField
              label="Reason"
              value={promoteForm.reason}
              onChange={(e) => setPromoteForm({ ...promoteForm, reason: e.target.value })}
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPromoteOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitPromotion} disabled={requestPromotion.isPending}>
            Propose
          </Button>
        </DialogActions>
      </Dialog>

      {/* transfer */}
      <Dialog aria-labelledby="dialog-title-2" open={transferOpen} onClose={() => setTransferOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">Propose a mid-course transfer</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Student id"
              value={transferForm.student_id}
              onChange={(e) => setTransferForm({ ...transferForm, student_id: e.target.value })}
              size="small"
              required
            />
            <TextField
              select
              label="Kind"
              value={transferForm.kind}
              onChange={(e) => setTransferForm({ ...transferForm, kind: e.target.value })}
              size="small"
              SelectProps={{ native: true }}
            >
              {['section', 'programme', 'campus', 'session'].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </TextField>
            <TextField
              label="New section"
              value={transferForm.to_section_id}
              onChange={(e) => setTransferForm({ ...transferForm, to_section_id: e.target.value })}
              size="small"
            />
            <TextField
              label="Reason"
              value={transferForm.reason}
              onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTransferOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitTransfer} disabled={requestTransfer.isPending}>
            Propose
          </Button>
        </DialogActions>
      </Dialog>

      {/* bulk */}
      <Dialog aria-labelledby="dialog-title-3" open={bulkOpen} onClose={() => setBulkOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-3">Bulk promote a section</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Every student in the section gets their own promotion, so you can still reject
            any one of them. The move is applied by the same event path as a single
            promotion.
          </Typography>
          <Stack spacing={2}>
            <TextField
              label="From section"
              value={bulkForm.from_section_id}
              onChange={(e) => setBulkForm({ ...bulkForm, from_section_id: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="To section"
              value={bulkForm.to_section_id}
              onChange={(e) => setBulkForm({ ...bulkForm, to_section_id: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Academic year"
              value={bulkForm.to_academic_year}
              onChange={(e) => setBulkForm({ ...bulkForm, to_academic_year: e.target.value })}
              size="small"
              placeholder="2026-27"
            />
            <TextField
              label="Reason"
              value={bulkForm.reason}
              onChange={(e) => setBulkForm({ ...bulkForm, reason: e.target.value })}
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitBulk} disabled={bulkPromote.isPending}>
            Propose promotions
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
