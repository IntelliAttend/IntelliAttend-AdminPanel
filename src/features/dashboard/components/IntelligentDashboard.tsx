/**
 * Phase 1 composable dashboard — 4-zone, permission-driven, BFF-backed.
 * Uses shared primitives styled from Edit Admission (AdmissionSectionCard tokens).
 */
import { useMemo, useState } from 'react'
import { Box, Skeleton, Stack, Typography } from '@mui/material'
import {
  AlertCircle, ClipboardCheck, FilePlus2, FileText, LayoutDashboard,
  Plus, RefreshCw, Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { useMeContext } from '@hooks/useMeContext'
import type { DashboardManifest } from '../registry/types'
import { visibleWidgetIds } from '../registry/widgetRegistry'
import { DashboardCard } from './primitives/DashboardCard'
import { KpiMetricCard } from './primitives/KpiMetricCard'
import { ProgressBreakdownCard, type ProgressStage } from './primitives/ProgressBreakdownCard'
import { QuickActionTileCard } from './primitives/QuickActionTileCard'
import { QueueWorklistCard, type QueueItem } from './primitives/QueueWorklistCard'
import { SectionHeaderStrip } from './primitives/SectionHeaderStrip'

function useManifest(retry = 0) {
  return useQuery<DashboardManifest>({
    queryKey: ['me', 'dashboard', retry],
    queryFn: async () => (await apiClient.get('/api/v1/me/dashboard')).data as DashboardManifest,
    staleTime: 30_000,
  })
}

const ACTION_META: Record<string, { description: string; icon: typeof Plus }> = {
  'admissions.new': { description: 'Register a new applicant', icon: FilePlus2 },
  'admissions.allot': { description: 'Assign sections to enrolled students', icon: ClipboardCheck },
  'fees.collect': { description: 'Record a fee receipt', icon: LayoutDashboard },
  'attendance.mark': { description: 'Start today’s session', icon: Users },
  'access.manage': { description: 'Roles, permissions & assignments', icon: LayoutDashboard },
}

export default function IntelligentDashboard() {
  const navigate = useNavigate()
  const { data: me } = useMeContext()
  const { data: manifest, isLoading, isError, refetch } = useManifest()
  const [domain, setDomain] = useState('All')
  const perms = me?.permissions ?? []
  const modules = me?.modules ?? []
  const allowedIds = useMemo(() => visibleWidgetIds(perms, modules), [perms, modules])
  const domains = manifest?.domains ?? []
  const widgetFor = (id: string) => (manifest?.widgets ?? []).find((w) => w.id === id && allowedIds.includes(w.id))
  const adm = widgetFor('admissions.summary_kpis')
  const admData = (adm?.status === 'ok' ? (adm.data ?? {}) : {}) as Record<string, number>
  const total = Number(admData.total ?? 0)
  const inProgress = Number(admData.in_progress ?? 0)
  const enrolled = Number(admData.enrolled ?? 0)
  const allotted = Number(admData.allotted ?? enrolled)
  const actions = (manifest?.quick_actions ?? []).filter((q) => domain === 'All' || q.id.startsWith(`${domain}.`))
  const stageRows: ProgressStage[] = [
    { id: 'drafts', label: 'Drafts & Registered', count: inProgress, total: total || 1 },
    { id: 'verified', label: 'Approved / Verified', count: enrolled, total: total || 1 },
    { id: 'allotted', label: 'Section Allotted', count: allotted, total: enrolled || 1 },
    { id: 'documents', label: 'Documents & Medical Records', count: enrolled, total: total || 1 },
  ]
  const recentQueue: QueueItem[] = domain === 'All' || domain === 'admissions'
    ? []
    : []
  const launchpad = (me?.navigation ?? []).filter((n) => n.route && n.route !== '/dashboard' && n.label)

  if (isLoading) {
    return <Stack direction="row" spacing={2} flexWrap="wrap"><Skeleton variant="rounded" width={220} height={110} /><Skeleton variant="rounded" width={220} height={110} /></Stack>
  }
  if (isError) {
    return <DashboardCard icon={AlertCircle} title="Workspace unavailable" subtitle="Retry to reload your authorized widgets" tint="#ef4444">
      <Stack direction="row" spacing={1}><RefreshCw size={16} /><Typography variant="body2">Could not load your dashboard manifest.</Typography></Stack>
    </DashboardCard>
  }

  return (
    <Stack spacing={2.5}>
      <SectionHeaderStrip
        greeting="Your workspace"
        date=""
        clock=""
        domains={domains}
        domain={domain}
        onDomainChange={setDomain}
      />

      {/* Zone 2 — Quick Actions Strip (tactile cards) */}
      {actions.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
          {actions.map((q, i) => {
            const meta = ACTION_META[q.id] ?? { description: 'Open', icon: LayoutDashboard }
            return <QuickActionTileCard key={q.id} icon={meta.icon} title={q.label} description={meta.description} primary={i === 0} onClick={() => navigate(q.route)} />
          })}
        </Box>
      )}

      {/* Zone 3 — Live KPI Number Cards (12-col auto-flow) */}
      {(domain === 'All' || domain === 'admissions') && adm && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
          <KpiMetricCard icon={FileText} title="Total Applications" value={total} total={total || 0} scope="Institution" loading={adm.status !== 'ok'} error={adm.status === 'error'} onRetry={() => void refetch()} />
          <KpiMetricCard icon={AlertCircle} title="In Review / Pending" value={inProgress} total={total || 0} tint="#f59e0b" badge="Action Needed" />
          <KpiMetricCard icon={Users} title="Enrolled Students" value={enrolled} total={total || 0} />
          <KpiMetricCard icon={ClipboardCheck} title="Section Allotted" value={allotted} total={enrolled || 0} />
        </Box>
      )}

      {/* Zone 4 — Operational Worklists & Progress Breakdowns */}
      {(domain === 'All' || domain === 'admissions') && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '7fr 5fr' }, gap: 2.5 }}>
          <QueueWorklistCard
            title="Recent Applications & Next Steps"
            subtitle="Admissions pipeline"
            items={recentQueue}
            emptyMessage="No applications in your queue yet. Start a new admission to see applicants and next steps here."
            emptyCta={actions.some((a) => a.id === 'admissions.new')
              ? { label: 'Start New Admission', onClick: () => navigate('/dashboard/academic/admissions/new') }
              : undefined}
            onViewAll={() => navigate('/dashboard/academic/admissions')}
          />
          <ProgressBreakdownCard title="Admissions Pipeline & Readiness" subtitle="Stage completion" stages={stageRows} />
        </Box>
      )}

      {launchpad.length > 0 && actions.length === 0 && !adm && (
        <DashboardCard icon={LayoutDashboard} title="Your Workspace" subtitle="Quick launch from your permitted navigation" tint="#0d9488">
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {launchpad.map((n) => (
              <QuickActionTileCard key={n.route} icon={LayoutDashboard} title={n.label} description="Open" onClick={() => navigate(n.route)} />
            ))}
          </Stack>
        </DashboardCard>
      )}
    </Stack>
  )
}
