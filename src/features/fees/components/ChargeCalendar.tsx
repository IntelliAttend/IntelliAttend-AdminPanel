import React, { useMemo, useState } from 'react'
import { Box, IconButton, Typography, alpha, useTheme } from '@mui/material'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FIN_TEAL, compactInr } from './FinancialPrimitives'

export interface ChargeDay {
  date: string // YYYY-MM-DD
  amount: number
  count: number
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Apple-inspired monthly charge calendar: intensity shading, no clutter, tap for day detail. */
export default function ChargeCalendar({ days, title = 'Charge calendar' }: { days: ChargeDay[]; title?: string }) {
  const theme = useTheme()
  const maxAmount = Math.max(1, ...days.map((d) => d.amount))
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days])
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selected, setSelected] = useState<ChargeDay | null>(null)

  const cells = useMemo(() => {
    const year = month.getFullYear()
    const m = month.getMonth()
    const first = new Date(year, m, 1)
    const offset = (first.getDay() + 6) % 7 // Monday-first
    const daysInMonth = new Date(year, m + 1, 0).getDate()
    const out: Array<{ key: string; day: number | null }> = []
    for (let i = 0; i < offset; i++) out.push({ key: `pad-${i}`, day: null })
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      out.push({ key: iso, day: d })
    }
    return out
  }, [month])

  const monthTotal = useMemo(() => {
    const prefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
    return days.filter((d) => d.date.startsWith(prefix)).reduce((s, d) => s + d.amount, 0)
  }, [days, month])

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}>{title}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25, fontVariantNumeric: 'tabular-nums' }}>
            {month.toLocaleString('en-IN', { month: 'long', year: 'numeric' })} · {compactInr(monthTotal)} collected
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton size="small" aria-label="Previous month" onClick={() => { setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1)); setSelected(null) }}>
            <ChevronLeft size={16} />
          </IconButton>
          <IconButton size="small" aria-label="Next month" onClick={() => { setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1)); setSelected(null) }}>
            <ChevronRight size={16} />
          </IconButton>
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.6, mb: 0.5 }}>
        {WEEKDAYS.map((w, i) => (
          <Typography key={i} variant="caption" align="center" sx={{ fontSize: '0.65rem', fontWeight: 700, color: 'text.disabled' }}>{w}</Typography>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.6 }}>
        {cells.map((cell) => {
          if (cell.day === null) return <Box key={cell.key} />
          const entry = byDate.get(cell.key)
          const intensity = entry ? entry.amount / maxAmount : 0
          const isSelected = selected?.date === cell.key
          return (
            <Box
              key={cell.key}
              component="button"
              type="button"
              aria-label={entry ? `${cell.key}: ${compactInr(entry.amount)}` : cell.key}
              onClick={() => setSelected(entry || null)}
              sx={{
                aspectRatio: '1 / 1', borderRadius: 1.5, border: isSelected ? `1.5px solid ${FIN_TEAL}` : '1px solid transparent',
                bgcolor: entry ? alpha(FIN_TEAL, 0.08 + intensity * 0.6) : alpha(theme.palette.divider, 0.18),
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                cursor: entry ? 'pointer' : 'default', color: intensity > 0.55 ? '#fff' : 'text.primary',
                '&:hover': entry ? { filter: 'brightness(0.95)' } : undefined,
              }}
            >
              <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, lineHeight: 1 }}>{cell.day}</Typography>
              {entry && <Typography sx={{ fontSize: '0.55rem', opacity: 0.85, lineHeight: 1.1, mt: 0.25 }}>{compactInr(entry.amount)}</Typography>}
            </Box>
          )
        })}
      </Box>
      {selected && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {selected.date}: <strong style={{ color: theme.palette.text.primary }}>{compactInr(selected.amount)}</strong> across {selected.count} transaction(s)
        </Typography>
      )}
      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.75, fontSize: '0.68rem' }}>
        Darker teal = higher daily collections. Select a day for detail.
      </Typography>
    </Box>
  )
}
