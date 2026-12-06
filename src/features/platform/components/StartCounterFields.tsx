import { Stack, TextField, Typography } from '@mui/material'

export interface StartCounter {
  series_key: string
  last_used: number
  prefix: string
}

const KEYS = ['application', 'admission', 'fee_receipt', 'certificate']

export default function StartCounterFields({ value, onChange }: {
  value: StartCounter[]
  onChange: (next: StartCounter[]) => void
}) {
  const update = (key: string, patch: Partial<StartCounter>) =>
    onChange(value.map((row) => row.series_key === key ? { ...row, ...patch } : row))

  return (
    <Stack spacing={1.5}>
      {KEYS.map((key) => {
        const row = value.find((item) => item.series_key === key) ?? { series_key: key, last_used: 0, prefix: '' }
        return (
          <Stack key={key} direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <Typography sx={{ minWidth: 130, pt: 1 }} variant="body2">{key}</Typography>
            <TextField label="Last used on paper" type="number" value={row.last_used}
              onChange={(e) => update(key, { last_used: Number(e.target.value) })} />
            <TextField label="Prefix" value={row.prefix}
              onChange={(e) => update(key, { prefix: e.target.value.toUpperCase() })} />
            <Typography sx={{ pt: 2 }} variant="caption" color="text.secondary">
              next = {row.last_used + 1}
            </Typography>
          </Stack>
        )
      })}
    </Stack>
  )
}
