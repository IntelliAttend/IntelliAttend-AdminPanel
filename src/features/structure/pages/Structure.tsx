/**
 * Institution Structure — campuses, academic terms and intake batches.
 *
 * Institution is the tenant (never renamed). A campus is a physical site.
 * A term owns the academic year. A batch owns the intake cohort.
 * This screen only creates and lists; nothing is deleted silently.
 */
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, MenuItem, Stack, Tab, Table, TableBody, TableCell,
  TableHead, TableRow, Tabs, TextField, Typography,
} from '@mui/material'
import { EmptyState, ErrorState, InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { useTerminology } from '@hooks/useTerminology'
import {
  useCreateDepartment, useCreateSection, useCreateSubject, useDeleteDepartment,
  useDeleteSection, useDepartments, useRooms, useSections, useSettings,
  useUpdateDepartment, useUpdateSettings, type DepartmentRecord,
} from '@hooks/useApi'
import { useSubjects } from '../../classes/hooks/useSubjects'
import {
  useActivateTerm, useBatches, useCampuses, useConfirmTerm, useCreateBatch,
  useCreateCampus, useCreateProgram, useCreateTerm, useDeactivateCampus,
  useDeleteBatch, useDeleteProgram, useDeleteSubject, useDeleteTerm, usePrograms, useTerms,
} from '../api/useStructure'

const when = (v: string | null) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString()
}

/** Deep-link support: ?tab=sections lands on that tab (setup guides link here). */
const TAB_INDEX: Record<string, number> = {
  campuses: 0, terms: 1, departments: 2, programs: 3, batches: 4, sections: 5, subjects: 6,
}

export default function Structure({ onlyTabs, embedded = false }: { onlyTabs?: number[]; embedded?: boolean } = {}) {
  const t = useTerminology()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState(() => onlyTabs?.[0] ?? TAB_INDEX[searchParams.get('tab') ?? ''] ?? 0)
  useEffect(() => {
    if (onlyTabs) return
    const i = TAB_INDEX[searchParams.get('tab') ?? '']
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- URL param is the source of truth for deep links */
    if (i !== undefined) setTab(i)
  }, [searchParams, onlyTabs])
  const visible = (i: number) => !onlyTabs || onlyTabs.includes(i)
  const [dialog, setDialog] = useState<'campus' | 'term' | 'batch' | 'program' | 'department' | 'departmentEdit' | 'section' | 'subject' | 'confirm' | null>(null)
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'campus' | 'term' | 'department' | 'program' | 'batch' | 'section' | 'subject'; id: string; label: string } | null>(null)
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
  const [deptCode, setDeptCode] = useState('')
  const [deptName, setDeptName] = useState('')
  const [deptEditId, setDeptEditId] = useState('')
  const [sectionName, setSectionName] = useState('')
  const [sectionProgram, setSectionProgram] = useState('')
  const [sectionTerm, setSectionTerm] = useState('')
  const [sectionYear, setSectionYear] = useState('2026-27')
  const [sectionSemester, setSectionSemester] = useState('I-Sem')
  const [sectionClassLevel, setSectionClassLevel] = useState('')
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [subjectDept, setSubjectDept] = useState('')
  const [subjectCredits, setSubjectCredits] = useState('')
  const [subjectProgram, setSubjectProgram] = useState('')
  const [subjectClassLevel, setSubjectClassLevel] = useState('')
  const [subjectTerm, setSubjectTerm] = useState('')
  const [newBlock, setNewBlock] = useState('')
  const [blockError, setBlockError] = useState('')

  const settings = useSettings()
  const programScopedSettings = useSettings(
    sectionProgram ? { scope_type: 'program', scope_id: sectionProgram } : undefined,
  )
  const updateSettings = useUpdateSettings()
  const rooms = useRooms()
  const tenantBlocks = Array.isArray(settings.data?.infrastructure_blocks)
    ? (settings.data.infrastructure_blocks as unknown[]).filter((x): x is string => typeof x === 'string')
    : []
  const classLevelSource = sectionProgram ? programScopedSettings.data : settings.data
  const classLevels = Array.isArray(classLevelSource?.class_levels)
    ? [...(classLevelSource.class_levels as unknown[]).filter((x): x is string => typeof x === 'string')].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    : []

  const saveBlocks = async (next: string[]) => {
    setBlockError('')
    try {
      await updateSettings.mutateAsync({ infrastructure_blocks: next })
    } catch (e) {
      setBlockError(apiErrorDetail(e, 'Could not save the blocks.'))
    }
  }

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
  const departments = useDepartments()
  const createDepartment = useCreateDepartment()
  const updateDepartment = useUpdateDepartment()
  const deleteDepartment = useDeleteDepartment()
  const sections = useSections()
  const createSection = useCreateSection()
  const deleteSection = useDeleteSection()
  const { subjects, loading: subjectsLoading } = useSubjects()
  const createSubject = useCreateSubject()
  const deleteSubject = useDeleteSubject()
  const deleteProgram = useDeleteProgram()
  const deleteTerm = useDeleteTerm()
  const deleteBatch = useDeleteBatch()
  const deactivateCampus = useDeactivateCampus()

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
          id: programId || undefined, name: programName,
          ...(programId ? { code: programId } : {}), department_id: programDept,
        })
        setProgramId(''); setProgramName('')
      } else if (dialog === 'department' || dialog === 'departmentEdit') {
        if (dialog === 'department') {
          await createDepartment.mutateAsync({ code: deptCode, name: deptName })
        } else {
          await updateDepartment.mutateAsync({ id: deptEditId, code: deptCode, name: deptName })
        }
        setDeptCode(''); setDeptName(''); setDeptEditId('')
      } else if (dialog === 'section') {
        await createSection.mutateAsync({
          name: sectionName,
          program_id: sectionProgram || undefined,
          term_id: sectionTerm || undefined,
          academic_year: sectionYear,
          semester: sectionSemester,
          class_level: sectionClassLevel || undefined,
        })
        setSectionName('')
      } else if (dialog === 'subject') {
        await createSubject.mutateAsync({
          code: subjectCode, name: subjectName,
          department_id: subjectDept || null,
          credits: subjectCredits ? Number(subjectCredits) : undefined,
          offerings: subjectProgram || subjectClassLevel || subjectTerm
            ? [{
                program_id: subjectProgram || undefined,
                class_level: subjectClassLevel || undefined,
                term_id: subjectTerm || undefined,
              }]
            : [],
        })
        setSubjectCode(''); setSubjectName(''); setSubjectCredits('')
        setSubjectProgram(''); setSubjectClassLevel(''); setSubjectTerm('')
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

  /** Nothing is deleted silently: every removal asks first (in-use rows
   *  are refused server-side with a readable reason). */
  const executeDelete = async () => {
    if (!pendingDelete) return
    setError('')
    try {
      if (pendingDelete.kind === 'campus') await deactivateCampus.mutateAsync(pendingDelete.id)
      else if (pendingDelete.kind === 'term') await deleteTerm.mutateAsync(pendingDelete.id)
      else if (pendingDelete.kind === 'department') await deleteDepartment.mutateAsync(pendingDelete.id)
      else if (pendingDelete.kind === 'program') await deleteProgram.mutateAsync(pendingDelete.id)
      else if (pendingDelete.kind === 'batch') await deleteBatch.mutateAsync(pendingDelete.id)
      else if (pendingDelete.kind === 'section') await deleteSection.mutateAsync(pendingDelete.id)
      else if (pendingDelete.kind === 'subject') await deleteSubject.mutateAsync(pendingDelete.id)
      setPendingDelete(null)
    } catch (e) {
      setError(apiErrorDetail(e, 'Could not delete.'))
      setPendingDelete(null)
    }
  }

  const busy = createCampus.isPending || createTerm.isPending || createBatch.isPending
    || confirmTerm.isPending || createDepartment.isPending || updateDepartment.isPending
    || deleteDepartment.isPending || createSection.isPending || createSubject.isPending
    || deleteSection.isPending || deleteSubject.isPending || deleteProgram.isPending
    || deleteTerm.isPending || deleteBatch.isPending || deactivateCampus.isPending

  const addLabels = ['campus', 'term', t.department.toLowerCase(), t.program.toLowerCase(), 'batch', 'section', 'subject']
  const openAdd = (i: number) => {
    setError('')
    if (i === 2) { setDeptCode(''); setDeptName(''); setDeptEditId('') }
    if (i === 3) setProgramDept(departments.data?.[0]?.id ?? '')
    if (i === 5) {
      setSectionTerm(terms.data?.find((tm) => tm.status === 'active')?.id ?? terms.data?.[0]?.id ?? '')
      setSectionClassLevel('')
    }
    if (i === 6) setSubjectDept(departments.data?.[0]?.id ?? '')
    setDialog((['campus', 'term', 'department', 'program', 'batch', 'section', 'subject'] as const)[i])
  }
  const addAction = (i: number) => embedded
    ? <Button size="small" variant="outlined" onClick={() => openAdd(i)}>Add {addLabels[i]}</Button>
    : undefined

  return (
    <Box>
      {!embedded && (
        <PageHeader
          title="Institution Structure"
          subtitle="The full setup inside your institution: campuses, terms, departments, courses, sections, subjects and intake batches. Nothing is deleted silently — removals ask first, in-use records are refused."
          breadcrumb="Academic / Structure"
          actions={<Button variant="contained" onClick={() => openAdd(tab)}>Add {addLabels[tab]}</Button>}
        />
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      {!embedded && (
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab label={`Campuses (${campuses.data?.length ?? 0})`} />
          <Tab label={`${t.terms} (${terms.data?.length ?? 0})`} />
          <Tab label={`${t.departments ?? 'Departments'} (${departments.data?.length ?? 0})`} />
          <Tab label={`${t.programs} (${programs.data?.length ?? 0})`} />
          <Tab label={`Intake batches (${batches.data?.length ?? 0})`} />
          <Tab label={`Sections (${sections.data?.length ?? 0})`} />
          <Tab label={`Subjects (${subjects.length})`} />
        </Tabs>
      )}

      {visible(0) && (
        <>
        <Panel title="Campuses" subtitle="Physical sites of this institution" actions={addAction(0)}>
          {campuses.isPending && <InlineLoader label="Loading campuses…" />}
          {campuses.isError && <ErrorState message="Could not load campuses." onRetry={() => void campuses.refetch()} />}
          {campuses.isSuccess && (campuses.data?.length ?? 0) === 0 && (
            <EmptyState title="No campuses yet" message="Add the first physical site. An institution may have one or many." />
          )}
          {(campuses.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Status</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
              <TableBody>
                {campuses.data?.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell>{c.code}</TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell><Chip size="small" label={c.is_active ? 'Active' : 'Disabled'} color={c.is_active ? 'success' : 'default'} variant="outlined" /></TableCell>
                    <TableCell align="right">
                      {c.is_active && (
                        <Button size="small" color="error" disabled={busy} onClick={() => setPendingDelete({ kind: 'campus', id: c.id, label: c.name })}>
                          Deactivate
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>

        <Panel
          title="Blocks & infrastructure"
          subtitle="Blocks saved in Institution Settings, with the rooms already assigned to each. Same tenant-owned setting, shown here where campuses live."
        >
          {blockError && <Alert severity="error" sx={{ mb: 2 }}>{blockError}</Alert>}
          {settings.isPending && <InlineLoader label="Loading blocks…" />}
          {settings.isSuccess && tenantBlocks.length === 0 && (
            <EmptyState
              title="No blocks named yet"
              message="Name the buildings, hostels or wings you operate. Rooms can then be assigned to a block with a matching building name."
            />
          )}
          {tenantBlocks.length > 0 && (
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Block / building</TableCell><TableCell>Rooms</TableCell><TableCell align="right">Action</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {tenantBlocks.map((block) => (
                  <TableRow key={block} hover>
                    <TableCell>{block}</TableCell>
                    <TableCell>{(rooms.data ?? []).filter((r) => r.building === block).length}</TableCell>
                    <TableCell align="right">
                      <Button
                        size="small" color="error" disabled={updateSettings.isPending}
                        onClick={() => void saveBlocks(tenantBlocks.filter((b) => b !== block))}
                      >
                        Remove
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: 'center' }}>
            <TextField
              size="small" label="Add a block" value={newBlock}
              onChange={(e) => setNewBlock(e.target.value)}
              helperText="Institution-owned: saved through the same typed settings endpoint."
            />
            <Button
              variant="outlined" disabled={updateSettings.isPending || !newBlock.trim()}
              onClick={() => {
                const name = newBlock.trim()
                if (!name || tenantBlocks.includes(name)) return
                void saveBlocks([...tenantBlocks, name])
                setNewBlock('')
              }}
            >
              Add block
            </Button>
            <Button component={Link} to="/dashboard/academic/rooms" size="small">
              Manage rooms
            </Button>
          </Stack>
        </Panel>
        </>
      )}

      {visible(1) && (
        <Panel title={`${t.terms}`} subtitle="Dates are authoritative; there is no stale is_current flag" actions={addAction(1)}>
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
                      <Button size="small" color="error" disabled={busy} sx={{ ml: 1 }}
                        onClick={() => setPendingDelete({ kind: 'term', id: t.id, label: `${t.academic_year} · ${t.semester}` })}>
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {visible(2) && (
        <Panel title={`${t.departments} / Wings`} subtitle={`Create and manage the tenant's ${t.departments.toLowerCase()} without leaving this screen`} actions={addAction(2)}>
          {departments.isPending && <InlineLoader label={`Loading ${t.departments.toLowerCase()}…`} />}
          {departments.isError && <ErrorState message={`Could not load ${t.departments.toLowerCase()}.`} onRetry={() => void departments.refetch()} />}
          {departments.isSuccess && (departments.data?.length ?? 0) === 0 && (
            <EmptyState title={`No ${t.departments.toLowerCase()} yet`} message={`Create the first ${t.department.toLowerCase()} before adding a ${t.program.toLowerCase()}.`} />
          )}
          {(departments.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>ID</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
              <TableBody>
                {departments.data?.map((d: DepartmentRecord) => (
                  <TableRow key={d.id} hover>
                    <TableCell>{d.code}</TableCell>
                    <TableCell>{d.name}</TableCell>
                    <TableCell>{d.id}</TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => {
                        setDeptEditId(d.id); setDeptCode(d.code); setDeptName(d.name); setError(''); setDialog('departmentEdit')
                      }}>Edit</Button>
                      <Button size="small" color="error" disabled={busy} onClick={() => setPendingDelete({ kind: 'department', id: d.id, label: d.name })}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {visible(3) && (
        <Panel title={t.programs} subtitle="Grade for a school, degree branch for a college" actions={addAction(3)}>
          {programs.isPending && <InlineLoader label={`Loading ${t.programs.toLowerCase()}…`} />}
          {programs.isError && <ErrorState message={`Could not load ${t.programs.toLowerCase()}.`} onRetry={() => void programs.refetch()} />}
          {programs.isSuccess && (programs.data?.length ?? 0) === 0 && (
            <EmptyState title={`No ${t.programs.toLowerCase()} yet`} message="Create the first grade or degree branch." />
          )}
          {(programs.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>{t.department}</TableCell><TableCell>Duration</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
              <TableBody>
                {programs.data?.map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell>{p.code || p.id}</TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>{departments.data?.find((d: DepartmentRecord) => d.id === p.department_id)?.name ?? p.department_id}</TableCell>
                    <TableCell>{p.duration_years}</TableCell>
                    <TableCell align="right">
                      <Button size="small" color="error" disabled={busy} onClick={() => setPendingDelete({ kind: 'program', id: p.id, label: p.name })}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {visible(4) && (
        <Panel title="Intake batches" subtitle="Stable cohorts, not a year in a roll number" actions={addAction(4)}>
          {batches.isPending && <InlineLoader label="Loading batches…" />}
          {batches.isError && <ErrorState message="Could not load batches." onRetry={() => void batches.refetch()} />}
          {batches.isSuccess && (batches.data?.length ?? 0) === 0 && (
            <EmptyState title="No batches yet" message="Create an intake cohort for a programme." />
          )}
          {(batches.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Admission year</TableCell><TableCell>Status</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
              <TableBody>
                {batches.data?.map((b) => (
                  <TableRow key={b.id} hover>
                    <TableCell>{b.code}</TableCell>
                    <TableCell>{b.name}</TableCell>
                    <TableCell>{b.admission_year}</TableCell>
                    <TableCell><Chip size="small" label={b.is_active ? 'Active' : 'Inactive'} variant="outlined" /></TableCell>
                    <TableCell align="right">
                      <Button size="small" color="error" disabled={busy} onClick={() => setPendingDelete({ kind: 'batch', id: String(b.id), label: b.code })}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {visible(5) && (
        <Panel title="Sections (class groups)" subtitle="Class groups students are placed into, with their course and term" actions={addAction(5)}>
          {sections.isPending && <InlineLoader label="Loading sections…" />}
          {sections.isError && <ErrorState message="Could not load sections." onRetry={() => void sections.refetch()} />}
          {sections.isSuccess && (sections.data?.length ?? 0) === 0 && (
            <EmptyState title="No sections yet" message="Create the first class group under a course — admissions place students into sections." />
          )}
          {(sections.data?.length ?? 0) > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>{t.section}</TableCell><TableCell>{t.program}</TableCell><TableCell>{t.class} level</TableCell><TableCell>{t.term}</TableCell><TableCell>Academic year</TableCell><TableCell>Students</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
              <TableBody>
                {sections.data?.map((s) => {
                  const prog = programs.data?.find((p) => p.id === s.program_id)
                  const term = terms.data?.find((tm) => tm.id === s.term_id)
                  return (
                    <TableRow key={s.id} hover>
                      <TableCell>{s.name}</TableCell>
                      <TableCell>{prog?.name ?? s.program_id ?? '—'}</TableCell>
                      <TableCell>{s.class_level ?? '—'}</TableCell>
                      <TableCell>{term ? `${term.academic_year} · ${term.semester}` : (s.term_id ?? '—')}</TableCell>
                      <TableCell>{s.academic_year} · {s.semester}</TableCell>
                      <TableCell>{s.student_count}</TableCell>
                      <TableCell align="right">
                        <Button size="small" color="error" disabled={busy} onClick={() => setPendingDelete({ kind: 'section', id: s.id, label: s.name })}>Delete</Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {visible(6) && (
        <Panel title="Subjects (curriculum)" subtitle="The curriculum taught under your courses — subjects belong to departments" actions={addAction(6)}>
          {subjectsLoading && <InlineLoader label="Loading subjects…" />}
          {!subjectsLoading && subjects.length === 0 && (
            <EmptyState title="No subjects yet" message="Add the first subject to the curriculum. Enrolled students are taught these." />
          )}
          {subjects.length > 0 && (
            <Table size="small">
              <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Subject</TableCell><TableCell>{t.department}</TableCell><TableCell>Offered to</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
              <TableBody>
                {subjects.map((s) => (
                  <TableRow key={s.id} hover>
                    <TableCell>{s.subject_code}</TableCell>
                    <TableCell>{s.subject_name}</TableCell>
                    <TableCell>{s.department ?? '—'}</TableCell>
                    <TableCell>
                      {(s.offerings ?? []).length === 0 ? '—' : s.offerings!.map((o) => (
                        <Box key={o.id} sx={{ fontSize: '0.75rem' }}>
                          {programs.data?.find((p) => p.id === o.program_id)?.name ?? o.program_id ?? 'Any programme'}
                          {' · '}{o.class_level ?? 'Any class'}
                          {o.term_id ? ` · ${terms.data?.find((tm) => tm.id === o.term_id)?.semester ?? o.term_id}` : ''}
                        </Box>
                      ))}
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" color="error" disabled={busy} onClick={() => setPendingDelete({ kind: 'subject', id: s.subject_code, label: `${s.subject_code} — ${s.subject_name}` })}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} fullWidth maxWidth="sm">
        <DialogTitle>
          {dialog === 'confirm' ? 'Confirm term dates'
            : dialog === 'departmentEdit' ? `Edit ${t.department.toLowerCase()}`
            : `Add ${dialog === 'department' ? t.department.toLowerCase() : dialog}`}
        </DialogTitle>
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
                <TextField fullWidth label={t.term} value={termSemester} onChange={(e) => setTermSemester(e.target.value)} />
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
            {(dialog === 'department' || dialog === 'departmentEdit') && (
              <>
                <TextField fullWidth label="Code" value={deptCode} onChange={(e) => setDeptCode(e.target.value)} helperText="Human-facing code, e.g. AIML. The id is generated tenant-scoped." />
                <TextField fullWidth label="Name" value={deptName} onChange={(e) => setDeptName(e.target.value)} />
              </>
            )}
            {dialog === 'program' && (
              <>
                <TextField fullWidth label={`${t.program} ID`} value={programId} onChange={(e) => setProgramId(e.target.value)} helperText="Optional; leave blank for a tenant-scoped id. e.g. G5 or BTECH-CSE" />
                <TextField fullWidth label={`${t.program} name`} value={programName} onChange={(e) => setProgramName(e.target.value)} />
                <TextField select fullWidth label={t.department} value={programDept}
                  onChange={(e) => setProgramDept(e.target.value)}
                  helperText={departments.data?.length ? 'Pick a real department created on this tenant' : `Create a ${t.department.toLowerCase()} first`}>
                  <MenuItem value="">Select…</MenuItem>
                  {departments.data?.map((d: DepartmentRecord) => (
                    <MenuItem key={d.id} value={d.id}>{d.name} ({d.code})</MenuItem>
                  ))}
                </TextField>
              </>
            )}
            {dialog === 'batch' && (
              <>
                <TextField fullWidth label="Code" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} />
                <TextField fullWidth label="Name" value={batchName} onChange={(e) => setBatchName(e.target.value)} />
                <TextField fullWidth label="Admission year" type="number" value={batchYear} onChange={(e) => setBatchYear(e.target.value)} />
              </>
            )}
            {dialog === 'section' && (
              <>
                <TextField fullWidth label="Section name" value={sectionName} onChange={(e) => setSectionName(e.target.value)} placeholder="e.g. CSE-A" />
                <TextField select fullWidth label={`${t.program} (course)`} value={sectionProgram} onChange={(e) => setSectionProgram(e.target.value)}>
                  <MenuItem value="">No course yet</MenuItem>
                  {programs.data?.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                </TextField>
                <TextField select fullWidth label="Class level / year of study" value={sectionClassLevel} onChange={(e) => setSectionClassLevel(e.target.value)}
                  helperText={classLevels.length ? 'From your Institution Settings class levels.' : 'Configure class levels in Institution Settings first.'}>
                  <MenuItem value="">No class level</MenuItem>
                  {classLevels.map((level) => <MenuItem key={level} value={level}>{level}</MenuItem>)}
                </TextField>
                <TextField select fullWidth label="Term" value={sectionTerm} onChange={(e) => setSectionTerm(e.target.value)}>
                  <MenuItem value="">No term yet</MenuItem>
                  {terms.data?.map((tm) => <MenuItem key={tm.id} value={tm.id}>{tm.academic_year} · {tm.semester}</MenuItem>)}
                </TextField>
                <Stack direction="row" spacing={2}>
                  <TextField fullWidth label="Academic year" value={sectionYear} onChange={(e) => setSectionYear(e.target.value)} />
                  <TextField fullWidth label={t.term} value={sectionSemester} onChange={(e) => setSectionSemester(e.target.value)} />
                </Stack>
              </>
            )}
            {dialog === 'subject' && (
              <>
                <TextField fullWidth label="Subject code" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} placeholder="e.g. CS101" />
                <TextField fullWidth label="Subject name" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />
                <TextField select fullWidth label={`${t.department} (optional)`} value={subjectDept} onChange={(e) => setSubjectDept(e.target.value)}>
                  <MenuItem value="">No department</MenuItem>
                  {departments.data?.map((d: DepartmentRecord) => <MenuItem key={d.id} value={d.id}>{d.name} ({d.code})</MenuItem>)}
                </TextField>
                <TextField fullWidth type="number" label="Credits (optional)" value={subjectCredits} onChange={(e) => setSubjectCredits(e.target.value)} />
                <Typography variant="caption" color="text.secondary">
                  Offer this subject to a real class — a department alone is not an offering.
                </Typography>
                <TextField select fullWidth label={`${t.program} (optional)`} value={subjectProgram} onChange={(e) => setSubjectProgram(e.target.value)}>
                  <MenuItem value="">No programme</MenuItem>
                  {programs.data?.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                </TextField>
                <TextField select fullWidth label={`${t.class} level (optional)`} value={subjectClassLevel} onChange={(e) => setSubjectClassLevel(e.target.value)}>
                  <MenuItem value="">No class level</MenuItem>
                  {classLevels.map((level) => <MenuItem key={level} value={level}>{level}</MenuItem>)}
                </TextField>
                <TextField select fullWidth label={`${t.term} (optional)`} value={subjectTerm} onChange={(e) => setSubjectTerm(e.target.value)}>
                  <MenuItem value="">Any term</MenuItem>
                  {terms.data?.map((tm) => <MenuItem key={tm.id} value={tm.id}>{tm.academic_year} · {tm.semester}</MenuItem>)}
                </TextField>
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} fullWidth maxWidth="xs">
        <DialogTitle>{pendingDelete?.kind === 'campus' ? 'Deactivate campus?' : 'Delete?'}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {pendingDelete?.kind === 'campus' ? (
              <>Deactivate <strong>{pendingDelete.label}</strong>? Campuses are never hard-deleted — existing records keep pointing at it; it just stops being offered for new setup.</>
            ) : (
              <>Delete <strong>{pendingDelete?.label}</strong>? This cannot be undone. If records still use it, the server will refuse with a reason.</>
            )}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDelete(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => void executeDelete()} disabled={busy}>
            {pendingDelete?.kind === 'campus' ? 'Deactivate' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
