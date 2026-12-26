import { useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Download, FileText, Printer, RefreshCw } from 'lucide-react'
import type { StudentOption } from '../types'


export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6, gap: 1.5, alignItems: 'center' }}>
      <CircularProgress size={22} />
      <Typography color="text.secondary">{label}</Typography>
    </Box>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
      <Typography color="text.secondary">{message}</Typography>
    </Paper>
  )
}

export function StudentSelect({
  label = 'Student',
  value,
  options,
  onChange,
  required = true,
  size = 'small',
}: {
  label?: string
  value: StudentOption | null
  options: StudentOption[]
  onChange: (s: StudentOption | null) => void
  required?: boolean
  size?: 'small' | 'medium'
}) {
  return (
    <Autocomplete
      options={options}
      value={value}
      onChange={(_, v) => onChange(v)}
      getOptionLabel={(o) => `${o.name}${o.admission_no ? ` (${o.admission_no})` : ''}`}
      isOptionEqualToValue={(a, b) => a.student_id === b.student_id}
      renderInput={(params) => (
        <TextField {...params} label={label} size={size} required={required} placeholder="Search student / admission no" />
      )}
      noOptionsText="No students found"
      size={size}
      fullWidth
    />
  )
}

export function DateRangeFields({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string
  to: string
  onFrom: (v: string) => void
  onTo: (v: string) => void
}) {
  return (
    <>
      <IntelliDateField label="From" type="date" size="small" value={from} onChange={(e) => onFrom(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }} />
      <IntelliDateField label="To" type="date" size="small" value={to} onChange={(e) => onTo(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }} />
    </>
  )
}

export function ExportButtons({
  onExcel,
  onPdf,
  onPrint,
  busy,
  canExport = true,
}: {
  onExcel?: () => void | Promise<void>
  onPdf?: () => void | Promise<void>
  onPrint?: () => void
  busy?: boolean
  canExport?: boolean
}) {
  const [loading, setLoading] = useState(false)
  const run = async (fn?: () => void | Promise<void>) => {
    if (!fn) return
    setLoading(true)
    try { await fn() } finally { setLoading(false) }
  }
  return (
    <Stack direction="row" spacing={0.5}>
      {onExcel && canExport && (
        <Tooltip title="Download Excel">
          <IconButton aria-label="Download Excel" size="small" disabled={busy || loading} onClick={() => void run(onExcel)}><Download size={17} /></IconButton>
        </Tooltip>
      )}
      {onPdf && canExport && (
        <Tooltip title="Download PDF">
          <IconButton aria-label="Download PDF" size="small" disabled={busy || loading} onClick={() => void run(onPdf)}><FileText size={17} /></IconButton>
        </Tooltip>
      )}
      {onPrint && (
        <Tooltip title="Print">
          <IconButton aria-label="Print" size="small" onClick={onPrint}><Printer size={17} /></IconButton>
        </Tooltip>
      )}
    </Stack>
  )
}

export function RefreshButton({ onRefresh, busy }: { onRefresh: () => void; busy?: boolean }) {
  return (
    <Tooltip title="Refresh">
      <IconButton aria-label="Refresh" size="small" onClick={onRefresh} disabled={busy}><RefreshCw size={17} /></IconButton>
    </Tooltip>
  )
}

export function ErrorAlert({ message }: { message?: string | null }) {
  if (!message) return null
  return <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onClose,
  busy,
}: {
  open: boolean
  title: string
  message: React.ReactNode
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
  onClose: () => void
  busy?: boolean
}) {
  const [reason, setReason] = useState('')
  return (
    <Dialog aria-labelledby="dialog-title-1" open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-1">{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>{message}</Typography>
        <TextField label="Reason (optional)" size="small" fullWidth multiline minRows={2}
          value={reason} onChange={(e) => setReason(e.target.value)} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Back</Button>
        <Button
          variant="contained"
          color={danger ? 'error' : 'primary'}
          disabled={busy}
          onClick={async () => { await onConfirm(); setReason('') }}
        >
          {busy ? 'Processing…' : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function ModeSelect({
  label = 'Payment Mode',
  value,
  options,
  onChange,
}: {
  label?: string
  value: string
  options: string[]
  onChange: (v: string) => void
}) {
  return (
    <TextField select label={label} size="small" value={value} onChange={(e) => onChange(e.target.value)} fullWidth>
      {(options.length ? options : ['CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'CREDIT']).map((m) => (
        <MenuItem key={m} value={m}>{m.replaceAll('_', ' ')}</MenuItem>
      ))}
    </TextField>
  )
}

export function StatusCard({
  label,
  value,
  icon,
  tone,
  onClick,
}: {
  label: string
  value: React.ReactNode
  icon?: React.ReactNode
  delta?: number | null
  tone?: 'warning' | 'error'
  onClick?: () => void
}) {
  const color = tone === 'error' ? 'error.main' : tone === 'warning' ? 'warning.main' : 'text.primary'
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick() } } : undefined}
      sx={{
        p: 2, minHeight: 96, height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 120ms ease, box-shadow 120ms ease',
        '&:hover': onClick ? { borderColor: 'primary.main', boxShadow: 1 } : undefined,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        {icon && <Box sx={{ color: 'text.secondary', display: 'flex', flexShrink: 0 }}>{icon}</Box>}
      </Box>
      <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.5, color, wordBreak: 'break-word' }}>{value}</Typography>
    </Paper>
  )
}
