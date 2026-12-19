import { useMemo, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  IconButton,
  TextField,
  Typography,
  alpha,
  useTheme,
  type TextFieldProps,
} from '@mui/material'
import { Calendar, X } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'

const BRAND_TEAL = '#0d9488'

type DateFieldProps = Omit<TextFieldProps, 'onChange' | 'value'> & {
  value: string
  onChange: (event: { target: { value: string } }) => void
}

const toIso = (date: Date): string => {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

const fromIso = (value: string): Date | undefined => {
  if (!value) return undefined
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

const startOfToday = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Admin Panel's standard calendar field: opens the branded date picker dialog. */
export function IntelliDateField({ value, onChange, onClick, InputProps, ...rest }: DateFieldProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.12) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<string>(value)

  const selectedDate = useMemo(() => fromIso(draft), [draft])
  const today = startOfToday()

  const applyPreset = (daysBack: number) => {
    const date = new Date(today)
    date.setDate(date.getDate() - daysBack)
    setDraft(toIso(date))
  }
  const applyMonth = (monthsBack: number) => {
    const date = new Date(today.getFullYear(), today.getMonth() - monthsBack, 1)
    setDraft(toIso(date))
  }

  const commit = (next: string) => {
    onChange({ target: { value: next } })
    setOpen(false)
  }

  return (
    <>
      <TextField
        {...rest}
        value={value}
        type="text"
        onClick={(event) => {
          setDraft(value)
          setOpen(true)
          onClick?.(event)
        }}
        InputProps={{
          readOnly: true,
          endAdornment: <Calendar size={17} color={BRAND_TEAL} style={{ cursor: 'pointer' }} />,
          ...InputProps,
        }}
        sx={{ cursor: 'pointer', ...rest.sx }}
      />

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            overflow: 'hidden',
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' } }}>
          <Box
            sx={{
              width: { xs: '100%', sm: 150 },
              borderRight: { sm: '1px solid' },
              borderBottom: { xs: '1px solid', sm: 'none' },
              borderColor: border,
              p: 1.5,
              display: 'flex',
              flexDirection: 'column',
              gap: 0.25,
              bgcolor: headerBg,
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', px: 1, mb: 0.5, letterSpacing: '0.04em' }}>
              QUICK SELECT
            </Typography>
            {[
              { label: 'Today', days: 0 },
              { label: 'Yesterday', days: 1 },
              { label: 'Last 7 days', days: 7 },
              { label: 'Last 30 days', days: 30 },
            ].map((preset) => (
              <Button key={preset.label} variant="text" size="small" onClick={() => applyPreset(preset.days)}
                sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>
                {preset.label}
              </Button>
            ))}
            <Button variant="text" size="small" onClick={() => applyMonth(0)}
              sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>
              This month
            </Button>
            <Button variant="text" size="small" onClick={() => applyMonth(1)}
              sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>
              Last month
            </Button>
            <Button variant="text" size="small" onClick={() => setDraft('')}
              sx={{ justifyContent: 'flex-start', color: '#ef4444', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>
              Clear All
            </Button>
          </Box>

          <Box
            sx={{
              p: 2.5,
              display: 'flex',
              justifyContent: 'center',
              '& .rdp': {
                '--rdp-accent-color': `${BRAND_TEAL} !important`,
                '--rdp-background-color': 'transparent !important',
                '--rdp-accent-color-dark': '#059669 !important',
                '--rdp-selected-color': '#ffffff !important',
                color: 'text.primary',
                margin: 0,
              },
              '& .rdp-button': { border: 'none !important', outline: 'none !important' },
              '& .rdp-day_selected .rdp-button': {
                backgroundColor: `${BRAND_TEAL} !important`,
                color: '#ffffff !important',
                fontWeight: '700 !important',
                borderRadius: '50% !important',
                width: '36px !important',
                height: '36px !important',
              },
              '& .rdp-button:hover:not(.rdp-day_selected)': {
                backgroundColor: alpha(BRAND_TEAL, 0.12) + ' !important',
                borderRadius: '50% !important',
              },
              '& .rdp-head_cell': { color: 'text.secondary', fontWeight: 500, fontSize: '0.8rem' },
              '& .rdp-caption_label': { fontWeight: 700, fontSize: '0.95rem' },
              '& .rdp-nav_button': { color: BRAND_TEAL },
            }}
          >
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={(day) => setDraft(day ? toIso(day) : '')}
              defaultMonth={selectedDate ?? today}
              disabled={{ after: new Date(today.getFullYear() + 10, 11, 31) }}
            />
          </Box>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5, borderTop: '1px solid', borderColor: border }}>
          <IconButton size="small" onClick={() => setOpen(false)} aria-label="Close calendar"><X size={16} /></IconButton>
          <Button onClick={() => commit(draft)} variant="contained" size="small" sx={{ borderRadius: 2, fontWeight: 500, textTransform: 'none', bgcolor: BRAND_TEAL, px: 2.5 }}>
            {draft ? 'Done' : 'Clear'}
          </Button>
        </Box>
      </Dialog>
    </>
  )
}

export default IntelliDateField
