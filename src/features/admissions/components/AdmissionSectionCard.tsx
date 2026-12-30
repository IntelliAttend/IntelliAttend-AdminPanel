import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react'
import { Box, Button, Stack, TextField, Typography, alpha, useTheme, type TextFieldProps } from '@mui/material'
import { Save } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import DateField from '@shared/components/DateField'

/** Shared card shell for every editable admission tab. */
export function AdmissionSectionCard({
  icon: Icon,
  title,
  subtitle,
  tint,
  action,
  children,
}: {
  icon: LucideIcon
  title: string
  subtitle?: string
  tint: string
  action?: ReactNode
  children: ReactNode
}) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  return (
    <Box sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', overflow: 'hidden' }}>
      <Stack
        direction="row"
        spacing={1.25}
        alignItems="center"
        sx={{
          px: { xs: 2, md: 2.5 },
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: isDark ? alpha('#fff', 0.02) : '#fafbfc',
          flexWrap: 'wrap',
          rowGap: 1,
        }}
      >
        <Box sx={{
          width: 34, height: 34, borderRadius: 1.75, flexShrink: 0,
          display: 'grid', placeItems: 'center',
          bgcolor: alpha(tint, isDark ? 0.2 : 0.1), color: tint,
        }}>
          <Icon size={17} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.25 }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{subtitle}</Typography>}
        </Box>
        {action}
      </Stack>
      <Box sx={{ p: { xs: 2, md: 2.5 } }}>{children}</Box>
    </Box>
  )
}

/** Shared tab shell: title row + top-right save button + stacked section cards. */
export function AdmissionTab({
  title,
  subtitle,
  onSave,
  saving = false,
  saveLabel = 'Save changes',
  saveDisabled = false,
  actions,
  children,
}: {
  title: string
  subtitle?: string
  onSave?: () => void
  saving?: boolean
  saveLabel?: string
  saveDisabled?: boolean
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1.5}
        sx={{ mb: 2.5 }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" fontWeight={700}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          {actions}
          {onSave && (
            <Button
              variant="contained"
              size="small"
              startIcon={<Save size={15} />}
              onClick={onSave}
              disabled={saving || saveDisabled}
              sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700, px: 2.25 }}
            >
              {saving ? 'Saving…' : saveLabel}
            </Button>
          )}
        </Stack>
      </Stack>
      <Stack spacing={2}>{children}</Stack>
    </Box>
  )
}

/** Direct text display for read-only admission values (never an input). */
export function AdmissionText({
  label,
  value,
  mono = false,
  multiline = false,
}: {
  label?: string
  value?: unknown
  mono?: boolean
  multiline?: boolean
}) {
  const text = value === null || value === undefined || value === '' ? '—' : String(value)
  return (
    <Box sx={{ minWidth: 0, py: 0.35 }}>
      {label && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.68rem', fontWeight: 600, mb: 0.35 }}>
          {label}
        </Typography>
      )}
      <Typography
        variant="body2"
        sx={{
          fontWeight: 700, fontSize: '0.86rem', lineHeight: 1.45,
          fontFamily: mono ? 'monospace' : undefined,
          whiteSpace: multiline ? 'pre-wrap' : 'normal',
          wordBreak: 'break-word',
        }}
      >
        {text}
      </Typography>
    </Box>
  )
}

/** Drop-in TextField that renders plain text when an area is locked. */
export function AdmissionTextField({
  readOnly = false,
  mono = false,
  ...props
}: TextFieldProps & { readOnly?: boolean; mono?: boolean }) {
  if (!readOnly) return <TextField size="small" {...props} />
  const selected = Children.toArray(props.children).reduce<ReactNode>((found, child) => {
    if (found !== null) return found
    if (!isValidElement<{ value?: unknown; children?: ReactNode }>(child)) return null
    return child.props.value === props.value ? child.props.children : null
  }, null)
  return (
    <AdmissionText
      label={typeof props.label === 'string' ? props.label : undefined}
      value={selected ?? props.value}
      mono={mono}
      multiline={Boolean(props.multiline)}
    />
  )
}

/** Drop-in DateField that renders plain text when an area is locked. */
export function AdmissionDateField({
  readOnly = false,
  onChange,
  ...props
}: ComponentProps<typeof DateField> & { readOnly?: boolean }) {
  if (readOnly) return <AdmissionText label={props.label} value={props.value} />
  return <DateField {...props} onChange={(next) => onChange(next)} />
}

/** Shared dashed empty state used inside admission section cards. */
export function AdmissionEmptyState({
  icon: Icon,
  title,
  hint,
  action,
}: {
  icon: LucideIcon
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <Box sx={{
      px: 2, py: 3.5, borderRadius: 2.5, border: '1.5px dashed', borderColor: 'divider',
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, textAlign: 'center',
    }}>
      <Icon size={22} style={{ opacity: 0.45 }} />
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{title}</Typography>
        {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
      </Box>
      {action}
    </Box>
  )
}
