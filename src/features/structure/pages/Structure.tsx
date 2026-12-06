/**
 * Institution Structure — campuses, academic terms and intake batches.
 *
 * Institution is the tenant (never renamed). A campus is a physical site.
 * A term owns the academic year. A batch owns the intake cohort.
 * This screen only creates and lists; nothing is deleted silently.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Stack, Tab, Table, TableBody, TableCell,
  TableHead, TableRow, Tabs, TextField, Typography,
} from '@mui/material'
import { EmptyState, ErrorState, InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { useTerminology } from '@hooks/useTerminology'
import {
  useActivateTerm, useBatches, useCampuses, useConfirmTerm, useCreateBatch,
  useCreateCampus, useCreateProgram, useCreateTerm, usePrograms, useTerms,
} from '../api/useStructure'

const when = (v: string | null) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString()
}

export default function Structure() {
  const t = useTerminology()
  const [tab, setTab] = useState(0)
  const [dialog, setDialog] = useState<'campus' | 'term' | 'batch' | 'program' | 'confirm' | null>(null)
  const [error, setError] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [confirmStart, setConfirmStart] = useState('')
  const [confirmEnd, setConfirmEnd] = useState('')

  const [campusCode, setCampusCode] = useState('')
  const [campusName, setCampusName] = useState('')
  const [termYear, setTermYear] = useState('2026-27')
  const [termSemester, setTermSemester] = useState('I-Sem')
  const [termCode, setTermCode] = useState('2026-27-I')
  const [termName, setTermName] = useState('2026-27 I-Sem')
  const [termStart, setTermStart] = useState('')
  const [termEnd, setTermEnd] = useState('')
  const [batchCode, setBatchCode] = useState('')
  const [batchName, setBatchName] = useState('')
  const [batchYear, setBatchYear] = useState('2026')
  const [programId, setProgramId] = useState('')
  const [programName, setProgramName] = useState('')
  const [programDept, setProgramDept] = useState('')

  const campuses = useCampuses()
  const terms = useTerms()
  const batches = useBatches()
  const createCampus = useCreateCampus()
  const createTerm = useCreateTerm()
  const confirmTerm = useConfirmTerm()
  const createBatch = useCreateBatch()
  const activateTerm = useActivateTerm()
  const programs = usePrograms()
  const createProgram = useCreateProgram()

  const submit = async () => {
    setError('')
    try {
      if (dialog === 'campus') {
        await createCampus.mutateAsync({ code: campusCode, name: campusName })
        setCampusCode(''); setCampusName('')
      } else if (dialog === 'term') {
        await createTerm.mutateAsync({
          code: termCode, name: termName, academic_year: termYear,
          semester: termSemester, term_scheme: 'semester',
          starts_on: termStart || null, ends_on: termEnd || null,
        })
      } else if (dialog === 'batch') {
        await createBatch.mutateAsync({
          code: batchCode, name: batchName, admission_year: Number(batchYear),
        })
        setBatchCode(''); setBatchName('')
      } else if (dialog === 'confirm') {
        await confirmTerm.mutateAsync({ id: confirmId, starts_on: confirmStart, ends_on: confirmEnd })
        setConfirmId('')
      } else if (dialog === 'program') {
        await createProgram.mutateAsync({
          id: programId, name: programName, department_id: programDept,
        })
        setProgramId(''); setProgramName(''); setProgramDept('')
      }
      setDialog(null)
    } catch (e) {
      setError(apiErrorDetail(e, 'The server refused the change.'))
    }
  }

  const handleActivate = async (id: string) => {
    setError('')
    try {
      await activateTerm.mutateAsync(id)
    } catch (e) {
      setError(apiErrorDetail(e, 'Could not activate the term.'))
    }
  }

  const busy = createCampus.isPending || createTerm.isPending || createBatch.isPending || confirmTerm.isPending

  return (
    <Box>
      <PageHeader
        title="Institution Structure"
        subtitle="Campuses, academic terms and intake cohorts. Institution is the tenant; these are the parts inside it."
        breadcrumb="Academic / Structure"
        actions={
          <Button variant="contained" onClick={() => { setError(''); setDialog(tab === 0 ? 'campus' : tab === 1 ? 'term' : tab === 2 ? 'program' : 'batch') }}>
            Add {tab === 0 ? 'campus' : tab === 1 ? 'term' : tab === 2 ? t.program.toLowerCase() : 'batch'}
          </Button>
        }
      />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label={`Campuses (${campuses.data?.length ?? 0})`} />
        <Tab label={`${t.term}s (${terms.data?.length ?? 0})`} />
        <Tab label={`${t.program}s (${programs.data?.length ?? 0})`} />
        <Tab label={`Intake batches (${batches.data?.length ?? 0})`} />
      </Tabs>

      {tab === 0 && (
        <Panel title="Campuses" subtitle="Physical sites of this institution">
          {campuses.isPending && <InlineLoader label="Loading campuses…" />}
          {campuses.isError && <ErrorState message="Could not load campuses." onRetry={() => void campuses.refetch()} />}
          {campuses.isSuccess && (campuses.data?.length ?? 0) === 0 && (
            <EmptyState title="No campuses yet" message="Add the first physical site. An institution may have one or many." />
          )}
          {(campuses.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
              <TableBody>
                {campuses.data?.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell>{c.code}</TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell><Chip size="small" label={c.is_active ? 'Active' : 'Disabled'} color={c.is_active ? 'success' : 'default'} variant="outlined" /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {tab === 1 && (
        <Panel title="Academic terms" subtitle="Dates are authoritative; there is no stale is_current flag">
          {terms.isPending && <InlineLoader label="Loading terms…" />}
          {terms.isError && <ErrorState message="Could not load terms." onRetry={() => void terms.refetch()} />}
          {terms.isSuccess && (terms.data?.length ?? 0) === 0 && (
            <EmptyState title="No terms yet" message="Create the first term and confirm its real dates." />
          )}
          {(terms.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Year</TableCell><TableCell>Term</TableCell><TableCell>Dates</TableCell><TableCell>Source</TableCell><TableCell align="right">Action</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {terms.data?.map((t) => (
                  <TableRow key={t.id} hover>
                    <TableCell>{t.academic_year}</TableCell>
                    <TableCell>{t.semester}</TableCell>
                    <TableCell>{when(t.starts_on)} → {when(t.ends_on)}</TableCell>
                    <TableCell>
                      <Chip size="small" label={t.source} color={t.source === 'confirmed' ? 'success' : 'warning'} variant="outlined" />
                    </TableCell>
                    <TableCell align="right">
                      {t.source !== 'confirmed' && (
                        <Button size="small" variant="outlined" disabled={busy}
                          onClick={() => {
                            setConfirmId(t.id)
                            setConfirmStart(t.starts_on ?? '')
                            setConfirmEnd(t.ends_on ?? '')
                            setError(''); setDialog('confirm')
                          }}>
                          Confirm dates
                        </Button>
                      )}
                      {t.status !== 'active' && (
                        <Button size="small" variant="contained" disabled={busy || activateTerm.isPending}
                          onClick={() => void handleActivate(t.id)} sx={{ ml: 1 }}>
                          Activate
                        </Button>
                      )}
                      {t.status === 'active' && <Chip size="small" color="success" label="Active" variant="outlined" />}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {tab === 2 && (
        <Panel title={`${t.program}s / Classes`} subtitle="Grade for a school, degree branch for a college">
          {programs.isPending && <InlineLoader label={`Loading ${t.program.toLowerCase()}s…`} />}
          {programs.isError && <ErrorState message={`Could not load ${t.program.toLowerCase()}s.`} onRetry={() => void programs.refetch()} />}
          {programs.isSuccess && (programs.data?.length ?? 0) === 0 && (
            <EmptyState title={`No ${t.program.toLowerCase()}s yet`} message="Create the first grade or degree branch." />
          )}
          {(programs.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Department</TableCell><TableCell>Years</TableCell></TableRow></TableHead>
              <TableBody>
                {programs.data?.map((p) => (
                  <TableRow key={p.id}><TableCell>{p.code || p.id}</TableCell><TableCell>{p.name}</TableCell><TableCell>{p.department_id}</TableCell><TableCell>{p.duration_years}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {tab === 3 && (
        <Panel title="Intake batches" subtitle="Stable cohorts, not a year in a roll number">
          {batches.isPending && <InlineLoader label="Loading batches…" />}
          {batches.isError && <ErrorState message="Could not load batches." onRetry={() => void batches.refetch()} />}
          {batches.isSuccess && (batches.data?.length ?? 0) === 0 && (
            <EmptyState title="No batches yet" message="Create an intake cohort for a programme." />
          )}
          {(batches.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Admission year</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
              <TableBody>
                {batches.data?.map((b) => (
                  <TableRow key={b.id} hover>
                    <TableCell>{b.code}</TableCell>
                    <TableCell>{b.name}</TableCell>
                    <TableCell>{b.admission_year}</TableCell>
                    <TableCell><Chip size="small" label={b.is_active ? 'Active' : 'Inactive'} variant="outlined" /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>{dialog === 'confirm' ? 'Confirm term dates' : `Add ${dialog}`}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {dialog === 'campus' && (
              <>
                <TextField fullWidth label="Code" value={campusCode} onChange={(e) => setCampusCode(e.target.value)} />
                <TextField fullWidth label="Name" value={campusName} onChange={(e) => setCampusName(e.target.value)} />
              </>
            )}
            {dialog === 'term' && (
              <>
                <TextField fullWidth label="Academic year (YYYY-YY)" value={termYear} onChange={(e) => setTermYear(e.target.value)} />
                <TextField fullWidth label="Semester" value={termSemester} onChange={(e) => setTermSemester(e.target.value)} />
                <TextField fullWidth label="Code" value={termCode} onChange={(e) => setTermCode(e.target.value)} />
                <TextField fullWidth label="Name" value={termName} onChange={(e) => setTermName(e.target.value)} />
                <Stack direction="row" spacing={2}>
                  <TextField fullWidth type="date" label="Starts on" value={termStart} onChange={(e) => setTermStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                  <TextField fullWidth type="date" label="Ends on" value={termEnd} onChange={(e) => setTermEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Supplying real dates marks the term confirmed. A blank date leaves it conventional.
                </Typography>
              </>
            )}
            {dialog === 'confirm' && (
              <Stack spacing={2}>
                <Typography variant="body2" color="text.secondary">
                  Set the real dates for this term before activating it for admissions.
                </Typography>
                <TextField fullWidth type="date" label="Starts on" value={confirmStart}
                  onChange={(e) => setConfirmStart(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
                <TextField fullWidth type="date" label="Ends on" value={confirmEnd}
                  onChange={(e) => setConfirmEnd(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
              </Stack>
            )}
            {dialog === 'program' && (
              <>
                <TextField fullWidth label={`${t.program} ID`} value={programId} onChange={(e) => setProgramId(e.target.value)} helperText="Stable code, e.g. G5 or BTECH-CSE" />
                <TextField fullWidth label={`${t.program} name`} value={programName} onChange={(e) => setProgramName(e.target.value)} />
                <TextField fullWidth label="Department / Wing ID" value={programDept} onChange={(e) => setProgramDept(e.target.value)} />
              </>
            )}
            {dialog === 'batch' && (
              <>
                <TextField fullWidth label="Code" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} />
                <TextField fullWidth label="Name" value={batchName} onChange={(e) => setBatchName(e.target.value)} />
                <TextField fullWidth label="Admission year" type="number" value={batchYear} onChange={(e) => setBatchYear(e.target.value)} />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
