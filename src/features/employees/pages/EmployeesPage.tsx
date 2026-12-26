/**
 * Employees — landing page (separate module, like Admissions).
 * UI mirrors the Admissions list: PageHeader with Refresh + primary action,
 * colored stat pills, and a recent-records table with progress rings and a
 * next-step action per row. Department distribution bars sit alongside.
 * All numbers come from GET /api/v1/employees/stats (real tenant data).
 */
import type { ReactNode } from 'react'
import {
  alpha,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  LinearProgress,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useTheme,
} from '@mui/material'
import { BadgeCheck, Clock, FilePlus2, FileText, RefreshCw, UserCheck, Users, UserX } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Permission } from '@shared/lib/rbac'
import { Can } from '@shared/components/Can'
import { useDepartments } from '@hooks/useApi'
import { Reveal } from '@shared/components/Reveal'
import { ErrorState, PageHeader, Panel } from '@features/platform/ui'
import { useEmployeeStats } from '../api'
import { progressTierColor, progressTierLabel } from '../workflow'
import { CircleProgress } from '@/components/ui/circle-progress'
import EmployeeStateChip from '../components/EmployeeStateChip'

const getInitials = (name?: string | null): string =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

/** Table header cell style — same as Admissions/Manage directories. */
const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, whiteSpace: 'nowrap',
} as const

/** Stat pill — same design as Admissions/Manage Employees pills. */
function StatPill({ icon, label, value, color, border, headerBg }: { icon: ReactNode; label: string; value: ReactNode; color: string; border: string; headerBg: string }) {
  return (
    <Card
      sx={{
        px: 2, py: 1.25, borderRadius: '14px', border: '1px solid', borderColor: border,
        bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1.5,
        minWidth: 0, boxShadow: 'none',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': { transform: 'translateY(-2px)', borderColor: alpha(color, 0.35), boxShadow: `0 4px 14px ${alpha(color, 0.08)}` },
      }}
    >
      <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: alpha(color, 0.12), color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }} noWrap>
          {label}
        </Typography>
        <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
          {value}
        </Typography>
      </Box>
    </Card>
  )
}

export default function EmployeesPage() {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const pillBorder = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const pillHeaderBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const { data: stats, isFetching, error, refetch } = useEmployeeStats()
  const departments: any[] = ((useDepartments() as any)?.data as any[]) || []

  const deptName = (id: string | null) => {
    if (!id) return 'No department assigned'
    const d = departments.find((x: any) => x.id === id)
    return d ? (d.name || d.code || id) : id
  }

  const pillDefs = stats ? [
    { icon: <Users size={17} />, label: 'Total employees', value: stats.total, color: '#0ea5e9' },
    { icon: <UserCheck size={17} />, label: 'Active', value: stats.active, color: '#10b981' },
    { icon: <UserX size={17} />, label: 'Inactive', value: stats.inactive, color: '#64748b' },
    { icon: <Clock size={17} />, label: 'Pending onboarding', value: stats.pending_onboarding, color: '#f59e0b' },
    { icon: <FileText size={17} />, label: 'Under review', value: stats.submitted_onboarding, color: '#6366f1' },
    { icon: <BadgeCheck size={17} />, label: 'Approved', value: stats.completed_onboarding, color: '#059669' },
  ] : []

  const nextStepFor = (r: { onboarding_status: string; is_active: boolean }) => {
    if (r.onboarding_status === 'submitted') return { label: 'Review', path: '/dashboard/academic/employees/manage?review=1' }
    if (r.onboarding_status === 'approved') return { label: 'View profile', path: '' }
    if (r.onboarding_status === 'rejected') return { label: 'Onboarding link', path: '' }
    return { label: 'Continue', path: '' }
  }

  return (
    <Box>
      <Reveal>
        <PageHeader
          title="Employees"
          subtitle="From enrollment to an active employee."
          breadcrumb="Academic / Employees"
          actions={
            <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="flex-end" sx={{ rowGap: 1 }}>
              <Button
                variant="outlined"
                onClick={() => void refetch()}
                disabled={isFetching}
                startIcon={
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-flex',
                      ...(isFetching ? { animation: 'ia-spin 1s linear infinite' } : {}),
                      '@keyframes ia-spin': { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } },
                    }}
                  >
                    <RefreshCw size={16} />
                  </Box>
                }
              >
                Refresh
              </Button>
              <Button variant="outlined" startIcon={<Users size={16} />} onClick={() => navigate('/dashboard/academic/employees/manage')}>
                Manage Employee
              </Button>
              <Can permission={Permission.EMPLOYEE_CREATE}>
                <Button variant="contained" startIcon={<FilePlus2 size={16} />} onClick={() => navigate('/dashboard/academic/employees/new')}>
                  Enroll Employee
                </Button>
              </Can>
            </Stack>
          }
        />
      </Reveal>

      {error && (
        <Reveal delay={0.02}>
          <ErrorState message="Failed to load employee summary." onRetry={() => void refetch()} />
        </Reveal>
      )}

      <Reveal delay={0.02}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(6, minmax(0, 1fr))' }, gap: 1.5, mb: 2 }}>
          {stats ? (
            pillDefs.map((p) => (
              <StatPill key={p.label} icon={p.icon} label={p.label} value={p.value} color={p.color} border={pillBorder} headerBg={pillHeaderBg} />
            ))
          ) : (
            ['Total employees', 'Active', 'Inactive', 'Pending onboarding', 'Under review', 'Approved'].map((label) => (
              <StatPill key={label} icon={<Users size={17} />} label={label} value={<Skeleton variant="text" width={34} height={24} />} color="#0ea5e9" border={pillBorder} headerBg={pillHeaderBg} />
            ))
          )}
        </Box>
      </Reveal>

      {stats && (
        <Reveal delay={0.04}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
            <Box sx={{ minWidth: 0 }}>
              <Panel title="Department-wise distribution" subtitle="Employees per department">
                {stats.by_department.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No employees yet.</Typography>
                ) : (
                  <Stack spacing={0}>
                    {stats.by_department.map((row, i) => (
                      <Box key={row.department_id || 'none'}>
                        {i > 0 && <Divider />}
                        <Box sx={{ py: 1.25 }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} sx={{ mb: 0.75 }}>
                            <Typography variant="body2" fontWeight={600} noWrap title={deptName(row.department_id)}>{deptName(row.department_id)}</Typography>
                            <Chip size="small" variant="outlined" label={row.count} sx={{ height: 24, minWidth: 36, fontVariantNumeric: 'tabular-nums', fontWeight: 700 }} />
                          </Stack>
                          <LinearProgress
                            variant="determinate"
                            value={stats.total ? Math.round((row.count / stats.total) * 100) : 0}
                            sx={{
                              height: 6, borderRadius: 3,
                              bgcolor: (t) => (t.palette.mode === 'dark' ? alpha('#fff', 0.06) : alpha('#000', 0.06)),
                              '& .MuiLinearProgress-bar': { borderRadius: 3, bgcolor: 'primary.main' },
                            }}
                          />
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Panel>
            </Box>

            <Box sx={{ minWidth: 0 }}>
              <Card variant="outlined" sx={{ borderRadius: '16px', overflow: 'hidden' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2} flexWrap="wrap" sx={{ px: 2, py: 1.5, rowGap: 1 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle2" fontWeight={700}>Recently enrolled</Typography>
                    <Typography variant="caption" color="text.secondary">Latest employee records — click a row to open the profile</Typography>
                  </Box>
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/academic/employees/manage?inactive=1')}>Inactive</Button>
                    <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/academic/employees/setup')}>Employee setup</Button>
                  </Stack>
                </Stack>
                <Divider />
                {stats.recent.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>No employees enrolled yet. Use “Enroll Employee” to add the first one.</Typography>
                ) : (
                  <TableContainer sx={{ overflowX: 'auto' }}>
                    <Table size="small" sx={{ minWidth: 560, tableLayout: 'fixed' }}>
                      <colgroup>
                        <col style={{ width: '34%' }} />
                        <col style={{ width: '18%' }} />
                        <col style={{ width: '20%' }} />
                        <col style={{ width: '28%' }} />
                      </colgroup>
                      <TableHead sx={{ bgcolor: pillHeaderBg }}>
                        <TableRow>
                          <TableCell sx={HEAD_CELL_SX}>Employee</TableCell>
                          <TableCell sx={HEAD_CELL_SX}>Status</TableCell>
                          <TableCell sx={HEAD_CELL_SX}>Progress</TableCell>
                          <TableCell align="right" sx={HEAD_CELL_SX}>Next step</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {stats.recent.map((r) => {
                          const pct = r.onboarding_progress ?? 0
                          const next = nextStepFor(r)
                          return (
                            <TableRow
                              key={r.id}
                              hover
                              onClick={() => navigate(`/dashboard/academic/employees/${r.id}`)}
                              sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 'none' }, transition: 'background-color 0.15s ease' }}
                            >
                              <TableCell sx={{ py: 1.25, minWidth: 0, overflow: 'hidden' }}>
                                <Stack direction="row" spacing={1.25} alignItems="center">
                                  <Avatar
                                    sx={{
                                      width: 36, height: 36, fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.02em', flexShrink: 0,
                                      bgcolor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.1),
                                      color: theme.palette.primary.main,
                                      border: `1px solid ${alpha(theme.palette.primary.main, 0.25)}`,
                                      boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                    }}
                                  >
                                    {getInitials(r.display_name)}
                                  </Avatar>
                                  <Stack spacing={0} sx={{ minWidth: 0 }}>
                                    <Typography variant="body2" noWrap title={r.display_name} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>{r.display_name}</Typography>
                                    <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.74rem', fontVariantNumeric: 'tabular-nums' }}>{r.employee_code}</Typography>
                                  </Stack>
                                </Stack>
                              </TableCell>
                              <TableCell sx={{ py: 1.25 }}>
                                <Stack spacing={0.5} alignItems="flex-start">
                                  <Chip size="small" variant="outlined" color={r.is_active ? 'success' : 'default'} label={r.is_active ? 'Active' : 'Inactive'} sx={{ height: 22, fontSize: 11 }} />
                                  <EmployeeStateChip status={r.onboarding_status} />
                                </Stack>
                              </TableCell>
                              <TableCell sx={{ py: 1.25 }}>
                                <Stack direction="row" alignItems="center" spacing={1}>
                                  <CircleProgress
                                    value={pct}
                                    maxValue={100}
                                    size={34}
                                    strokeWidth={3.5}
                                    trackColor={isDark ? alpha('#fff', 0.08) : '#e2e8f0'}
                                    useGradient
                                    gradientColors={pct >= 75 ? ['#10b981', '#059669'] : pct >= 50 ? ['#f59e0b', '#d97706'] : ['#ef4444', '#dc2626']}
                                  />
                                  <Box>
                                    <Typography variant="body2" sx={{ fontWeight: 800, color: progressTierColor(pct), fontSize: '0.86rem', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
                                      {pct}%
                                    </Typography>
                                    <Box sx={{ mt: 0.25 }}>
                                      <Chip
                                        label={progressTierLabel(pct)}
                                        size="small"
                                        sx={{ height: 17, fontSize: '0.63rem', fontWeight: 600, px: 0.1, bgcolor: alpha(progressTierColor(pct), 0.1), color: progressTierColor(pct), border: 'none' }}
                                      />
                                    </Box>
                                  </Box>
                                </Stack>
                              </TableCell>
                              <TableCell align="right" sx={{ py: 1.25 }}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color={r.onboarding_status === 'submitted' ? 'success' : 'primary'}
                                  sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', fontWeight: 650 }}
                                  onClick={(e) => { e.stopPropagation(); navigate(next.path || `/dashboard/academic/employees/${r.id}`) }}
                                >
                                  {next.label}
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Card>
            </Box>
          </Box>
        </Reveal>
      )}
    </Box>
  )
}
