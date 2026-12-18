/**
 * Examinations list — the examination-branch landing page.
 *
 * Shows every examination the caller may read, with the papers they can open.
 * Branch users create and edit examinations; faculty see only assigned papers
 * (the backend already filters the paper list) and never get setup controls.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { CalendarDays, FilePlus2, FileText, GraduationCap, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { useDepartments, useSections } from '@hooks/useApi'
import ExamManagementTabs from '../components/ExamManagementTabs'
import { ExamEmptyState, ExamPageHeader } from '../components/ExamPageUi'
import { IconBadge } from '../components/review/reviewUi'
import { useExamPermissions } from '../hooks/useExamPermissions'
import { useExaminations, usePapers } from '../hooks/useExamPapers'
import { useExamCategories } from '../hooks/useExamSetupLookups'
import { examCategoryLabel, formatUpdated } from '../types'
import type { Examination, PaperStatus } from '../types'

const STATUS_FILTERS: { value: string | null; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
  { value: null, label: 'All' },
]

const PAPER_STATUS_COLOR: Record<PaperStatus, 'default' | 'primary' | 'success' | 'warning'> = {
  draft: 'default',
  assigned: 'primary',
  in_progress: 'warning',
  submitted: 'success',
  locked: 'success',
  archived: 'default',
}

const STATUS_COLOR: Record<string, 'default' | 'primary' | 'success' | 'warning'> = {
  published: 'success',
  archived: 'default',
  draft: 'warning',
}

export default function ExaminationsList() {
  const theme = useTheme()
  const navigate = useNavigate()
  const permissions = useExamPermissions()
  const [status, setStatus] = useState<string | null>('active')
  const [search, setSearch] = useState('')
  const categoriesQuery = useExamCategories()

  // "Active" is a client-side view (the API has no such status): fetch every
  // examination and drop archived ones so the default list stays clean.
  const examsQuery = useExaminations(status === 'active' ? null : status)
  const papersQuery = usePapers()
  const departmentsQuery = useDepartments()
  const sectionsQuery = useSections()

  const departmentName = useMemo(() => {
    const map = new Map<string, string>()
    for (const department of departmentsQuery.data ?? []) map.set(department.id, department.name)
    return map
  }, [departmentsQuery.data])

  const sectionName = useMemo(() => {
    const map = new Map<string, string>()
    for (const section of sectionsQuery.data ?? []) map.set(section.id, section.name)
    return map
  }, [sectionsQuery.data])

  const papersByExam = useMemo(() => {
    const map = new Map<string, { count: number; papers: { id: string; title: string; status: PaperStatus }[] }>()
    for (const paper of papersQuery.data ?? []) {
      const entry = map.get(paper.examination_id) ?? { count: 0, papers: [] }
      entry.count += 1
      entry.papers.push({ id: paper.id, title: paper.title, status: paper.status })
      map.set(paper.examination_id, entry)
    }
    return map
  }, [papersQuery.data])

  const visible = useMemo(() => {
    const list = (examsQuery.data ?? []).filter(
      (exam) => status !== 'active' || exam.status !== 'archived',
    )
    const needle = search.trim().toLowerCase()
    if (!needle) return list
    return list.filter((exam) =>
      [exam.name, exam.code, exam.course_code, exam.academic_year]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle)),
    )
  }, [examsQuery.data, search, status])

  const createHref = '/dashboard/examinations/setup'
  const hasSearch = search.trim().length > 0

  return (
    <Box>
      <ExamManagementTabs value="examinations" />
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
        <Reveal>
          <ExamPageHeader
            icon={GraduationCap}
            title="Examinations"
            description="Set up examinations and prepare their question papers using the institution's approved templates."
            actions={
              permissions.canManagePapers ? (
                <Button
                  variant="contained"
                  startIcon={<FilePlus2 size={17} />}
                  onClick={() => navigate(createHref)}
                  sx={{ textTransform: 'none' }}
                >
                  New examination
                </Button>
              ) : undefined
            }
          />
        </Reveal>

        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, borderRadius: 2.5 }}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.5}
              alignItems={{ md: 'center' }}
              justifyContent="space-between"
            >
              <TextField
                size="small"
                placeholder="Search by name, code or academic year"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                sx={{ flex: 1, maxWidth: { md: 420 } }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={15} />
                    </InputAdornment>
                  ),
                  endAdornment: search ? (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        aria-label="Clear search"
                        onClick={() => setSearch('')}
                      >
                        <X size={14} />
                      </IconButton>
                    </InputAdornment>
                  ) : undefined,
                }}
              />
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center">
                <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
                  Status
                </Typography>
                {STATUS_FILTERS.map((filter) => (
                  <Chip
                    key={filter.value ?? 'all'}
                    size="small"
                    label={filter.label}
                    color={status === filter.value ? 'primary' : 'default'}
                    variant={status === filter.value ? 'filled' : 'outlined'}
                    onClick={() => setStatus(filter.value)}
                  />
                ))}
              </Stack>
            </Stack>
          </Paper>

        {papersQuery.isError && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => void papersQuery.refetch()}>
                Retry
              </Button>
            }
          >
            Question papers could not be loaded. Examinations are shown, but paper counts and
            details may be missing.
          </Alert>
        )}

        {examsQuery.isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void examsQuery.refetch()}>
                Retry
              </Button>
            }
          >
            Could not load examinations.
          </Alert>
        ) : examsQuery.isLoading ? (
          <Stack spacing={1.5}>
            {[0, 1, 2].map((key) => (
              <Paper key={key} variant="outlined" sx={{ borderRadius: 2.5, p: { xs: 1.75, sm: 2 } }}>
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Skeleton variant="rounded" width={38} height={38} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Skeleton width="40%" height={22} />
                    <Skeleton width="65%" height={16} />
                  </Box>
                  <Skeleton variant="rounded" width={90} height={32} />
                </Stack>
                <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                  <Skeleton variant="rounded" width={110} height={24} />
                  <Skeleton variant="rounded" width={90} height={24} />
                </Stack>
              </Paper>
            ))}
          </Stack>
        ) : visible.length === 0 ? (
          <ExamEmptyState
            icon={FileText}
            title="No examinations found"
            description={
              hasSearch
                ? 'No examination matches this search. Try a different name, code or academic year.'
                : permissions.canManagePapers
                  ? 'Create an examination to start preparing question papers.'
                  : 'Examinations appear here once the examination branch publishes them.'
            }
            action={
              hasSearch ? (
                <Button onClick={() => setSearch('')} sx={{ textTransform: 'none' }}>
                  Clear search
                </Button>
              ) : permissions.canManagePapers ? (
                <Button
                  variant="contained"
                  startIcon={<FilePlus2 size={16} />}
                  onClick={() => navigate(createHref)}
                  sx={{ textTransform: 'none' }}
                >
                  New examination
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Box>
            <Stack
              direction="row"
              alignItems="baseline"
              justifyContent="space-between"
              sx={{ mb: 1.25 }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {visible.length} examination{visible.length === 1 ? '' : 's'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {status === null ? 'All statuses' : STATUS_FILTERS.find((f) => f.value === status)?.label}
                {hasSearch ? ' · filtered' : ''}
              </Typography>
            </Stack>

            <Stack spacing={1.5}>
              {visible.map((exam: Examination) => {
                const papers = papersByExam.get(exam.id)
                const context = [
                  examCategoryLabel(exam.category, categoriesQuery.data?.all_categories),
                  exam.academic_year,
                  exam.semester ? `Semester ${exam.semester}` : null,
                  exam.section_id ? sectionName.get(exam.section_id) ?? null : null,
                  exam.department_id ? departmentName.get(exam.department_id) ?? null : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
                const updated = formatUpdated(exam.updated_at)
                return (
                  <Paper
                    key={exam.id}
                    variant="outlined"
                    sx={{
                      borderRadius: 2.5,
                      p: { xs: 1.75, sm: 2 },
                      transition: 'border-color 160ms ease',
                      '&:hover': { borderColor: alpha(theme.palette.primary.main, 0.38) },
                    }}
                  >
                    <Stack
                      direction={{ xs: 'column', md: 'row' }}
                      spacing={2}
                      alignItems={{ md: 'flex-start' }}
                    >
                      <Stack
                        direction="row"
                        spacing={1.25}
                        alignItems="flex-start"
                        sx={{ flex: 1, minWidth: 0 }}
                      >
                        <IconBadge icon={FileText} tone={exam.status === 'archived' ? 'info' : 'primary'} size={38} />
                        <Box sx={{ minWidth: 0 }}>
                          <Stack
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Typography
                              variant="subtitle1"
                              sx={{
                                fontWeight: 700,
                                cursor: permissions.canManagePapers ? 'pointer' : 'default',
                                '&:hover': permissions.canManagePapers
                                  ? { color: 'primary.main' }
                                  : undefined,
                              }}
                              onClick={() =>
                                permissions.canManagePapers &&
                                navigate(`${createHref}/${exam.id}`)
                              }
                            >
                              {exam.name}
                            </Typography>
                            <Chip
                              size="small"
                              variant="outlined"
                              label={exam.status}
                              color={STATUS_COLOR[exam.status] ?? 'default'}
                            />
                            {exam.code && (
                              <Chip
                                size="small"
                                variant="outlined"
                                label={exam.code}
                                sx={{ fontFamily: 'monospace' }}
                              />
                            )}
                          </Stack>
                          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                            {context}
                          </Typography>
                          <Stack
                            direction="row"
                            spacing={2}
                            sx={{ mt: 0.75 }}
                            flexWrap="wrap"
                            useFlexGap
                          >
                            {exam.starts_on && (
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <CalendarDays size={13} style={{ opacity: 0.6 }} />
                                <Typography variant="caption" color="text.secondary">
                                  {new Date(`${exam.starts_on}T00:00:00`).toLocaleDateString()}
                                </Typography>
                              </Stack>
                            )}
                            {typeof exam.settings_json?.max_marks === 'number' && (
                              <Typography variant="caption" color="text.secondary">
                                Maximum {exam.settings_json.max_marks} marks
                              </Typography>
                            )}
                            {typeof exam.settings_json?.duration_minutes === 'number' && (
                              <Typography variant="caption" color="text.secondary">
                                {exam.settings_json.duration_minutes} minutes
                              </Typography>
                            )}
                            {papers && (
                              <Typography variant="caption" color="text.secondary">
                                {papers.count} paper{papers.count === 1 ? '' : 's'}
                              </Typography>
                            )}
                            {updated && (
                              <Typography variant="caption" color="text.disabled">
                                Updated {updated}
                              </Typography>
                            )}
                          </Stack>
                        </Box>
                      </Stack>

                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        flexWrap="wrap"
                        useFlexGap
                        sx={{ alignSelf: { xs: 'flex-start', md: 'center' }, flexShrink: 0 }}
                      >
                        {(papers?.papers ?? []).slice(0, 3).map((paper) => {
                          // Soft-tinted status colour: keeps the paper-status hue
                          // (grey draft, teal assigned, orange in-progress, green
                          // submitted) while reading as a modern label chip.
                          const statusKey = PAPER_STATUS_COLOR[paper.status]
                          const tone =
                            statusKey === 'default'
                              ? theme.palette.text.secondary
                              : theme.palette[statusKey].main
                          const isDark = theme.palette.mode === 'dark'
                          return (
                            <Chip
                              key={paper.id}
                              size="small"
                              icon={<FileText size={13} />}
                              label={paper.title}
                              onClick={() => navigate(`/dashboard/examinations/papers/${paper.id}`)}
                              sx={{
                                maxWidth: 220,
                                height: 26,
                                borderRadius: 999,
                                color: tone,
                                bgcolor: alpha(tone, isDark ? 0.16 : 0.1),
                                border: '1px solid',
                                borderColor: alpha(tone, isDark ? 0.42 : 0.28),
                                fontWeight: 600,
                                fontSize: '0.75rem',
                                letterSpacing: '0.015em',
                                transition:
                                  'background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease, transform 120ms ease',
                                '& .MuiChip-label': { px: 1.25 },
                                '& .MuiChip-icon': { ml: 1.25, mr: -0.5, color: 'inherit' },
                                '&:hover': {
                                  bgcolor: alpha(tone, isDark ? 0.24 : 0.16),
                                  borderColor: alpha(tone, isDark ? 0.6 : 0.45),
                                  boxShadow: `0 2px 8px ${alpha(tone, isDark ? 0.3 : 0.22)}`,
                                  transform: 'translateY(-1px)',
                                },
                                '&:active': {
                                  transform: 'translateY(0) scale(0.97)',
                                  boxShadow: 'none',
                                },
                              }}
                            />
                          )
                        })}
                        {papers && papers.count > 3 && (
                          <Chip size="small" variant="outlined" label={`+${papers.count - 3} more`} />
                        )}
                        {permissions.canManagePapers && (
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={() => navigate(`${createHref}/${exam.id}`)}
                            sx={{ textTransform: 'none' }}
                          >
                            Manage
                          </Button>
                        )}
                        {!permissions.canManagePapers && !papers && (
                          <Typography variant="caption" color="text.secondary">
                            No paper assigned to you
                          </Typography>
                        )}
                      </Stack>
                    </Stack>
                  </Paper>
                )
              })}
            </Stack>
          </Box>
        )}
      </Box>
    </Box>
  )
}