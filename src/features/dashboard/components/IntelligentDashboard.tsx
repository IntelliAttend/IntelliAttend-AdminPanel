/**
 * Phase 1 composable dashboard — 4-zone, permission-driven, BFF-backed.
 * Visual language mirrors AdmissionSectionCard (AdmissionEditor): borderRadius 3,
 * divider borders, 34x34 tinted lucide icon tile, subtitle1/caption hierarchy.
 */
import { useMemo, useState } from 'react'
import { alpha, Box, Button, Chip, Skeleton, Stack, Typography, useTheme } from '@mui/material'
import type { LucideIcon } from 'lucide-react'
import {
  AlertCircle, ArrowRight, LayoutDashboard, Plus, RefreshCw, Sparkles,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { useMeContext } from '@hooks/useMeContext'
import type { DashboardManifest, DashboardWidget } from '../registry/types'
import { WIDGET_REGISTRY, visibleWidgetIds } from '../registry/widgetRegistry'

function DashboardSectionCard({ icon: Icon, title, subtitle, tint, action, children }: {
  icon: LucideIcon; title: string; subtitle?: string; tint: string; action?: React.ReactNode; children: React.ReactNode
}) {
  const { palette } = useTheme()
  const isDark = palette.mode === 'dark'
  return (
    <Box sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{
        px: { xs: 2, md: 2.5 }, py: 1.5, borderBottom: '1px solid', borderColor: 'divider',
        bgcolor: isDark ? alpha('#fff', 0.02) : '#fafbfc', flexWrap: 'wrap', rowGap: 1,
      }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 1.75, flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: alpha(tint, isDark ? 0.2 : 0.1), color: tint }}>
          <Icon size={17} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25 }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{subtitle}</Typography>}
        </Box>
        {action}
      </Stack>
      <Box sx={{ p: { xs: 2, md: 2.5 } }}>{children}</Box>
    </Box>
  )
}

function WidgetTile({ widget }: { widget: DashboardWidget }) {
  const def = WIDGET_REGISTRY.find((w) => w.id === widget.id)
  const [retry, setRetry] = useState(0)
  const { data: manifest, refetch } = useManifest(retry)
  const current = manifest?.widgets.find((w) => w.id === widget.id) ?? widget
  if (!def) return null

  return (
    <DashboardSectionCard key={retry} icon={LayoutDashboard} title={def.label} subtitle={current.scope} tint="#0d9488"
      action={current.status === 'error' ? (
        <Button size="small" variant="outlined" startIcon={<RefreshCw size={14} />} onClick={() => { setRetry((n) => n + 1); void refetch() }}>Retry</Button>
      ) : undefined}>
      {current.status === 'error' ? (
        <Stack direction="row" spacing={1} alignItems="center"><AlertCircle size={16} color="#ef4444" /><Typography variant="body2" color="text.secondary">Could not load this card. Other cards are unaffected.</Typography></Stack>
      ) : (
        <Stack spacing={0.5}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>{String(Object.values(current.data)[0] ?? '—')}</Typography>
          <Typography variant="caption" color="text.secondary">{def.label} · live</Typography>
        </Stack>
      )}
    </DashboardSectionCard>
  )
}

function useManifest(retry = 0) {
  return useQuery<DashboardManifest>({
    queryKey: ['me', 'dashboard', retry],
    queryFn: async () => (await apiClient.get('/api/v1/me/dashboard')).data as DashboardManifest,
    staleTime: 30_000,
  })
}

export default function IntelligentDashboard() {
  const navigate = useNavigate()
  const { data: me } = useMeContext()
  const { data: manifest, isLoading, isError, refetch } = useManifest()
  const [domain, setDomain] = useState<string>('All')
  const perms = me?.permissions ?? []
  const modules = me?.modules ?? []
  const allowedIds = useMemo(() => visibleWidgetIds(perms, modules), [perms, modules])
  const domains = manifest?.domains ?? []
  const widgetZone = (manifest?.widgets ?? []).filter((w) => allowedIds.includes(w.id) && w.status === 'ok' && (domain === 'All' || w.module === domain))
  const kpis = widgetZone.filter((w) => w.zone === 'kpis')
  const worklists = widgetZone.filter((w) => w.zone === 'worklists' || w.zone === 'charts')
  const alerts = (manifest?.alerts ?? []).filter((a) => domain === 'All' || a.id.startsWith(`${domain}.`))
  const actions = (manifest?.quick_actions ?? []).filter((q) => domain === 'All' || q.id.startsWith(`${domain}.`))
  const launchpad = (me?.navigation ?? []).filter((n) => n.route && n.route !== '/dashboard' && n.label)

  return (
    <Stack spacing={2.5}>
      {domains.length >= 2 && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {['All', ...domains].map((d) => (
            <Chip key={d} label={d} size="small" color={domain === d ? 'primary' : 'default'} variant={domain === d ? 'filled' : 'outlined'} onClick={() => setDomain(d)} />
          ))}
        </Stack>
      )}
      {isLoading ? (
        <Stack direction="row" spacing={2} flexWrap="wrap"><Skeleton variant="rounded" width={220} height={110} /><Skeleton variant="rounded" width={220} height={110} /></Stack>
      ) : isError ? (
        <DashboardSectionCard icon={AlertCircle} title="Workspace unavailable" subtitle="Retry to reload your authorized widgets" tint="#ef4444">
          <Button size="small" variant="outlined" onClick={() => void refetch()}>Retry</Button>
        </DashboardSectionCard>
      ) : (
        <>
          {alerts.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              {alerts.map((a) => (
                <Chip key={a.id} icon={<Sparkles size={14} />} label={a.label} color="warning" variant="outlined" onClick={() => navigate(a.route)} />
              ))}
            </Stack>
          )}
          {actions.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              {actions.map((q, i) => (
                <Button key={q.id} size="small" variant={i === 0 ? 'contained' : 'outlined'} startIcon={<Plus size={15} />} onClick={() => navigate(q.route)}>{q.label}</Button>
              ))}
            </Stack>
          )}
          {kpis.length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
              {kpis.map((w) => <WidgetTile key={w.id} widget={w} />)}
            </Box>
          )}
          {worklists.length > 0 && (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2.5 }}>
              {worklists.map((w) => <WidgetTile key={w.id} widget={w} />)}
            </Box>
          )}
          {kpis.length === 0 && worklists.length === 0 && launchpad.length > 0 && (
            <DashboardSectionCard icon={LayoutDashboard} title="Your Workspace" subtitle="Quick launch from your permitted navigation" tint="#0d9488">
              <Stack direction="row" spacing={1} flexWrap="wrap">
                {launchpad.map((n) => (
                  <Button key={n.route} size="small" variant="outlined" endIcon={<ArrowRight size={14} />} onClick={() => navigate(n.route)}>{n.label}</Button>
                ))}
              </Stack>
            </DashboardSectionCard>
          )}
        </>
      )}
    </Stack>
  )
}
