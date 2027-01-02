/**
 * DateField — the one date input for the admin app.
 *
 * Built on the same react-day-picker calendar the Reports/Dashboard screens
 * use (popover + month/year dropdown captions for jumping straight to a
 * year), instead of the browser's native date input which is inconsistent
 * and painful for distant dates like a child's date of birth.
 *
 * Value contract: `YYYY-MM-DD` string (empty when unset) — same shape the
 * APIs already accept/return.
 */
import { useState } from 'react'
import { IconButton, InputAdornment, Popover, TextField, type TextFieldProps } from '@mui/material'
import { CalendarDays } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'

interface Props {
  label?: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  helperText?: string
  error?: boolean
  disabled?: boolean
  size?: 'small' | 'medium'
  fullWidth?: boolean
  placeholder?: string
  sx?: TextFieldProps['sx']
}

const pad = (n: number) => String(n).padStart(2, '0')
const toValue = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parseValue = (v: string): Date | undefined =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : undefined

export default function DateField({
  label, value, onChange, required, helperText, error, disabled,
  size, fullWidth = true, placeholder = 'Select date', sx,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [typed, setTyped] = useState('')
  const parsed = parseValue(value)
  const display = parsed
    ? parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : ''

  // Auto-format typed input with hyphens: DD-MM-YYYY
  const handleTypedChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8)
    let formatted = digits
    if (digits.length > 2) formatted = digits.slice(0, 2) + '-' + digits.slice(2)
    if (digits.length > 4) formatted = digits.slice(0, 2) + '-' + digits.slice(2, 4) + '-' + digits.slice(4)
    setTyped(formatted)
    // If complete DD-MM-YYYY, convert to ISO
    if (digits.length === 8) {
      const dd = digits.slice(0, 2)
      const mm = digits.slice(2, 4)
      const yyyy = digits.slice(4)
      const d = new Date(`${yyyy}-${mm}-${dd}T00:00:00`)
      if (!isNaN(d.getTime())) {
        onChange(`${yyyy}-${mm}-${dd}`)
        setTyped('')
      }
    }
  }

  return (
    <>
      <TextField
        label={label}
        value={typed || display}
        required={required}
        error={error}
        helperText={helperText || (typed ? 'Type DD-MM-YYYY' : undefined)}
        disabled={disabled}
        size={size}
        fullWidth={fullWidth}
        placeholder={placeholder}
        onChange={(e) => handleTypedChange(e.target.value)}
        sx={{ '& .MuiInputBase-input': { whiteSpace: 'nowrap' }, ...sx }}
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  disabled={disabled}
                  aria-label={label ? `Choose ${label}` : 'Choose date'}
                  onClick={(e) => setAnchor(e.currentTarget)}
                >
                  <CalendarDays size={16} />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <DayPicker
          mode="single"
          selected={parsed}
          onSelect={(day) => {
            if (day) {
              onChange(toValue(day))
              setAnchor(null)
            }
          }}
          captionLayout="dropdown"
          startMonth={new Date(1960, 0)}
          endMonth={new Date(2035, 11)}
          styles={{ root: { fontFamily: 'inherit', padding: 12 } }}
          classNames={{
            selected: 'ia-selected-day',
            caption_label: 'ia-caption-label',
          }}
        />
      </Popover>
    </>
  )
}
