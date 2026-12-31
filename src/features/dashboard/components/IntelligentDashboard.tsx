/** Analytics-grade composable dashboard — light-first tokens, dark parity. */
import { useMemo, useState } from 'react'
import { Box, Button, Chip, Skeleton, Stack, Typography } from '@mui/material'
import { AlertCircle, ClipboardCheck, FileText, RefreshCw, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { useMeContext } from '@hooks/useMeContext'
import type { DashboardManifest } from '../registry/types'
import { visibleWidgetIds } from '../registry/widgetRegistry'
import { useAnalyticsTokens, type Timeframe } from './analytics/tokens'
import { SparklineKpiCard } from './analytics/SparklineKpiCard'
import { SegmentedArcBreakdownCard } from './analytics/SegmentedArcBreakdownCard'
import { SmoothAreaTrendCard } from './analytics/SmoothAreaTrendCard'
import { ActivityWorklistCard } from './analytics/ActivityWorklistCard'
import { QuickActionPillBar } from './analytics/QuickActionPillBar'
import { TimeframePills } from './analytics/TimeframePills'

function useManifest(retry = 0) {
  return useQuery<DashboardManifest>({
    queryKey: ['me', 'dashboard', retry],
    queryFn: async () => (await apiClient.get('/api/v1/me/dashboard')).data as DashboardManifest,
    staleTime: 30_000,
  })
}

export default function IntelligentDashboard() {
  const navigate = useNavigate()
  const t = useAnalyticsTokens()
  const { data: me } = useMeContext()
  const [retry, setRetry] = useState(0)
  const { data: manifest, isLoading, isError, refetch } = useManifest(retry)
  const [timeframe, setTimeframe] = useState<Timeframe>('Month')
  const [domain, setDomain] = useState('All')
  const perms = me?.permissions ?? []
  const modules = me?.modules ?? []
  const allowedIds = useMemo(() => visibleWidgetIds(perms, modules), [perms, modules])
  const domains = manifest?.domains ?? []
  const adm = (manifest?.widgets ?? []).find((w) => w.id === 'admissions.summary_kpis' && allowedIds.includes(w.id))
  const data = adm?.status === 'ok' ? (adm.data ?? {}) : {}
  const total = Number(data.total ?? 0)
  const inProgress = Number(data.in_progress ?? 0)
  const enrolled = Number(data.enrolled ?? 0)
  const allotted = Number(data.allotted ?? enrolled)
  const actions = (manifest?.quick_actions ?? []).filter((q) => domain === 'All' || q.id.startsWith(`${domain}.`))
  const routeFor: Record<string, string> = {
    'admissions.new': '/dashboard/academic/admissions/new',
    'admissions.allot': '/dashboard/academic/admissions/section-allotment',
    'fees.collect': '/dashboard/academic/fees/operations',
    'access.manage': '/dashboard/access',
  }
  const arcSegments = [
    { id: 'pending', label: 'In Review / Pending', value: inProgress, color: t.amber },
    { id: 'enrolled', label: 'Enrolled', value: enrolled, color: t.emerald },
    { id: 'allotted', label: 'Section Allotted', value: allotted, color: t.teal },
    { id: 'total', label: 'Total Applications', value: total, color: t.blue },
  ]
  const launchpad = (me?.navigation ?? []).filter((n) => n.route && n.route !== '/dashboard' && n.label)

  if (isLoading) return <Stack spacing={2}><Skeleton variant="rounded" height={140} /><Skeleton variant="rounded" height={240} /></Stack>
  if (isError) return (
    <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${t.border}`, bgcolor: t.surface }}>
      <Stack direction="row" spacing={1} alignItems="center"><AlertCircle size={18} color={t.coral} /><Typography sx={{ fontSize: 13, color: t.text }}>Could not load your workspace.</Typography></Stack>
      <Button size="small" onClick={() => { setRetry((n) => n + 1); void refetch() }} startIcon={<RefreshCw size={14} />}>Retry</Button>
    </Box>
  )

  return (
    <Stack spacing={2.5} sx={{ bgcolor: t.canvas, minHeight: '100%' }}>
      {/* Overview bar */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} flexWrap="wrap" sx={{ gap: 1.5 }}>
        <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.text }}>Overview</Typography>
          {domains.length >= 2 && ['All', ...domains].map((d) => (
            <Chip key={d} label={d} size="small" onClick={() => setDomain(d)}
              sx={{ fontSize: 11.5, height: 26, bgcolor: domain === d ? t.pillActive : 'transparent', color: domain === d ? t.pillActiveText : t.muted, border: `1px solid ${t.border}` }} />
          ))}
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <QuickActionPillBar actions={actions.map((a) => ({ id: a.id, label: a.label }))} onAction={(id) => navigate(routeFor[id] ?? '/dashboard')} />
          <TimeframePills value={timeframe} onChange={setTimeframe} />
        </Stack>
      </Stack>

      {/* Zone 3 — 4-Column Sparkline KPI Row */}
      {(domain === 'All' || domain === 'admissions') && adm && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', xl: 'repeat(4, 1fr)' }, gap: 2 }}>
          <SparklineKpiCard icon={FileText} title="Total Applications" value={total} color={t.blue} loading={adm.status !== 'ok'} />
          <SparklineKpiCard icon={AlertCircle} title="Under Review" value={inProgress} color={t.amber} />
          <SparklineKpiCard icon={Users} title="Enrolled" value={enrolled} color={t.emerald} />
          <SparklineKpiCard icon={ClipboardCheck} title="Section Allotted" value={allotted} color={t.teal} />
        </Box>
      )}

      {/* Zone 4 — 2-Column Analytics Row */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '5fr 7fr' }, gap: 2.5 }}>
        <SegmentedArcBreakdownCard title="Admissions by Stage" segments={arcSegments} />
        <SmoothAreaTrendCard title="Admissions Trend" value={total} timeframe={timeframe} onTimeframeChange={setTimeframe} />
      </Box>

      {/* Zone 5 — Activity Worklist */}
      <ActivityWorklistCard title="Recent Activity & Next Steps" items={[]}
        emptyMessage={launchpad.length ? 'No recent applications yet — use your quick actions to get started.' : 'Nothing needs your attention right now.'}
        emptyCta={actions.some((a) => a.id === 'admissions.new') ? { label: 'New Admission', onClick: () => navigate('/dashboard/academic/admissions/new') } : undefined}
        onViewAll={() => navigate('/dashboard/academic/admissions')} />
    </Stack>
  )
}
