/**
 * Small, consistent controls used by the designer's settings panels.
 *
 * Everything is a plain form control on purpose: the primary interaction is
 * form-based editing, and the preview is the live result. Keeping these in one
 * file stops each section inventing its own label/spacing style.
 */
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import {
  Box,
  Collapse,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Slider,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ChevronDown } from 'lucide-react'
import {
  FONT_OPTIONS,
  FONT_WEIGHT_OPTIONS,
  type BorderSetting,
  type DesignFontKey,
  type HorizontalAlignment,
  type TextAlignment,
  type VerticalAlignment,
} from '../../design/designSchema'
import { D } from './designerTheme'

/**
 * A white, softly rounded settings card in the FlowCV style.
 *
 * Content sections pass `collapsible` so they behave like the reference's
 * accordion cards; settings sections stay open.
 */
export function SectionCard({
  title,
  description,
  icon,
  action,
  children,
  collapsible = false,
  defaultOpen = true,
  emphasis = 'section',
}: {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
  children: ReactNode
  collapsible?: boolean
  defaultOpen?: boolean
  emphasis?: 'section' | 'card'
}) {
  const [open, setOpen] = useState(defaultOpen)
  const expanded = collapsible ? open : true

  const toggle = () => {
    if (collapsible) setOpen((value) => !value)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!collapsible) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle()
    }
  }

  return (
    <Box
      sx={{
        p: { xs: 2, sm: 2.5 },
        minWidth: 0,
        maxWidth: '100%',
        borderRadius: '16px',
        bgcolor: D.surface,
        border: `1px solid ${D.borderSoft}`,
        boxShadow: D.cardShadow,
        transition: 'box-shadow 160ms ease, border-color 160ms ease',
        ...(collapsible && {
          cursor: 'pointer',
          '&:hover': {
            borderColor: D.border,
            boxShadow: D.cardShadowHover,
          },
        }),
      }}
    >
      <Box
        role={collapsible ? 'button' : undefined}
        tabIndex={collapsible ? 0 : undefined}
        aria-expanded={collapsible ? expanded : undefined}
        onClick={toggle}
        onKeyDown={onKeyDown}
        sx={{
          outline: 'none',
          '&:focus-visible': { outline: '2px solid', outlineColor: D.accent, borderRadius: 1 },
        }}
      >
        <Stack direction="row" alignItems="flex-start" spacing={1.25}>
          {icon && (
            <Box
              sx={{
                width: 32,
                height: 32,
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
                borderRadius: '9px',
                color: D.accentDark,
                bgcolor: D.accentSoft,
                '& svg': { width: 16, height: 16 },
              }}
            >
              {icon}
            </Box>
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{
                fontWeight: 700,
                letterSpacing: '-0.015em',
                lineHeight: 1.3,
                fontSize: emphasis === 'card' ? '1.2rem' : '0.95rem',
                color: D.text,
              }}
            >
              {title}
            </Typography>
            {description && expanded && (
              <Typography
                sx={{ display: 'block', mt: 0.35, lineHeight: 1.5, fontSize: '0.76rem', color: D.textSecondary }}
              >
                {description}
              </Typography>
            )}
          </Box>
          {action}
          {collapsible && (
            <ChevronDown
              size={18}
              style={{
                flexShrink: 0,
                opacity: 0.4,
                marginTop: 6,
                transform: expanded ? 'rotate(180deg)' : 'none',
                transition: 'transform 160ms ease',
              }}
            />
          )}
        </Stack>
      </Box>
      <Collapse in={expanded} timeout={180}>
        <Stack spacing={1.75} sx={{ mt: 2 }}>
          {children}
        </Stack>
      </Collapse>
    </Box>
  )
}

export function FieldRow({
  label,
  hint,
  children,
  align = 'space-between',
}: {
  label: string
  hint?: string
  children: ReactNode
  align?: 'space-between' | 'start'
}) {
  return (
    <Box>
      <Stack
        direction="row"
        alignItems={align === 'start' ? 'flex-start' : 'center'}
        justifyContent="space-between"
        spacing={1.5}
        flexWrap="wrap"
        useFlexGap
      >
        <Box sx={{ minWidth: 0, flex: '1 1 132px' }}>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, lineHeight: 1.35, color: D.text }}>
            {label}
          </Typography>
          {hint && (
            <Typography sx={{ display: 'block', fontSize: '0.7rem', color: D.textMuted, mt: 0.25 }}>
              {hint}
            </Typography>
          )}
        </Box>
        <Box sx={{ flexShrink: 0 }}>{children}</Box>
      </Stack>
    </Box>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  disabled,
  width = 116,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  unit?: string
  disabled?: boolean
  width?: number | string
}) {
  return (
    <TextField
      size="small"
      type="number"
      label={label}
      value={Number.isFinite(value) ? value : ''}
      disabled={disabled}
      onChange={(event) => {
        const next = (event.target as HTMLInputElement).valueAsNumber
        if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)))
      }}
      slotProps={{
        htmlInput: { min, max, step },
        input: unit
          ? {
              endAdornment: (
                <Typography sx={{ fontSize: '0.7rem', color: D.textMuted, ml: 0.25 }}>
                  {unit}
                </Typography>
              ),
            }
          : undefined,
      }}
      sx={{ width }}
    />
  )
}

export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  disabled,
  format,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  unit?: string
  disabled?: boolean
  format?: (value: number) => string
}) {
  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.25 }}>
        <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: D.text }}>
          {label}
        </Typography>
        <Typography
          sx={{
            fontSize: '0.7rem',
            fontWeight: 600,
            color: D.textSecondary,
            fontVariantNumeric: 'tabular-nums',
            px: 0.75,
            py: 0.15,
            borderRadius: '6px',
            bgcolor: D.surfaceMuted,
          }}
        >
          {format ? format(value) : `${value}${unit ?? ''}`}
        </Typography>
      </Stack>
      <Slider
        size="small"
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(_event, next) => onChange(Array.isArray(next) ? next[0] : next)}
        sx={{ py: 0.75, mt: 0.25 }}
      />
    </Box>
  )
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  disabled,
  fullWidth = true,
}: {
  label: string
  value: string | number
  options: ReadonlyArray<{ value: string | number; label: string }>
  onChange: (value: string) => void
  disabled?: boolean
  fullWidth?: boolean
}) {
  const labelId = `design-${label.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <FormControl size="small" fullWidth={fullWidth} disabled={disabled}>
      <InputLabel id={labelId}>{label}</InputLabel>
      <Select
        labelId={labelId}
        label={label}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <MenuItem key={String(option.value)} value={String(option.value)}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}

export function FontFamilyField({
  value,
  onChange,
  disabled,
}: {
  value: DesignFontKey
  onChange: (value: DesignFontKey) => void
  disabled?: boolean
}) {
  return (
    <SelectField
      label="Font family"
      value={value}
      options={FONT_OPTIONS.map((font) => ({ value: font.value, label: font.label }))}
      onChange={(next) => onChange(next as DesignFontKey)}
      disabled={disabled}
    />
  )
}

export function FontWeightField({
  value,
  onChange,
  disabled,
}: {
  value: number
  onChange: (value: number) => void
  disabled?: boolean
}) {
  return (
    <SelectField
      label="Font weight"
      value={value}
      options={FONT_WEIGHT_OPTIONS.map((weight) => ({
        value: weight.value,
        label: weight.label,
      }))}
      onChange={(next) => onChange(Number(next))}
      disabled={disabled}
    />
  )
}

export function TextAlignField({
  value,
  onChange,
  disabled,
}: {
  value: TextAlignment
  onChange: (value: TextAlignment) => void
  disabled?: boolean
}) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      disabled={disabled}
      onChange={(_event, next: TextAlignment | null) => next && onChange(next)}
      aria-label="Text alignment"
      sx={{
        gap: '6px',
        '& .MuiToggleButtonGroup-grouped': { px: 1, minWidth: 34 },
      }}
    >
      <ToggleButton value="left" aria-label="Align left">
        <AlignLeft size={16} />
      </ToggleButton>
      <ToggleButton value="center" aria-label="Align centre">
        <AlignCenter size={16} />
      </ToggleButton>
      <ToggleButton value="right" aria-label="Align right">
        <AlignRight size={16} />
      </ToggleButton>
      <ToggleButton value="justify" aria-label="Justify">
        <AlignJustify size={16} />
      </ToggleButton>
    </ToggleButtonGroup>
  )
}

export function HorizontalAlignField({
  value,
  onChange,
  disabled,
}: {
  value: HorizontalAlignment
  onChange: (value: HorizontalAlignment) => void
  disabled?: boolean
}) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      disabled={disabled}
      onChange={(_event, next: HorizontalAlignment | null) => next && onChange(next)}
      aria-label="Horizontal alignment"
      sx={{
        gap: '6px',
        '& .MuiToggleButtonGroup-grouped': { px: 1, minWidth: 34 },
      }}
    >
      <ToggleButton value="left" aria-label="Align left">
        <AlignLeft size={16} />
      </ToggleButton>
      <ToggleButton value="center" aria-label="Align centre">
        <AlignCenter size={16} />
      </ToggleButton>
      <ToggleButton value="right" aria-label="Align right">
        <AlignRight size={16} />
      </ToggleButton>
    </ToggleButtonGroup>
  )
}

export function VerticalAlignField({
  value,
  onChange,
  disabled,
}: {
  value: VerticalAlignment
  onChange: (value: VerticalAlignment) => void
  disabled?: boolean
}) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={value}
      disabled={disabled}
      onChange={(_event, next: VerticalAlignment | null) => next && onChange(next)}
      aria-label="Vertical alignment"
      sx={{
        gap: '6px',
        '& .MuiToggleButtonGroup-grouped': { px: 1.25 },
      }}
    >
      <ToggleButton value="top">Top</ToggleButton>
      <ToggleButton value="center">Middle</ToggleButton>
      <ToggleButton value="bottom">Bottom</ToggleButton>
    </ToggleButtonGroup>
  )
}

export function ColorField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <FieldRow label={label}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Box
          component="input"
          type="color"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          sx={{
            width: 34,
            height: 32,
            p: 0,
            border: `1px solid ${D.border}`,
            borderRadius: '8px',
            bgcolor: 'transparent',
            cursor: disabled ? 'not-allowed' : 'pointer',
            '&::-webkit-color-swatch-wrapper': { padding: 0 },
            '&::-webkit-color-swatch': { border: 'none', borderRadius: '6px' },
          }}
        />
        <TextField
          size="small"
          value={value}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value
            if (/^#[0-9a-f]{6}$/i.test(next) || next.length <= 7) onChange(next)
          }}
          sx={{ width: 100 }}
          slotProps={{ htmlInput: { maxLength: 7, 'aria-label': `${label} hex value` } }}
        />
      </Stack>
    </FieldRow>
  )
}

export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <FormControlLabel
      disabled={disabled}
      control={
        <Switch size="small" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      }
      label={
        <Box>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: D.text, lineHeight: 1.35 }}>
            {label}
          </Typography>
          {hint && (
            <Typography sx={{ display: 'block', fontSize: '0.7rem', color: D.textMuted, mt: 0.2 }}>
              {hint}
            </Typography>
          )}
        </Box>
      }
      sx={{
        mx: 0,
        alignItems: 'flex-start',
        gap: 0.5,
        '& .MuiSwitch-root': { mt: -0.5, mr: 0.25 },
      }}
    />
  )
}

export function BorderControls({
  value,
  onChange,
  disabled,
}: {
  value: BorderSetting
  onChange: (value: BorderSetting) => void
  disabled?: boolean
}) {
  return (
    <Stack spacing={1.5}>
      <SliderField
        label="Border width"
        value={value.width}
        min={0}
        max={4}
        step={0.1}
        unit=" mm"
        disabled={disabled}
        onChange={(width) => onChange({ ...value, width })}
      />
      <SelectField
        label="Border style"
        value={value.style}
        options={[
          { value: 'solid', label: 'Solid' },
          { value: 'dashed', label: 'Dashed' },
          { value: 'dotted', label: 'Dotted' },
          { value: 'double', label: 'Double' },
          { value: 'none', label: 'None' },
        ]}
        onChange={(style) => onChange({ ...value, style: style as BorderSetting['style'] })}
        disabled={disabled}
      />
      <ColorField
        label="Border colour"
        value={value.color}
        onChange={(color) => onChange({ ...value, color })}
        disabled={disabled}
      />
    </Stack>
  )
}
