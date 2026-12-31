import { Box, Button, Stack, Typography, alpha } from '@mui/material'
import { ArrowRight, Inbox } from 'lucide-react'
import { ACCENT, DashboardCard } from './DashboardCard'

export interface QueueItem { id: string; title: string; meta?: string; status?: string; route?: string }

export function QueueWorklistCard({ title, subtitle, items, emptyMessage = 'No items need your attention right now.', emptyCta, onItemClick, onViewAll }: {
  title: string; subtitle?: string; items: QueueItem[]; emptyMessage?: string; emptyCta?: { label: string; onClick: () => void }; onItemClick?: (item: QueueItem) => void; onViewAll?: () => void
}) {
  return (
    <DashboardCard icon={Inbox} title={title} subtitle={subtitle} tint={ACCENT} badge={items.length}
      action={onViewAll ? <Button size="small" endIcon={<ArrowRight size={14} />} onClick={onViewAll}>View all</Button> : undefined}>
      {items.length === 0 ? (
        <Stack spacing={1.5} alignItems="flex-start" sx={{ py: 2 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: 1.75, display: 'grid', placeItems: 'center', bgcolor: alpha(ACCENT, 0.1), color: ACCENT }}><Inbox size={20} /></Box>
          <Typography variant="body2" color="text.secondary">{emptyMessage}</Typography>
          {emptyCta && <Button size="small" variant="contained" onClick={emptyCta.onClick}>{emptyCta.label}</Button>}
        </Stack>
      ) : (
        <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />}>
          {items.map((item) => (
            <Stack key={item.id} direction="row" spacing={1.5} alignItems="center" onClick={() => { if (item.route && onItemClick) onItemClick(item) }} sx={{ py: 1.25, cursor: item.route ? 'pointer' : 'default', '&:hover': { bgcolor: 'action.hover' } }}>
              <Box sx={{ width: 32, height: 32, borderRadius: 1.75, display: 'grid', placeItems: 'center', bgcolor: alpha(ACCENT, 0.1), color: ACCENT, fontWeight: 700, fontSize: 12 }}>{item.title.slice(0, 2).toUpperCase()}</Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{item.title}</Typography>
                {item.meta && <Typography variant="caption" color="text.secondary">{item.meta}</Typography>}
              </Box>
              {item.status && <Typography variant="caption" sx={{ px: 1, py: 0.25, borderRadius: 1.75, bgcolor: alpha(ACCENT, 0.1), color: ACCENT, fontWeight: 600 }}>{item.status}</Typography>}
              <ArrowRight size={14} />
            </Stack>
          ))}
        </Stack>
      )}
    </DashboardCard>
  )
}
