/** Shared card shell matching AdmissionSectionCard (Edit Admission). */
import { Box, Stack, Typography, alpha, useTheme } from '@mui/material'
import type { LucideIcon } from 'lucide-react'

export const ACCENT = '#0d9488'
export const AMBER = '#f59e0b'
export const SLATE = '#94a3b8'

export function DashboardCard({ icon: Icon, title, subtitle, tint = ACCENT, badge, action, children }: {
  icon?: LucideIcon; title: string; subtitle?: string; tint?: string; badge?: string | number; action?: React.ReactNode; children: React.ReactNode
}) {
  const { palette } = useTheme()
  const isDark = palette.mode === 'dark'
  return (
    <Box sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{
        px: { xs: 2, md: 2.5 }, py: 1.5, borderBottom: '1px solid', borderColor: 'divider',
        bgcolor: isDark ? alpha('#fff', 0.02) : '#fafbfc', flexWrap: 'wrap', rowGap: 1,
      }}>
        {Icon && (
          <Box sx={{ width: 34, height: 34, borderRadius: 1.75, flexShrink: 0, display: 'grid', placeItems: 'center', bgcolor: alpha(tint, isDark ? 0.2 : 0.1), color: tint }}>
            <Icon size={17} />
          </Box>
        )}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25 }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{subtitle}</Typography>}
        </Box>
        {badge !== undefined && <Typography variant="caption" sx={{ px: 1, py: 0.25, borderRadius: 1.75, bgcolor: alpha(tint, isDark ? 0.18 : 0.1), color: tint, fontWeight: 700 }}>{badge}</Typography>}
        {action}
      </Stack>
      <Box sx={{ p: { xs: 2, md: 2.5 }, flex: 1 }}>{children}</Box>
    </Box>
  )
}

export function ProgressBar({ value, total, tint = ACCENT }: { value: number; total: number; tint?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0
  return (
    <Box sx={{ height: 6, borderRadius: 3, bgcolor: 'action.hover', overflow: 'hidden', mt: 1.25 }}>
      <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 3, bgcolor: total > 0 ? tint : SLATE, transition: 'width 300ms ease' }} />
    </Box>
  )
}
