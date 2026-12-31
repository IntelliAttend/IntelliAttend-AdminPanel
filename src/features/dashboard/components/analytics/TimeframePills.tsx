import { Button, Stack } from '@mui/material'
import { useAnalyticsTokens, type Timeframe } from './tokens'

export type { Timeframe }

export function TimeframePills({ value, onChange }: { value: Timeframe; onChange: (t: Timeframe) => void }) {
  const t = useAnalyticsTokens()
  return (
    <Stack direction="row" spacing={0.5} sx={{ p: 0.5, borderRadius: 2, border: `1px solid ${t.border}`, bgcolor: t.canvas }}>
      {(['Days', 'Week', 'Month'] as const).map((tf) => (
        <Button key={tf} size="small" disableRipple onClick={() => onChange(tf)}
          sx={{
            textTransform: 'none', borderRadius: 1.5, fontSize: 11.5, fontWeight: 600, px: 1.5, py: 0.35,
            color: value === tf ? t.pillActiveText : t.muted,
            bgcolor: value === tf ? t.pillActive : 'transparent',
            '&:hover': { bgcolor: value === tf ? t.pillActive : t.border },
          }}>{tf}</Button>
      ))}
    </Stack>
  )
}
