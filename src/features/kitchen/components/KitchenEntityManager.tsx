import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useKitchenWrite } from '../hooks/useKitchen'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import type { KitchenColumn } from './KitchenUi'

export interface FieldOption {
  value: string | number
  label: string
}

export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'checkbox'
  options?: FieldOption[]
  createOnly?: boolean
  editOnly?: boolean
  required?: boolean
  helper?: string
}

interface KitchenEntityManagerProps<T extends { id: string }> {
  title: string
  rows: T[]
  loading?: boolean
  error?: unknown
  columns: KitchenColumn<T>[]
  fields: FieldDef[]
  /** Path below /api/v1/kitchen, e.g. "/masters/units". */
  path: string
  defaults?: Record<string, unknown>
  canWrite?: boolean
  canEdit?: boolean
  canDelete?: boolean
  onRefresh?: () => void
  emptyText?: string
}

export default function KitchenEntityManager<T extends { id: string }>({
  title,
  rows,
  loading,
  error,
  columns,
  fields,
  path,
  defaults = {},
  canWrite = true,
  canEdit = true,
  canDelete = true,
  onRefresh,
  emptyText = 'No records yet.',
}: KitchenEntityManagerProps<T>) {
  const write = useKitchenWrite()
  const basePath = path.replace(/^\//, '')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<T | null>(null)
  const [form, setForm] = useState<Record<string, unknown>>({})
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const setField = (name: string, value: unknown) => setForm((current) => ({ ...current, [name]: value }))

  const openCreate = () => {
    setEditing(null)
    setForm({ ...defaults })
    setDialogOpen(true)
  }

  const openEdit = (row: T) => {
    setEditing(row)
    setForm({ ...defaults, ...(row as unknown as Record<string, unknown>) })
    setDialogOpen(true)
  }

  const save = async () => {
    const missing = fields.find(
      (field) =>
        field.required &&
        !field.editOnly &&
        (form[field.name] === undefined || form[field.name] === null || form[field.name] === '')
    )
    if (missing) {
      setSnack({ message: `${missing.label} is required`, severity: 'error' })
      return
    }

    const payload: Record<string, unknown> = {}
    fields.forEach((field) => {
      if (editing && field.createOnly) return
      if (!editing && field.editOnly) return
      const raw = form[field.name]
      if (field.type === 'number') {
        if (raw !== '' && raw !== undefined && raw !== null) payload[field.name] = Number(raw)
      } else if (field.type === 'checkbox') {
        payload[field.name] = Boolean(raw)
      } else if (raw !== '' && raw !== undefined && raw !== null) {
        payload[field.name] = raw
      }
    })

    setBusy(true)
    try {
      if (editing) {
        await write('put', `/${basePath}/${editing.id}`, payload)
        setSnack({ message: `${title} updated`, severity: 'success' })
      } else {
        await write('post', `/${basePath}`, payload)
        setSnack({ message: `${title} created`, severity: 'success' })
      }
      setDialogOpen(false)
    } catch (err) {
      setSnack({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (row: T) => {
    if (!window.confirm(`Delete this ${title.toLowerCase()}? This cannot be undone.`)) return
    setBusy(true)
    try {
      await write('delete', `/${basePath}/${row.id}`)
      setSnack({ message: `${title} deleted`, severity: 'success' })
    } catch (err) {
      setSnack({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const showActions = canWrite && (canEdit || canDelete)
  const colSpan = columns.length + (showActions ? 1 : 0)

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, gap: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {onRefresh && (
            <Button size="small" startIcon={<RefreshCw size={14} />} onClick={onRefresh}>
              Refresh
            </Button>
          )}
          {canWrite && (
            <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={openCreate}>
              Add
            </Button>
          )}
        </Box>
      </Box>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell key={column.key} sx={{ fontWeight: 700, whiteSpace: 'nowrap' }} align={column.align}>
                  {column.label}
                </TableCell>
              ))}
              {showActions && <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={colSpan} align="center" sx={{ py: 3 }}>Loading…</TableCell>
              </TableRow>
            )}
            {!loading && Boolean(error) && (
              <TableRow>
                <TableCell colSpan={colSpan} align="center" sx={{ py: 3 }}>
                  <Typography color="error" variant="body2">{apiErrorMessage(error)}</Typography>
                </TableCell>
              </TableRow>
            )}
            {!loading && !error && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={colSpan} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.id} hover>
                {columns.map((column) => (
                  <TableCell key={column.key} align={column.align}>
                    {column.render
                      ? column.render(row)
                      : String((row as unknown as Record<string, unknown>)[column.key] ?? '—')}
                  </TableCell>
                ))}
                {showActions && (
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {canEdit && (
                      <Button size="small" onClick={() => openEdit(row)} disabled={busy}>
                        Edit
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        size="small"
                        color="error"
                        startIcon={<Trash2 size={13} />}
                        onClick={() => remove(row)}
                        disabled={busy}
                      >
                        Delete
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog aria-labelledby="dialog-title-1" open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">{editing ? `Edit ${title.toLowerCase()}` : `Add ${title.toLowerCase()}`}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          {fields.map((field) => {
            if (editing && field.createOnly) return null
            if (!editing && field.editOnly) return null
            const value = form[field.name]
            if (field.type === 'checkbox') {
              return (
                <FormControlLabel
                  key={field.name}
                  control={
                    <Checkbox
                      checked={Boolean(value)}
                      onChange={(event) => setField(field.name, event.target.checked)}
                    />
                  }
                  label={field.label}
                />
              )
            }
            if (field.type === 'select') {
              return (
                <FormControl fullWidth key={field.name} size="small">
                  <InputLabel id={`kitchen-field-${field.name}`}>{field.label}</InputLabel>
                  <Select
                    labelId={`kitchen-field-${field.name}`}
                    label={field.label}
                    value={value === undefined || value === null ? '' : String(value)}
                    onChange={(event) => setField(field.name, event.target.value)}
                  >
                    {(field.options || []).map((option) => (
                      <MenuItem key={String(option.value)} value={String(option.value)}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )
            }
            return (
              <TextField
                key={field.name}
                fullWidth
                size="small"
                type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                label={field.label}
                value={value === undefined || value === null ? '' : String(value)}
                onChange={(event) => setField(field.name, event.target.value)}
                helperText={field.helper}
                InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
              />
            )
          })}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.message}</Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}
