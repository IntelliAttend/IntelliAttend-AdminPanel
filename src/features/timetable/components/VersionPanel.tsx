import { useMemo, useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, MenuItem, Snackbar, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material'
import { CheckCircle2, Copy, Plus, Rocket, Trash2 } from 'lucide-react'
import { useSections } from '@hooks/useApi'
import { useFaculty } from '@features/faculty/hooks/useFaculty'
import {
  useCreateTimetableVersion, usePeriodGrids, usePeriods,
  usePublishTimetableVersion, useRetireTimetableVersion,
  useTimetableVersion, useTimetableVersions, useUpsertTimetableEntry,
  useValidateTimetableVersion, type TimetableEntry,
} from '../api/useTimetableAdmin'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

interface EntryDraft {
  day_of_week: number
  period_number: number | ''
  course_code: string
  faculty_id: string
  room_id: string
  slot_type: 'regular' | 'lab'
  is_lab: boolean
}

const emptyEntry: EntryDraft = {
  day_of_week: 1,
  period_number: '',
  course_code: '',
  faculty_id: '',
  room_id: '',
  slot_type: 'regular',
  is_lab: false,
}

export default function VersionPanel() {
  const { data: sections = [] } = useSections()
  const { faculty } = useFaculty()
  const { data: grids = [] } = usePeriodGrids()
  const [selectedSectionId, setSelectedSectionId] = useState('')
  const sectionId = selectedSectionId || sections[0]?.id || ''
  const [versionChoice, setVersionChoice] = useState<{
    sectionId: string
    versionId: string
  } | null>(null)
  const { data: versions = [] } = useTimetableVersions(sectionId)
  const versionId =
    versionChoice?.sectionId === sectionId &&
    versions.some((row) => row.id === versionChoice.versionId)
      ? versionChoice.versionId
      : versions[0]?.id ?? null
  const { data: version } = useTimetableVersion(versionId)
  const { data: periods = [] } = usePeriods(version?.grid_id ?? null)
  const createVersion = useCreateTimetableVersion()
  const upsertEntry = useUpsertTimetableEntry(versionId ?? '')
  const validateVersion = useValidateTimetableVersion()
  const publishVersion = usePublishTimetableVersion()
  const retireVersion = useRetireTimetableVersion()

  const [createOpen, setCreateOpen] = useState(false)
  const [draft, setDraft] = useState({ term_id: '', grid_id: '', source_version_id: '', notes: '' })
  const [entryOpen, setEntryOpen] = useState(false)
  const [entry, setEntry] = useState<EntryDraft>(emptyEntry)
  const [effectiveFrom, setEffectiveFrom] = useState('')
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' | 'info' } | null>(null)

  const facultyName = useMemo(() => {
    const map = new Map(faculty.map((member) => [member.id, member.full_name || member.name || member.email]))
    return (id: string | null) => (id ? map.get(id) ?? id : '—')
  }, [faculty])

  const handleCreate = async () => {
    try {
      const result = await createVersion.mutateAsync({
        section_id: sectionId,
        term_id: draft.term_id || undefined,
        grid_id: draft.grid_id || undefined,
        source_version_id: draft.source_version_id || undefined,
        notes: draft.notes || undefined,
      })
      setVersionChoice({ sectionId, versionId: result.id })
      setCreateOpen(false)
      setSnack({ msg: 'Draft version created.', severity: 'success' })
    } catch (err: any) {
      setSnack({ msg: err?.response?.data?.detail || err?.message || 'Create failed', severity: 'error' })
    }
  }

  const openEntry = (row?: TimetableEntry) => {
    setEntry(
      row
        ? {
            day_of_week: row.day_of_week,
            period_number: row.period_number ?? '',
            course_code: row.course_code ?? '',
            faculty_id: row.faculty_id ?? '',
            room_id: row.room_id ?? '',
            slot_type: row.slot_type === 'lab' ? 'lab' : 'regular',
            is_lab: row.is_lab,
          }
        : emptyEntry,
    )
    setEntryOpen(true)
  }

  const handleSaveEntry = async () => {
    if (!versionId || !entry.period_number) return
    const period = periods.find((row) => row.period_number === entry.period_number)
    try {
      await upsertEntry.mutateAsync({
        day_of_week: entry.day_of_week,
        period_number: entry.period_number,
        period_id: period?.id,
        entry_kind: 'class',
        course_code: entry.course_code || null,
        faculty_id: entry.faculty_id || null,
        room_id: entry.room_id || null,
        slot_type: entry.slot_type,
        is_lab: entry.is_lab,
      })
      setEntryOpen(false)
      setSnack({ msg: 'Entry saved.', severity: 'success' })
    } catch (err: any) {
      setSnack({ msg: err?.response?.data?.detail || err?.message || 'Save failed', severity: 'error' })
    }
  }

  const handleDelete = async (row: TimetableEntry) => {
    await upsertEntry.mutateAsync({
      day_of_week: row.day_of_week,
      period_number: row.period_number,
      course_code: null,
    })
  }

  const handleValidate = async () => {
    if (!versionId) return
    const result = await validateVersion.mutateAsync(versionId)
    setSnack({
      msg: result.valid ? 'Version is valid.' : `Conflicts: ${JSON.stringify(result.conflicts)}`,
      severity: result.valid ? 'success' : 'error',
    })
  }

  const handlePublish = async () => {
    if (!versionId) return
    try {
      await publishVersion.mutateAsync({ versionId, effectiveFrom: effectiveFrom || undefined })
      setSnack({ msg: 'Version published.', severity: 'success' })
    } catch (err: any) {
      setSnack({ msg: err?.response?.data?.detail || err?.message || 'Publish failed', severity: 'error' })
    }
  }

  return (
    <Box>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems="center">
        <TextField
          select size="small" label="Section" value={sectionId}
          onChange={(event) => setSelectedSectionId(event.target.value)} sx={{ minWidth: 240 }}
        >
          {sections.map((section) => (
            <MenuItem key={section.id} value={section.id}>
              {section.name} · {section.academic_year}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select size="small" label="Version" value={versionId ?? ''}
          onChange={(event) =>
            setVersionChoice({ sectionId, versionId: event.target.value })
          }
          sx={{ minWidth: 240 }}
        >
          {versions.map((row) => (
            <MenuItem key={row.id} value={row.id}>
              v{row.version_no} · {row.status} {row.effective_from ? `· ${row.effective_from}` : ''}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="outlined" startIcon={<Plus size={16} />}
          onClick={() => setCreateOpen(true)} disabled={!sectionId}
        >
          New draft
        </Button>
      </Stack>

      {!sectionId && <Alert severity="info">Select a section to manage its timetable.</Alert>}

      {version && (
        <Card variant="outlined" sx={{ p: 2 }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }} flexWrap="wrap">
            <Chip label={version.status} color={version.status === 'published' ? 'success' : version.status === 'draft' ? 'warning' : 'default'} />
            <Typography variant="body2">v{version.version_no}</Typography>
            <Typography variant="caption" color="text.secondary">
              Grid: {version.grid_id ?? 'none'} · Term: {version.term_id ?? 'none'}
            </Typography>
            <Box sx={{ flex: 1 }} />
            <Button size="small" startIcon={<CheckCircle2 size={16} />} onClick={handleValidate}>
              Validate
            </Button>
            {version.status === 'draft' && (
              <>
                <TextField
                  size="small" type="date" label="Effective from"
                  value={effectiveFrom}
                  onChange={(event) => setEffectiveFrom(event.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
                <Button size="small" variant="contained" startIcon={<Rocket size={16} />} onClick={handlePublish}>
                  Publish
                </Button>
              </>
            )}
            {version.status === 'published' && (
              <Button
                size="small" color="error"
                onClick={() => versionId && retireVersion.mutate(versionId)}
              >
                Retire
              </Button>
            )}
          </Stack>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Day</TableCell>
                <TableCell>Period</TableCell>
                <TableCell>Course</TableCell>
                <TableCell>Faculty</TableCell>
                <TableCell>Room</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right" />
              </TableRow>
            </TableHead>
            <TableBody>
              {version.entries.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{DAYS[row.day_of_week - 1] ?? row.day_of_week}</TableCell>
                  <TableCell>P{row.period_number ?? '?'}</TableCell>
                  <TableCell>{row.course_code ?? '—'}</TableCell>
                  <TableCell>{facultyName(row.faculty_id)}</TableCell>
                  <TableCell>{row.room_id ?? '—'}</TableCell>
                  <TableCell>{row.is_lab ? 'Lab' : row.slot_type}</TableCell>
                  <TableCell align="right">
                    {version.status === 'draft' && (
                      <>
                        <Tooltip title="Edit entry">
                          <IconButton size="small" onClick={() => openEntry(row)}>
                            <Copy size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Remove entry">
                          <IconButton size="small" color="error" onClick={() => handleDelete(row)}>
                            <Trash2 size={15} />
                          </IconButton>
                        </Tooltip>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {version.status === 'draft' && (
            <Button sx={{ mt: 2 }} startIcon={<Plus size={16} />} onClick={() => openEntry()}>
              Add entry
            </Button>
          )}
        </Card>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New timetable draft</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select size="small" label="Period grid" value={draft.grid_id}
              onChange={(event) => setDraft({ ...draft, grid_id: event.target.value })}
            >
              {grids.map((grid) => (
                <MenuItem key={grid.id} value={grid.id}>{grid.name} ({grid.code})</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small" label="Term id (optional)" value={draft.term_id}
              onChange={(event) => setDraft({ ...draft, term_id: event.target.value })}
            />
            <TextField
              select size="small" label="Copy from version (optional)" value={draft.source_version_id}
              onChange={(event) => setDraft({ ...draft, source_version_id: event.target.value })}
            >
              <MenuItem value="">None</MenuItem>
              {versions.map((row) => (
                <MenuItem key={row.id} value={row.id}>v{row.version_no} · {row.status}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small" label="Notes" multiline minRows={2} value={draft.notes}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate}>Create draft</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={entryOpen} onClose={() => setEntryOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Entry</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select size="small" label="Day" value={entry.day_of_week}
              onChange={(event) => setEntry({ ...entry, day_of_week: Number(event.target.value) })}
            >
              {DAYS.map((day, index) => (
                <MenuItem key={day} value={index + 1}>{day}</MenuItem>
              ))}
            </TextField>
            <TextField
              select size="small" label="Period"
              value={entry.period_number}
              onChange={(event) => setEntry({ ...entry, period_number: Number(event.target.value) })}
            >
              {periods.map((period) => (
                <MenuItem key={period.period_number} value={period.period_number}>
                  P{period.period_number} · {period.label} ({period.start_time}–{period.end_time})
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small" label="Course code" value={entry.course_code}
              onChange={(event) => setEntry({ ...entry, course_code: event.target.value })}
            />
            <TextField
              select size="small" label="Faculty" value={entry.faculty_id}
              onChange={(event) => setEntry({ ...entry, faculty_id: event.target.value })}
            >
              <MenuItem value="">None</MenuItem>
              {faculty.map((member) => (
                <MenuItem key={member.id} value={member.id}>
                  {member.full_name || member.name || member.email}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              size="small" label="Room id" value={entry.room_id}
              onChange={(event) => setEntry({ ...entry, room_id: event.target.value })}
            />
            <TextField
              select size="small" label="Type" value={entry.slot_type}
              onChange={(event) => setEntry({ ...entry, slot_type: event.target.value as EntryDraft['slot_type'] })}
            >
              <MenuItem value="regular">Regular</MenuItem>
              <MenuItem value="lab">Lab</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEntryOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSaveEntry} disabled={!entry.period_number}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(snack)} autoHideDuration={4000} onClose={() => setSnack(null)}>
        <Alert severity={snack?.severity ?? 'info'} onClose={() => setSnack(null)}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}
