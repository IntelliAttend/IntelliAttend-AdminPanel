import { Button, Stack } from '@mui/material'
import { Plus } from 'lucide-react'
import { useAnalyticsTokens } from './tokens'

export function QuickActionPillBar({ actions, onAction }: { actions: Array<{ id: string; label: string }>; onAction: (id: string) => void }) {
  const t = useAnalyticsTokens()
  if (actions.length === 0) return null
  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {actions.map((a, i) => (
        <Button key={a.id} size="small" variant={i === 0 ? 'contained' : 'outlined'} startIcon={<Plus size={14} />} onClick={() => onAction(a.id)}
          sx={{ textTransform: 'none', borderRadius: 2, fontSize: 12, fontWeight: 600, px: 1.75, py: 0.5,
            ...(i === 0 ? { bgcolor: t.pillActive, color: t.pillActiveText, '&:hover': { bgcolor: t.pillActive } } : { borderColor: t.border, color: t.text }) }}>{a.label}</Button>
      ))}
    </Stack>
  )
}
