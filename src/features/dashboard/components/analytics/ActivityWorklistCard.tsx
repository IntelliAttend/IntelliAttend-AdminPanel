import { Box, Button, Stack, Typography } from '@mui/material'
import { ArrowRight, Inbox } from 'lucide-react'
import { useAnalyticsTokens } from './tokens'

export interface ActivityRow { id: string; title: string; meta?: string; status?: string; route?: string }

export function ActivityWorklistCard({ title, items, emptyMessage, emptyCta, onItemClick, onViewAll }: {
  title: string; items: ActivityRow[]; emptyMessage?: string; emptyCta?: { label: string; onClick: () => void }; onItemClick?: (item: ActivityRow) => void; onViewAll?: () => void
}) {
  const t = useAnalyticsTokens()
  return (
    <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${t.border}`, bgcolor: t.surface, boxShadow: t.shadow }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: t.text }}>{title}</Typography>
        {onViewAll && <Button size="small" endIcon={<ArrowRight size={14} />} onClick={onViewAll} sx={{ textTransform: 'none', fontSize: 12 }}>View all</Button>}
      </Stack>
      {items.length === 0 ? (
        <Stack spacing={1.25} alignItems="flex-start" sx={{ py: 3 }}>
          <Inbox size={20} color={t.muted} />
          <Typography sx={{ fontSize: 12.5, color: t.muted }}>{emptyMessage ?? 'Nothing needs your attention right now.'}</Typography>
          {emptyCta && <Button size="small" variant="contained" onClick={emptyCta.onClick} sx={{ textTransform: 'none', borderRadius: 2 }}>{emptyCta.label}</Button>}
        </Stack>
      ) : (
        <Stack divider={<Box sx={{ borderBottom: `1px solid ${t.hairline}` }} />}>
          {items.map((item) => (
            <Stack key={item.id} direction="row" spacing={1.5} alignItems="center" onClick={() => item.route && onItemClick?.(item)} sx={{ py: 1.25, cursor: item.route ? 'pointer' : 'default' }}>
              <Box sx={{ width: 30, height: 30, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: `${t.teal}1A`, color: t.teal, fontSize: 11, fontWeight: 700 }}>{item.title.slice(0, 2).toUpperCase()}</Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: t.text }}>{item.title}</Typography>
                {item.meta && <Typography sx={{ fontSize: 11, color: t.muted }}>{item.meta}</Typography>}
              </Box>
              {item.status && <Typography sx={{ fontSize: 11, px: 1, py: 0.25, borderRadius: 1.5, bgcolor: `${t.blue}14`, color: t.blue, fontWeight: 600 }}>{item.status}</Typography>}
              <ArrowRight size={14} color={t.muted} />
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  )
}
