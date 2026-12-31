import { Box, Card, Stack, Typography, alpha, useTheme } from '@mui/material'
import { ArrowRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ACCENT } from './DashboardCard'

export function QuickActionTileCard({ icon: Icon, title, description, tint = ACCENT, primary, onClick }: {
  icon: LucideIcon; title: string; description: string; tint?: string; primary?: boolean; onClick: () => void
}) {
  const { palette } = useTheme()
  const isDark = palette.mode === 'dark'
  return (
    <Card role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
      sx={{
        borderRadius: 3, border: '1px solid', borderColor: primary ? alpha(tint, 0.45) : 'divider',
        bgcolor: primary ? alpha(tint, isDark ? 0.18 : 0.08) : 'background.paper',
        p: 2, cursor: 'pointer', transition: 'transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease',
        '&:hover, &:focus-visible': { transform: 'translateY(-2px)', borderColor: alpha(tint, 0.6), boxShadow: 2, outline: 'none' },
      }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{ width: 36, height: 36, borderRadius: 1.75, display: 'grid', placeItems: 'center', bgcolor: alpha(tint, isDark ? 0.22 : 0.12), color: tint, flexShrink: 0 }}>
          <Icon size={18} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{title}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{description}</Typography>
        </Box>
        <ArrowRight size={16} color={tint} style={{ flexShrink: 0 }} />
      </Stack>
    </Card>
  )
}
