/**
 * Exam Branch review workspace.
 *
 * The single destination for the question-paper workflow: it tracks every
 * examination's candidates, groups them by examination + subject, opens each
 * submission for review, and hosts the final-paper selection for each subject
 * group. Candidate management is not duplicated anywhere else.
 *
 * Summary counts come from `GET /exam-papers/review/workspace`; the grouped
 * candidate cards come from `GET /exam-papers/groups`. Per-group counts are
 * derived from the unfiltered workspace rows so a filter never undercounts a
 * visible group.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material'
import {
  CheckCircle2,
  Clock,
  CornerDownLeft,
  Eye,
  FileText,
  Filter,
  Gavel,
  GraduationCap,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import ExamManagementTabs from '../components/ExamManagementTabs'
import CandidateGroupCard, {
  type CandidateGroupStats,
} from '../components/candidate/CandidateGroupCard'
import { IconBadge, TonePill, type ReviewTone } from '../components/review/reviewUi'
import { REVIEW_STATUS_LABEL } from '../components/review/reviewStatus'
import { candidateGroupKey, reviewRowGroupKey } from '../candidates'
import { useExamPermissions } from '../hooks/useExamPermissions'
import { useExaminations } from '../hooks/useExamPapers'
import { useCandidateGroups } from '../hooks/useExamCandidates'
import { useReviewWorkspace } from '../hooks/useExamReviews'
import { apiErrorMessage, availableExaminations } from '../types'
import type {
  CandidateGroupListItem,
  ReviewWorkspaceFilters,
  ReviewWorkspaceSummary,
} from '../types'

type IconComponent = typeof FileText

const PRIMARY_METRICS: {
  key: keyof ReviewWorkspaceSummary
  label: string
  hint: string
  icon: IconComponent
  tone: ReviewTone
}[] = [
  {
    key: 'awaiting_review',
    label: 'Awaiting review',
    hint: 'Submitted and not yet reviewed',
    icon: Eye,
    tone: 'warning',
  },
  {
    key: 'returned_for_correction',
    label: 'Returned for correction',
    hint: 'Needs a revised submission',
    icon: CornerDownLeft,
    tone: 'error',
  },
  {
    key: 'pending_submissions',
    label: 'Pending submissions',
    hint: 'Assigned faculty yet to submit',
    icon: Clock,
    tone: 'info',
  },
  {
    key: 'submitted_papers',
    label: 'Submitted papers',
    hint: 'Complete submissions',
    icon: CheckCircle2,
    tone: 'success',
  },
]

const SECONDARY_METRICS: {
  key: keyof ReviewWorkspaceSummary
  label: string
  icon: IconComponent
}[] = [
  { key: 'total_examinations', label: 'Examinations', icon: GraduationCap },
  { key: 'total_papers', label: 'Papers', icon: FileText },
  { key: 'assigned_papers', label: 'Assigned', icon: Users },
  { key: 'reopened_drafts', label: 'Reopened drafts', icon: RotateCcw },
]

const PAPER_STATUS_OPTIONS = ['draft', 'assigned', 'in_progress', 'submitted', 'locked', 'archived']

interface GroupWithStats {
  group: CandidateGroupListItem
  stats: CandidateGroupStats
}

function MetricCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: IconComponent
  label: string
  value: number | string
  hint: string
  tone: ReviewTone
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: { xs: 1.5, sm: 1.75 },
        borderRadius: 2.5,
        display: 'flex',
        gap: 1.5,
        alignItems: 'flex-start',
        minWidth: 0,
      }}
    >
      <IconBadge icon={icon} tone={tone} size={38} />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            fontSize: { xs: '1.5rem', sm: '1.75rem' },
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: '-0.02em',
          }}
        >
          {value}
        </Typography>
        <Typography variant="caption" sx={{ display: 'block', mt: 0.75, fontWeight: 700 }} noWrap>
          {label}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: { xs: 'none', sm: 'block' }, lineHeight: 1.35 }}
        >
          {hint}
        </Typography>
      </Box>
    </Paper>
  )
}

function ExaminationHeader({
  entry,
}: {
  entry: {
    name: string
    academicYear: string | null
    items: GroupWithStats[]
    stats: { candidates: number; submitted: number; awaiting: number; finalised: number }
  }
}) {
  const subjectCount = entry.items.length
  return (
    <Box
      sx={(theme) => ({
        px: { xs: 1.5, sm: 2 },
        py: { xs: 1.25, sm: 1.5 },
        borderRadius: 2.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.1 : 0.045),
      })}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.25}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          <IconBadge icon={GraduationCap} tone="primary" size={38} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {entry.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
              {[
                entry.academicYear,
                `${subjectCount} subject${subjectCount === 1 ? '' : 's'}`,
                `${entry.stats.candidates} candidate${entry.stats.candidates === 1 ? '' : 's'}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          <TonePill
            icon={CheckCircle2}
            tone={entry.stats.submitted ? 'success' : 'neutral'}
            label={`${entry.stats.submitted} submitted`}
          />
          <TonePill
            icon={Eye}
            tone={entry.stats.awaiting ? 'warning' : 'neutral'}
            label={`${entry.stats.awaiting} awaiting`}
          />
          <TonePill
            icon={Gavel}
            tone={entry.stats.finalised ? 'primary' : 'neutral'}
            label={`${entry.stats.finalised}/${subjectCount} finalised`}
          />
        </Stack>
      </Stack>
    </Box>
  )
}

export default function ReviewWorkspace() {
  const permissions = useExamPermissions()
  const [filters, setFilters] = useState<ReviewWorkspaceFilters>({})

  const examsQuery = useExaminations()
  const allQuery = useReviewWorkspace({})
  const listQuery = useReviewWorkspace(filters)
  const groupsQuery = useCandidateGroups({
    examination_id: filters.examination_id,
    subject: filters.subject,
  })

  const summary = allQuery.data?.summary
  const rows = useMemo(() => listQuery.data?.items ?? [], [listQuery.data])
  const groups = useMemo(() => groupsQuery.data?.items ?? [], [groupsQuery.data])

  // Only valid, currently available examinations belong in the filter: the
  // examination list also returns archived (retired) rows, which must not be
  // selectable here.
  const examinationOptions = useMemo(
    () => availableExaminations(examsQuery.data ?? []),
    [examsQuery.data],
  )

  const facultyOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const row of allQuery.data?.items ?? []) {
      if (row.faculty_user_id) {
        map.set(row.faculty_user_id, row.faculty_name ?? row.faculty_user_id)
      }
    }
    return Array.from(map.entries())
  }, [allQuery.data])

  const academicYears = useMemo(() => {
    const years = new Set<string>()
    for (const exam of examinationOptions) {
      if (exam.academic_year) years.add(exam.academic_year)
    }
    return Array.from(years).sort().reverse()
  }, [examinationOptions])

  const departmentOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const row of allQuery.data?.items ?? []) {
      if (row.department_id) {
        map.set(row.department_id, row.department_name ?? row.department_id)
      }
    }
    return Array.from(map.entries())
  }, [allQuery.data])

  /**
   * Per-group counts come from the *unfiltered* workspace rows, so a filter
   * never hides part of a subject's submission picture. The filtered query
   * still decides which subjects are visible.
   */
  const groupAggregates = useMemo(() => {
    const rowsAll = allQuery.data?.items ?? []
    const facultyNames = new Map<string, string>()
    const stats = new Map<string, CandidateGroupStats>()

    for (const row of rowsAll) {
      if (row.faculty_user_id && row.faculty_name) {
        facultyNames.set(row.faculty_user_id, row.faculty_name)
      }
      const key = reviewRowGroupKey(row)
      const entry =
        stats.get(key) ??
        ({
          submitted: 0,
          awaitingReview: 0,
          returned: 0,
          pending: 0,
          finalFacultyName: null,
        } satisfies CandidateGroupStats)

      if (row.submitted) {
        entry.submitted += 1
        if (row.review_status === 'pending') entry.awaitingReview += 1
      } else {
        entry.pending += 1
      }
      if (row.review_status === 'changes_requested') entry.returned += 1
      stats.set(key, entry)
    }
    return { stats, facultyNames }
  }, [allQuery.data])

  const visibleGroups = useMemo(() => {
    const visibleKeys = new Set(rows.map(reviewRowGroupKey))
    return groups.filter((group) => visibleKeys.has(candidateGroupKey(group)))
  }, [rows, groups])

  const groupsWithStats = useMemo<GroupWithStats[]>(
    () =>
      visibleGroups.map((group) => {
        const base = groupAggregates.stats.get(candidateGroupKey(group))
        const finalFacultyName = group.final_selection_faculty_user_id
          ? (groupAggregates.facultyNames.get(group.final_selection_faculty_user_id) ?? null)
          : null
        return {
          group,
          stats: {
            submitted: base?.submitted ?? 0,
            awaitingReview: base?.awaitingReview ?? 0,
            returned: base?.returned ?? 0,
            pending: base?.pending ?? 0,
            finalFacultyName,
          },
        }
      }),
    [visibleGroups, groupAggregates],
  )

  const byExamination = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; academicYear: string | null; items: GroupWithStats[] }
    >()
    for (const entry of groupsWithStats) {
      const group = entry.group
      const existing = map.get(group.examination_id)
      if (existing) {
        existing.items.push(entry)
      } else {
        map.set(group.examination_id, {
          id: group.examination_id,
          name: group.examination_name ?? 'Examination',
          academicYear: group.academic_year,
          items: [entry],
        })
      }
    }
    return Array.from(map.values())
      .map((entry) => {
        const items = [...entry.items].sort((a, b) =>
          (a.group.subject_code ?? a.group.subject_name).localeCompare(
            b.group.subject_code ?? b.group.subject_name,
          ),
        )
        const stats = items.reduce(
          (acc, item) => ({
            candidates: acc.candidates + item.group.candidate_count,
            submitted: acc.submitted + item.stats.submitted,
            awaiting: acc.awaiting + item.stats.awaitingReview,
            finalised: acc.finalised + (item.group.has_final_selection ? 1 : 0),
          }),
          { candidates: 0, submitted: 0, awaiting: 0, finalised: 0 },
        )
        return { ...entry, items, stats }
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [groupsWithStats])

  const patch = (key: keyof ReviewWorkspaceFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value || undefined }))
  }

  const clearFilters = () => setFilters({})

  const refetchAll = () => {
    void allQuery.refetch()
    void listQuery.refetch()
    void groupsQuery.refetch()
  }

  const hasFilters = Object.values(filters).some(Boolean)
  const activeFilterCount = Object.values(filters).filter(Boolean).length
  const isLoading = allQuery.isLoading || listQuery.isLoading || groupsQuery.isLoading
  const isFetching = allQuery.isFetching || listQuery.isFetching || groupsQuery.isFetching
  const isError = allQuery.isError || listQuery.isError || groupsQuery.isError

  if (!permissions.loading && !permissions.canReview && !permissions.canManagePapers) {
    return (
      <Box>
        <ExamManagementTabs value="review" />
        <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1500, mx: 'auto' }}>
          <Alert severity="info">
            You do not have examination review permission. Ask the examination branch if you
            need access to the review workspace.
          </Alert>
        </Box>
      </Box>
    )
  }

  return (
    <Box>
      <ExamManagementTabs value="review" />
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
        <Reveal>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ md: 'flex-end' }}
            spacing={2}
            sx={{ mb: 2.5 }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.01em' }}>
                Review workspace
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5, maxWidth: 780 }}
              >
                Review every faculty submission for a subject, request corrections where needed, and
                choose one complete final paper. Questions are never combined across candidates.
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshCw size={15} />}
              onClick={refetchAll}
              disabled={isFetching}
              sx={{ textTransform: 'none', alignSelf: { xs: 'flex-start', md: 'auto' } }}
            >
              Refresh
            </Button>
          </Stack>
        </Reveal>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(4, minmax(0, 1fr))',
            },
            gap: 1.25,
          }}
        >
          {PRIMARY_METRICS.map((metric) => (
            <MetricCard
              key={metric.key}
              icon={metric.icon}
              label={metric.label}
              hint={metric.hint}
              tone={metric.tone}
              value={summary ? summary[metric.key] : '—'}
            />
          ))}
        </Box>

        <Paper
          variant="outlined"
          sx={{
            mt: 1.25,
            mb: 2.5,
            borderRadius: 2.5,
            px: { xs: 1.5, sm: 2 },
            py: 1.1,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: { xs: 2, sm: 3.5 },
            rowGap: 1,
          }}
        >
          {SECONDARY_METRICS.map((metric) => {
            const Icon = metric.icon
            return (
              <Stack key={metric.key} direction="row" spacing={0.75} alignItems="center">
                <Icon size={15} style={{ opacity: 0.55 }} />
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {summary ? summary[metric.key] : '—'}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {metric.label}
                </Typography>
              </Stack>
            )
          })}
        </Paper>

        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 3, borderRadius: 2.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            spacing={1}
            sx={{ mb: 1.5 }}
          >
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Filter size={16} style={{ opacity: 0.65 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Filters
              </Typography>
              {activeFilterCount > 0 && (
                <Chip
                  size="small"
                  color="primary"
                  variant="outlined"
                  label={`${activeFilterCount} active`}
                />
              )}
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              {isFetching && !isLoading && <CircularProgress size={14} />}
              {hasFilters && (
                <Button
                  size="small"
                  startIcon={<X size={14} />}
                  onClick={clearFilters}
                  sx={{ textTransform: 'none' }}
                >
                  Clear all
                </Button>
              )}
            </Stack>
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(4, minmax(0, 1fr))',
              },
              gap: 1.25,
            }}
          >
            <TextField
              size="small"
              placeholder="Search subject"
              value={filters.subject ?? ''}
              onChange={(event) => patch('subject', event.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={15} />
                  </InputAdornment>
                ),
                endAdornment: filters.subject ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label="Clear subject search"
                      onClick={() => patch('subject', '')}
                    >
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ) : undefined,
              }}
            />
            <TextField
              select
              size="small"
              label="Examination"
              value={filters.examination_id ?? ''}
              onChange={(event) => patch('examination_id', event.target.value)}
            >
              <MenuItem value="">All examinations</MenuItem>
              {examinationOptions.map((exam) => (
                <MenuItem key={exam.id} value={exam.id}>
                  {exam.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Academic year"
              value={filters.academic_year ?? ''}
              onChange={(event) => patch('academic_year', event.target.value)}
            >
              <MenuItem value="">All years</MenuItem>
              {academicYears.map((year) => (
                <MenuItem key={year} value={year}>
                  {year}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Department"
              value={filters.department_id ?? ''}
              onChange={(event) => patch('department_id', event.target.value)}
            >
              <MenuItem value="">All departments</MenuItem>
              {departmentOptions.map(([id, name]) => (
                <MenuItem key={id} value={id}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Faculty"
              value={filters.faculty_user_id ?? ''}
              onChange={(event) => patch('faculty_user_id', event.target.value)}
            >
              <MenuItem value="">All faculty</MenuItem>
              {facultyOptions.map(([id, name]) => (
                <MenuItem key={id} value={id}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Paper status"
              value={filters.paper_status ?? ''}
              onChange={(event) => patch('paper_status', event.target.value)}
            >
              <MenuItem value="">Any</MenuItem>
              {PAPER_STATUS_OPTIONS.map((status) => (
                <MenuItem key={status} value={status}>
                  {status.replace('_', ' ')}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Submission"
              value={filters.submission_status ?? ''}
              onChange={(event) => patch('submission_status', event.target.value)}
            >
              <MenuItem value="">Any</MenuItem>
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="submitted">Submitted</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="Review"
              value={filters.review_status ?? ''}
              onChange={(event) => patch('review_status', event.target.value)}
            >
              <MenuItem value="">Any</MenuItem>
              {Object.entries(REVIEW_STATUS_LABEL).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
              <MenuItem value="none">Not submitted</MenuItem>
            </TextField>
          </Box>
        </Paper>

        {isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={refetchAll}>
                Retry
              </Button>
            }
          >
            {apiErrorMessage(
              groupsQuery.error ?? listQuery.error ?? allQuery.error,
              'Could not load the review workspace.',
            )}
          </Alert>
        ) : isLoading ? (
          <Stack spacing={1.5}>
            {[0, 1, 2].map((key) => (
              <Paper key={key} variant="outlined" sx={{ borderRadius: 2.5, p: { xs: 1.5, sm: 2 } }}>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <Skeleton variant="rounded" width={36} height={36} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Skeleton width="45%" height={22} />
                    <Skeleton width="65%" height={16} />
                  </Box>
                  <Skeleton variant="rounded" width={110} height={26} />
                </Stack>
                <Stack direction="row" spacing={0.75} sx={{ mt: 1.5 }}>
                  <Skeleton variant="rounded" width={92} height={22} />
                  <Skeleton variant="rounded" width={118} height={22} />
                  <Skeleton variant="rounded" width={104} height={22} />
                </Stack>
              </Paper>
            ))}
          </Stack>
        ) : visibleGroups.length === 0 ? (
          <Box
            sx={(theme) => ({
              textAlign: 'center',
              py: { xs: 6, sm: 8 },
              px: 2,
              borderRadius: 2.5,
              border: '1px dashed',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.02 : 0.012),
            })}
          >
            <Box
              sx={(theme) => ({
                width: 52,
                height: 52,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                mx: 'auto',
                bgcolor: alpha(theme.palette.primary.main, 0.1),
                color: 'primary.main',
              })}
            >
              <FileText size={24} />
            </Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 1.5 }}>
              No candidate papers match these filters
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Candidate papers appear here once they are created for an examination subject.
            </Typography>
            {hasFilters && (
              <Button onClick={clearFilters} sx={{ mt: 2, textTransform: 'none' }}>
                Clear filters
              </Button>
            )}
          </Box>
        ) : (
          <Stack spacing={3}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ sm: 'center' }}
              spacing={1}
            >
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Subject review groups
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {visibleGroups.length} subject group{visibleGroups.length === 1 ? '' : 's'} ·{' '}
                  {byExamination.length} examination{byExamination.length === 1 ? '' : 's'}
                  {hasFilters ? ' · filtered' : ''}
                </Typography>
              </Box>
              {isFetching && !isLoading && (
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <CircularProgress size={13} />
                  <Typography variant="caption" color="text.secondary">
                    Refreshing…
                  </Typography>
                </Stack>
              )}
            </Stack>

            {byExamination.map((entry) => (
              <Box key={entry.id}>
                <ExaminationHeader entry={entry} />
                <Stack spacing={1.25} sx={{ mt: 1.25 }}>
                  {entry.items.map(({ group, stats }) => (
                    <CandidateGroupCard key={group.id} group={group} stats={stats} />
                  ))}
                </Stack>
              </Box>
            ))}

            <Typography variant="caption" color="text.secondary">
              A final paper is always one complete faculty submission. Drafts, reopened drafts and
              incomplete submissions cannot be selected, and no questions are ever combined across
              faculty.
            </Typography>
          </Stack>
        )}
      </Box>
    </Box>
  )
}