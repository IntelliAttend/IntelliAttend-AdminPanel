import { Box, Chip, Stack, Typography, alpha } from '@mui/material'
import { ACCENT } from './DashboardCard'

export function SectionHeaderStrip({ greeting, date, clock, domains, domain, onDomainChange, setupPct }: {
  greeting: string; date: string; clock: string; domains: string[]; domain: string; onDomainChange: (d: string) => void; setupPct?: number
}) {
  return (
    <Stack spacing={1.5}>
      {(date || clock || setupPct !== undefined) && <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={1}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>{greeting}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{date}</Typography>
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center">
          {setupPct !== undefined && <Chip label={`Setup ${setupPct}%`} size="small" variant="outlined" sx={{ borderColor: alpha(ACCENT, 0.4), color: ACCENT }} />}
          <Typography sx={{ fontSize: { xs: '1.75rem', sm: '2.5rem' }, fontWeight: 700, color: 'primary.main', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>{clock}</Typography>
        </Stack>
      </Stack>}
      {domains.length >= 2 && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {['All', ...domains].map((d) => (
            <Chip key={d} label={d} size="small" color={domain === d ? 'primary' : 'default'} variant={domain === d ? 'filled' : 'outlined'} onClick={() => onDomainChange(d)} />
          ))}
        </Stack>
      )}
    </Stack>
  )
}
