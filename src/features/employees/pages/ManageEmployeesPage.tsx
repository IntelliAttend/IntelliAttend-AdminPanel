/**
 * Manage Employees — directory (separate from Enroll, like Admissions list).
 * UI standard (docs/DASHBOARD_DESIGN_GUIDELINES.md): PageHeader + Reveal +
 * Panel + table + EmptyState/LoadingRows/ErrorState from
 * @features/platform/ui; same vocabulary as every other module.
 * Supports ?inactive=1 for the Inactive Employees view. No hard delete.
 */
import { useEffect, useState, type ReactNode } from 'react'
import {
  Alert,
  alpha,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material'
import { ArrowRight, BadgeCheck, CircleSlash, Clock, Download, FilePlus2, FileText, Link2, MoreHorizontal, RefreshCw, Search, UserCheck, Users, UserX, X } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Permission } from '@shared/lib/rbac'
import { Can } from '@shared/components/Can'
import { useDepartments } from '@hooks/useApi'
import { Reveal } from '@shared/components/Reveal'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { EmptyState, ErrorState, LoadingRows, PageHeader, Panel } from '@features/platform/ui'
import { downloadEmployeesCsv, useApproveEmployeeOnboarding, useAssistedVerifyEmployee, useDeactivateEmployee, useEmployees, useEmployeeStats, useMasterOptions, useReactivateEmployee, useRejectEmployeeOnboarding, type Employee } from '../api'
import { EMPLOYEE_CATEGORIES, EMPLOYMENT_TYPES } from '../constants'
import OnboardingLinkDialog from '../components/OnboardingLinkDialog'
import { ONBOARDING_LINK_STATUSES } from '../constants'
import { CircleProgress } from '@/components/ui/circle-progress'
import { ONBOARDING_TABS, approvalReadiness, enrollmentIncomplete, progressOf, progressTierColor, progressTierLabel } from '../workflow'
import EmployeeStateChip from '../components/EmployeeStateChip'

/** Initials avatar text — same helper style as Admissions rows. */
const getInitials = (name?: string | null): string =>
  (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

/** Table header cell style — same as Admissions directory. */
const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, whiteSpace: 'nowrap',
} as const

/** Stat pill — same design as Admissions' faculty-directory pills. */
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
      <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: alpha(color, 0.12), color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {icon}
      </Box>
      <Box>
        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', color, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>
          {value}
        </Typography>
      </Box>
    </Card>
  )
}

export default function ManageEmployeesPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inactiveOnly = searchParams.get('inactive') === '1'
  const reviewOnly = searchParams.get('review') === '1'
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q.trim()), 300)
    return () => window.clearTimeout(t)
  }, [q])
  const { data: stats } = useEmployeeStats()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const pillBorder = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const pillHeaderBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const [approving, setApproving] = useState<Employee | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [deactivating, setDeactivating] = useState<Employee | null>(null)
  const [rejecting, setRejecting] = useState<Employee | null>(null)
  const [assisting, setAssisting] = useState<Employee | null>(null)
  const [linkTarget, setLinkTarget] = useState<Employee | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [menuEmp, setMenuEmp] = useState<Employee | null>(null)
  const closeMenu = () => { setMenuAnchor(null); setMenuEmp(null) }
  const [reason, setReason] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({ department_id: '', branch: '', designation: '', employee_category: '', employment_type: '', onboarding_status: '', joined_from: '', joined_to: '' })
  const departments: any[] = ((useDepartments() as any)?.data as any[]) || []
  const { data: categoryMasters = [] } = useMasterOptions('category')
  const { data: typeMasters = [] } = useMasterOptions('employment_type')
  const categoryValues = categoryMasters.length > 0
    ? categoryMasters.map((o) => ({ value: o.value, label: o.value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
    : EMPLOYEE_CATEGORIES.map((c) => ({ value: c.toLowerCase().replace(/ /g, '_'), label: c }))
  const typeValues = typeMasters.length > 0
    ? typeMasters.map((o) => ({ value: o.value, label: o.value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
    : EMPLOYMENT_TYPES.map((t) => ({ value: t.toLowerCase(), label: t }))

  const params: Record<string, any> = { q: debouncedQ || undefined, page, page_size: 50 }
  for (const [k, v] of Object.entries(filters)) if (v) params[k] = v
  if (inactiveOnly) params.active = false
  if (reviewOnly) params.onboarding_status = 'submitted'

  const { data, isLoading, isFetching, error, refetch } = useEmployees(params)
  const deactivate = useDeactivateEmployee()
  const reactivate = useReactivateEmployee()
  const approve = useApproveEmployeeOnboarding()
  const reject = useRejectEmployeeOnboarding()
  const assistedVerify = useAssistedVerifyEmployee()
  const items = data?.items || []
  const total = data?.total || 0
  const hasFilters = Boolean(q || Object.values(filters).some(Boolean))
  const totalPages = Math.max(1, Math.ceil(total / 50))
  const clearFilters = () => {
    setFilters({ department_id: '', branch: '', designation: '', employee_category: '', employment_type: '', onboarding_status: '', joined_from: '', joined_to: '' })
    setQ('')
  }
  const menuShowLink = Boolean(menuEmp?.is_active && ONBOARDING_LINK_STATUSES.includes(menuEmp.onboarding_status))
  const menuPrimaryAssisted = Boolean(menuEmp && menuEmp.onboarding_status !== 'submitted' && menuEmp.is_active && !menuShowLink && !menuEmp.mobile_verified_at)
  const menuHasItems = Boolean(menuEmp && ((!menuEmp.mobile_verified_at && !menuPrimaryAssisted) || menuEmp.is_active))
  const viewButtonSx = (selected: boolean) => ({
    size: 'small' as const,
    variant: 'text' as const,
    sx: {
      textTransform: 'none', fontWeight: selected ? 700 : 600, borderRadius: 1.5, px: 1.5, py: 0.45,
      color: selected ? 'text.primary' : 'text.secondary',
      bgcolor: selected ? 'background.paper' : 'transparent',
      boxShadow: selected ? '0 1px 3px rgba(15,23,42,0.10)' : 'none',
      '&:hover': { bgcolor: selected ? 'background.paper' : alpha(theme.palette.primary.main, 0.08), color: 'text.primary' },
    },
  })

  // Changing a filter intentionally resets pagination to the first page.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPage(1) }, [q, inactiveOnly, reviewOnly, filters])

  /** True when this browser holds the in-progress enroll draft for this employee. */
  const draftMatchesEmployee = (id: string): boolean => {
    try {
      const parsed = JSON.parse(localStorage.getItem('employees:wizard:draft:new') || 'null')
      return parsed?.employeeId === id
    } catch {
      return false
    }
  }

  /**
   * Logical click flow: an employee whose enrollment was started but not
   * finished resumes the enroll wizard at the exact step left (draft is on
   * this device); everyone else opens their profile.
   */
  const openEmployee = (emp: Employee) => {
    if (enrollmentIncomplete(emp) && draftMatchesEmployee(emp.id)) {
      navigate('/dashboard/academic/employees/new')
    } else {
      navigate(`/dashboard/academic/employees/${emp.id}`)
    }
  }

  const run = async (fn: () => Promise<any>, ok: string) => {
    try {
      const r = await fn()
      setMsg(r?.message || ok)
    } catch (e: any) {
      setMsg(apiErrorDetail(e, 'Action failed'))
    }
  }

  const confirmReject = async () => {
    if (!rejecting) return
    const target = rejecting
    setRejecting(null)
    await run(async () => await reject.mutateAsync({ id: target.id, reason: reason.trim() || undefined }), 'Onboarding rejected')
    setReason('')
  }

  const confirmDeactivate = async () => {
    if (!deactivating) return
    const target = deactivating
    setDeactivating(null)
    await run(async () => await deactivate.mutateAsync({ id: target.id, reason: reason.trim() || 'Deactivated by admin' }), 'Employee deactivated')
    setReason('')
  }

  return (
    <Box>
      <Reveal>
        <PageHeader
          title={inactiveOnly ? 'Inactive Employees' : reviewOnly ? 'Pending Onboarding Review' : 'Manage Employees'}
          subtitle="Employee directory — no hard delete."
          breadcrumb={inactiveOnly ? 'Academic / Employees / Inactive' : reviewOnly ? 'Academic / Employees / Pending review' : 'Academic / Employees / Manage'}
          actions={
            <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
              <Button
                size="small"
                variant="outlined"
                sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                disabled={isFetching}
                onClick={() => void refetch()}
                startIcon={
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-flex',
                      ...(isFetching ? { animation: 'ia-spin 1s linear infinite' } : {}),
                      '@keyframes ia-spin': { from: { transform: 'rotate(0deg)' }, to: { transform: 'rotate(360deg)' } },
                    }}
                  >
                    <RefreshCw size={15} />
                  </Box>
                }
              >
                Refresh
              </Button>
              <Can permission={Permission.EMPLOYEE_REPORT_EXPORT}>
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                  startIcon={<Download size={15} />}
                  onClick={() => void run(async () => { await downloadEmployeesCsv({ ...params, page: undefined, page_size: undefined }) }, 'Employee CSV downloaded (current filters applied).')}
                >
                  Export CSV
                </Button>
              </Can>
              <Can permission={Permission.EMPLOYEE_CREATE}>
                <Button size="small" variant="contained" sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 650 }} startIcon={<FilePlus2 size={15} />} onClick={() => navigate('/dashboard/academic/employees/new')}>Enroll Employee</Button>
              </Can>
            </Stack>
          }
        />
      </Reveal>

      <Reveal delay={0.02}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' }, gap: 1.5, mb: 2 }}>
          {stats ? (
            <>
              <StatPill icon={<Users size={17} />} label="Total employees" value={stats.total} color="#0ea5e9" border={pillBorder} headerBg={pillHeaderBg} />
              <StatPill icon={<UserCheck size={17} />} label="Active" value={stats.active} color="#10b981" border={pillBorder} headerBg={pillHeaderBg} />
              <StatPill icon={<Clock size={17} />} label="Pending onboarding" value={stats.pending_onboarding} color="#f59e0b" border={pillBorder} headerBg={pillHeaderBg} />
              <StatPill icon={<FileText size={17} />} label="Under review" value={stats.submitted_onboarding} color="#6366f1" border={pillBorder} headerBg={pillHeaderBg} />
              <StatPill icon={<BadgeCheck size={17} />} label="Approved" value={stats.completed_onboarding} color="#059669" border={pillBorder} headerBg={pillHeaderBg} />
            </>
          ) : (
            <>
              {['Total employees', 'Active', 'Pending onboarding', 'Under review', 'Approved'].map((label) => (
                <StatPill key={label} icon={<Users size={17} />} label={label} value={<Skeleton variant="text" width={34} height={24} />} color="#0ea5e9" border={pillBorder} headerBg={pillHeaderBg} />
              ))}
            </>
          )}
        </Box>
      </Reveal>

      {msg && (
        <Reveal delay={0.01}>
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              <IconButton size="small" onClick={() => setMsg(null)} aria-label="Dismiss">
                <X size={16} />
              </IconButton>
            }
          >
            {msg}
          </Alert>
        </Reveal>
      )}

      <Reveal delay={0.04}>
        <Card sx={{ p: { xs: 1.5, md: 2 }, borderRadius: '16px', boxShadow: 'none', border: '1px solid', borderColor: pillBorder, bgcolor: 'background.paper', mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, alignItems: 'center', justifyContent: 'space-between', mb: 1.75 }}>
            <Box sx={{ display: 'inline-flex', flexWrap: 'wrap', gap: 0.5, p: 0.5, borderRadius: 2, border: '1px solid', borderColor: pillBorder, bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9' }} role="group" aria-label="Employee view">
              <Button {...viewButtonSx(!inactiveOnly && !reviewOnly)} onClick={() => navigate('/dashboard/academic/employees/manage')}>All employees</Button>
              <Button {...viewButtonSx(reviewOnly)} startIcon={<Clock size={14} />} onClick={() => navigate('/dashboard/academic/employees/manage?review=1')}>Pending review</Button>
              <Button {...viewButtonSx(inactiveOnly)} startIcon={<UserX size={14} />} onClick={() => navigate('/dashboard/academic/employees/manage?inactive=1')}>Inactive</Button>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {hasFilters && debouncedQ ? <>Results for “{debouncedQ}” · </> : null}
              {total} employee{total === 1 ? '' : 's'}
            </Typography>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(6, minmax(0, 1fr))' }, gap: 1.25, alignItems: 'start' }}>
            <TextField
              size="small"
              placeholder="Search name, code, email or mobile"
              aria-label="Search employees"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              fullWidth
              sx={{ gridColumn: { xs: 'span 1', sm: 'span 2', md: 'span 3', lg: 'span 2' }, '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={16} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  endAdornment: q ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setQ('')} aria-label="Clear search" sx={{ p: 0.5, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}>
                        <X size={14} />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
            <TextField select size="small" label="Department" value={filters.department_id} onChange={(e) => setFilters((f) => ({ ...f, department_id: e.target.value }))} fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}>
              <MenuItem value="">All departments</MenuItem>
              {departments.map((d: any) => <MenuItem key={d.id} value={d.id}>{d.name || d.code}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Category" value={filters.employee_category} onChange={(e) => setFilters((f) => ({ ...f, employee_category: e.target.value }))} fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}>
              <MenuItem value="">All categories</MenuItem>
              {categoryValues.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Employment type" value={filters.employment_type} onChange={(e) => setFilters((f) => ({ ...f, employment_type: e.target.value }))} fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}>
              <MenuItem value="">All types</MenuItem>
              {typeValues.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Onboarding" value={filters.onboarding_status} onChange={(e) => setFilters((f) => ({ ...f, onboarding_status: e.target.value }))} fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}>
              <MenuItem value="">All onboarding</MenuItem>
              {['not_invited', 'invited', 'otp_verified', 'submitted', 'approved', 'rejected'].map((s) => <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Designation" value={filters.designation} onChange={(e) => setFilters((f) => ({ ...f, designation: e.target.value }))} fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}>
              <MenuItem value="">All designations</MenuItem>
              {Array.from(new Set(items.map((e) => e.designation).filter(Boolean))).map((d) => <MenuItem key={String(d)} value={String(d)}>{String(d)}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Branch" value={filters.branch} onChange={(e) => setFilters((f) => ({ ...f, branch: e.target.value }))} fullWidth sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }}>
              <MenuItem value="">All branches</MenuItem>
              {Array.from(new Set(items.map((e) => e.branch).filter(Boolean))).map((b) => <MenuItem key={String(b)} value={String(b)}>{String(b)}</MenuItem>)}
            </TextField>
            <TextField label="Joined from" type="date" size="small" fullWidth InputLabelProps={{ shrink: true }} value={filters.joined_from} onChange={(e) => setFilters((f) => ({ ...f, joined_from: e.target.value }))} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }} />
            <TextField label="Joined to" type="date" size="small" fullWidth InputLabelProps={{ shrink: true }} value={filters.joined_to} onChange={(e) => setFilters((f) => ({ ...f, joined_to: e.target.value }))} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2, fontSize: '0.85rem' } }} />
            {hasFilters && (
              <Button variant="text" size="small" startIcon={<X size={14} />} onClick={clearFilters} sx={{ alignSelf: 'center', justifySelf: { lg: 'end' }, textTransform: 'none', fontWeight: 600, whiteSpace: 'nowrap', gridColumn: { lg: 'span 2' } }}>
                Clear filters
              </Button>
            )}
          </Box>
        </Card>
      </Reveal>

      <Reveal delay={0.04}>
        <Panel dense title={inactiveOnly ? 'Inactive employees' : reviewOnly ? 'Pending onboarding review' : 'Employees'} subtitle={`${total} employee${total === 1 ? '' : 's'}`}>
          {isLoading ? (
            <LoadingRows rows={5} columns={4} />
          ) : error ? (
            <ErrorState message="Failed to load employees." onRetry={() => void refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              title={inactiveOnly ? 'No inactive employees' : 'No employees found'}
              message={hasFilters ? 'No employees match your search or filters.' : inactiveOnly ? 'Deactivated employees will appear here with their history preserved.' : 'Enroll the first employee to get started.'}
              action={hasFilters ? (
                <Button size="small" variant="outlined" sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }} onClick={clearFilters}>Clear filters</Button>
              ) : !inactiveOnly ? (
                <Can permission={Permission.EMPLOYEE_CREATE}><Button variant="contained" sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 650 }} startIcon={<FilePlus2 size={16} />} onClick={() => navigate('/dashboard/academic/employees/new')}>
                  Enroll Employee
                </Button></Can>
              ) : undefined}
            />
          ) : (
            <TableContainer sx={{ overflowX: 'auto', mx: -0.5, px: 0.5 }}>
              <Table size="small" sx={{ minWidth: 885, tableLayout: 'fixed' }}>
                <colgroup>
                  <col style={{ width: 165 }} />
                  <col style={{ width: 90 }} />
                  <col style={{ width: 78 }} />
                  <col style={{ width: 110 }} />
                  <col style={{ width: 137 }} />
                  <col style={{ width: 110 }} />
                  <col style={{ width: 195 }} />
                </colgroup>
                <TableHead sx={{ bgcolor: pillHeaderBg, '& .MuiTableCell-root': { borderBottom: '1px solid', borderColor: pillBorder } }}>
                  <TableRow>
                    <TableCell sx={HEAD_CELL_SX}>Employee</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Code</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Mobile</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Role / Type</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Status</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Progress</TableCell>
                    <TableCell align="right" sx={HEAD_CELL_SX}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((emp) => { const prog = progressOf(emp); const incomplete = enrollmentIncomplete(emp); const showLink = emp.is_active && ONBOARDING_LINK_STATUSES.includes(emp.onboarding_status); const primaryKind = emp.onboarding_status === 'submitted' ? 'approve' : !emp.is_active ? 'reactivate' : incomplete ? 'continue' : showLink ? 'link' : !emp.mobile_verified_at ? 'assisted' : null; return (
                    <TableRow key={emp.id} hover onClick={() => openEmployee(emp)} sx={{ cursor: 'pointer', '&:last-child td': { borderBottom: 'none' }, transition: 'background-color 0.15s ease' }}>
                      <TableCell sx={{ py: 1.25, minWidth: 0, overflow: 'hidden' }}>
                        <Stack direction="row" spacing={1.25} alignItems="center">
                          <Avatar sx={{ width: 36, height: 36, fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.02em', bgcolor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.1), color: theme.palette.primary.main, border: `1px solid ${alpha(theme.palette.primary.main, 0.25)}`, boxShadow: '0 1px 2px rgba(0,0,0,0.05)', flexShrink: 0 }}>
                            {getInitials(emp.display_name)}
                          </Avatar>
                          <Stack spacing={0} sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap title={emp.display_name} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>{emp.display_name}</Typography>
                            <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.74rem' }}>{emp.official_email || '—'}</Typography>
                          </Stack>
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ py: 1.25 }}>
                        {emp.employee_code ? (
                          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', fontFamily: 'monospace', fontWeight: 600, fontSize: '0.78rem', color: 'text.primary', bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9', px: 1.1, py: 0.45, borderRadius: 1.5, border: '1px solid', borderColor: pillBorder, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                            {emp.employee_code}
                          </Box>
                        ) : (
                          <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', py: 1.25 }}>{emp.mobile_masked || '—'}</TableCell>
                      <TableCell sx={{ py: 1.25 }}>
                        <Typography variant="body2" noWrap title={emp.system_role || undefined} sx={{ fontWeight: 600, fontSize: '0.84rem', color: 'text.primary' }}>{emp.system_role || '—'}</Typography>
                        <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: '0.74rem', display: 'block' }}>{emp.employee_category || '—'}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 1.25 }}>
                        <Stack spacing={0.5} alignItems="flex-start">
                          <Chip size="small" variant="outlined" color={incomplete ? 'warning' : emp.is_active ? 'success' : 'default'} label={incomplete ? 'Enrollment pending' : emp.is_active ? 'Active' : 'Inactive'} sx={{ height: 22, fontSize: 11 }} />
                          <EmployeeStateChip status={emp.onboarding_status} />
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ py: 1.5 }}>
                        <Box
                          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                          title={ONBOARDING_TABS.map((t) => `${prog.tabs[t.key] ? '✓' : '○'} ${t.label}`).join(' · ')}
                        >
                          <CircleProgress
                            value={prog.pct}
                            maxValue={100}
                            size={34}
                            strokeWidth={3.5}
                            trackColor="#e2e8f0"
                            useGradient
                            gradientColors={prog.pct >= 80 ? ['#10b981', '#059669'] : prog.pct >= 65 ? ['#f59e0b', '#d97706'] : ['#ef4444', '#dc2626']}
                          />
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 800, color: progressTierColor(prog.pct), fontSize: '0.86rem', lineHeight: 1.1 }}>
                              {prog.pct}%
                            </Typography>
                            <Box sx={{ mt: 0.25 }}>
                              <Chip
                                label={incomplete ? 'In enrollment' : progressTierLabel(prog.pct)}
                                size="small"
                                sx={{ height: 17, fontSize: '0.63rem', fontWeight: 600, px: 0.1, bgcolor: alpha(progressTierColor(prog.pct), 0.1), color: progressTierColor(prog.pct), border: 'none' }}
                              />
                            </Box>
                          </Box>
                        </Box>
                      </TableCell>
                      <TableCell align="right" sx={{ py: 1.25 }}>
                        <Stack direction="row" spacing={0.75} justifyContent="flex-end" alignItems="center" onClick={(e) => e.stopPropagation()}>
                          {primaryKind === 'approve' && (
                            <>
                              <Can permission={Permission.EMPLOYEE_ONBOARDING_APPROVE}><Button size="small" variant="outlined" color="primary" sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', fontWeight: 650 }} startIcon={<UserCheck size={14} />} disabled={approve.isPending} onClick={() => setApproving(emp)}>
                                Approve
                              </Button></Can>
                              <Can permission={Permission.EMPLOYEE_ONBOARDING_REVIEW}>
                                <Tooltip title="Reject onboarding">
                                  <IconButton size="small" color="error" aria-label={`Reject onboarding for ${emp.display_name}`} onClick={() => { setRejecting(emp); setReason('') }}>
                                    <CircleSlash size={16} />
                                  </IconButton>
                                </Tooltip>
                              </Can>
                            </>
                          )}
                          {primaryKind === 'continue' && (
                            <Can permission={Permission.EMPLOYEE_CREATE}>
                              <Button size="small" variant="contained" color="primary" sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', fontWeight: 650 }} endIcon={<ArrowRight size={14} />} onClick={() => openEmployee(emp)}>
                                Continue enrollment
                              </Button>
                            </Can>
                          )}
                          {primaryKind === 'link' && (
                            <Can permission={Permission.EMPLOYEE_ONBOARDING_INVITE}>
                              <Button size="small" variant="outlined" color="primary" sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', fontWeight: 650 }} startIcon={<Link2 size={14} />} onClick={() => setLinkTarget(emp)}>
                                Onboarding link
                              </Button>
                            </Can>
                          )}
                          {primaryKind === 'reactivate' && (
                            <Can permission={Permission.EMPLOYEE_REACTIVATE}><Button size="small" variant="outlined" color="success" sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', fontWeight: 650 }} startIcon={<UserCheck size={14} />} onClick={() => void run(async () => await reactivate.mutateAsync(emp.id), 'Employee reactivated')}>
                              Reactivate
                            </Button></Can>
                          )}
                          {primaryKind === 'assisted' && (
                            <Can permission={Permission.EMPLOYEE_ONBOARDING_APPROVE}><Button size="small" variant="text" sx={{ whiteSpace: 'nowrap', textTransform: 'none', fontWeight: 650 }} startIcon={<BadgeCheck size={14} />} title="For employees without WhatsApp: HR attests identity in person and unlocks onboarding" onClick={() => { setAssisting(emp); setReason('') }}>
                              Assisted verify
                            </Button></Can>
                          )}
                          <Tooltip title="More actions">
                            <IconButton size="small" aria-label={`More actions for ${emp.display_name}`} onClick={(e) => { setMenuAnchor(e.currentTarget); setMenuEmp(emp) }}>
                              <MoreHorizontal size={17} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ) })}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          <Stack direction="row" spacing={2} flexWrap="wrap" alignItems="center" justifyContent="space-between" sx={{ mt: 1.75, rowGap: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {total === 0 ? 'No employees' : <>Showing {(page - 1) * 50 + 1}–{(page - 1) * 50 + items.length} of {total} employees</>}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Button size="small" variant="outlined" sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Typography variant="body2" sx={{ minWidth: 92, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>Page {page} of {totalPages}</Typography>
              <Button size="small" variant="outlined" sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }} disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </Stack>
          </Stack>
        </Panel>
      </Reveal>

      <OnboardingLinkDialog employee={linkTarget} onClose={() => setLinkTarget(null)} />

      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor && menuEmp)} onClose={closeMenu} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        {menuEmp && (
          <>
            {!menuEmp.mobile_verified_at && !menuPrimaryAssisted && (
              <Can permission={Permission.EMPLOYEE_ONBOARDING_APPROVE}>
                <MenuItem onClick={() => { const t = menuEmp; closeMenu(); setAssisting(t); setReason('') }}>
                  <BadgeCheck size={15} style={{ marginRight: 8 }} /> Assisted verify
                </MenuItem>
              </Can>
            )}
            {menuEmp.is_active && (
              <Can permission={Permission.EMPLOYEE_DEACTIVATE}>
                <MenuItem onClick={() => { const t = menuEmp; closeMenu(); setDeactivating(t); setReason('') }} sx={{ color: 'warning.main' }}>
                  <UserX size={15} style={{ marginRight: 8 }} /> Deactivate
                </MenuItem>
              </Can>
            )}
            {!menuHasItems && <MenuItem disabled>No other actions</MenuItem>}
          </>
        )}
      </Menu>

      <Dialog open={Boolean(approving)} onClose={() => setApproving(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Approve onboarding — {approving?.display_name}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            Approve {approving?.display_name} ({approving?.employee_code})? The employee becomes active with this onboarding recorded in History.
          </Typography>
          {approving && (
            <Stack spacing={1}>
              <Typography variant="body2">Onboarding progress: <b>{progressOf(approving).pct}%</b> · Mobile verified: <b>{approving.mobile_verified_at ? 'Yes' : 'No'}</b></Typography>
              {approvalReadiness(approving).blocking.length > 0 && (
                <Alert severity="warning">Still pending: {approvalReadiness(approving).blocking.join(', ')} — you can still approve if you are satisfied.</Alert>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApproving(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="success"
            disabled={approve.isPending}
            onClick={async () => {
              if (!approving) return
              const target = approving
              setApproving(null)
              await run(async () => await approve.mutateAsync(target.id), 'Onboarding approved')
            }}
          >
            {approve.isPending ? 'Approving…' : 'Approve'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(assisting)} onClose={() => setAssisting(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Assisted verification</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            For employees without WhatsApp/smartphone (e.g. drivers, support staff): confirm you have verified {assisting?.display_name}'s identity <b>in person</b> (ID checked). This unlocks onboarding on the office computer — complete it together with the employee (Enroll flow) or from their link if one was already sent. Your verification is recorded with your name and timestamp.
          </Typography>
          <TextField label="Attestation note (optional)" fullWidth multiline minRows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. ID verified at HR desk, employee present" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssisting(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={assistedVerify.isPending}
            onClick={async () => {
              if (!assisting) return
              const target = assisting
              setAssisting(null)
              await run(async () => await assistedVerify.mutateAsync({ id: target.id, reason: reason.trim() || undefined }), 'Assisted verification recorded — onboarding unlocked')
              setReason('')
            }}
          >
            {assistedVerify.isPending ? 'Recording…' : 'Confirm in-person verification'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(rejecting)} onClose={() => setRejecting(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Reject onboarding submission</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {rejecting?.display_name} ({rejecting?.employee_code}) onboarding will be marked rejected. The record and submitted details are preserved.
          </Typography>
          <TextField label="Reason (optional)" fullWidth multiline minRows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejecting(null)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={reject.isPending} onClick={confirmReject}>
            {reject.isPending ? 'Rejecting…' : 'Reject onboarding'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(deactivating)} onClose={() => setDeactivating(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Deactivate employee</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {deactivating?.display_name} ({deactivating?.employee_code}) will be deactivated. Their record and history are preserved — there is no hard delete. You can reactivate later.
          </Typography>
          <TextField label="Reason for deactivation" fullWidth multiline minRows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeactivating(null)}>Cancel</Button>
          <Button variant="contained" color="warning" disabled={deactivate.isPending} onClick={confirmDeactivate}>
            {deactivate.isPending ? 'Deactivating…' : 'Deactivate'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
