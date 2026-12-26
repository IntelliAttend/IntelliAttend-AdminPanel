import { useState } from 'react'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { studentExpensesApi } from '../api'
import { useSeCapabilities, useSeConfig, useSeMutation } from '../hooks/useStudentExpenses'
import type { ExpenseCategory } from '../types'
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingState,
  RefreshButton,
} from '../components/SeUi'
import {
  PageHeader,
} from '@features/accounts/components/AccountsUi'
import { errorMessage, TABLE_HEAD_SX } from '../utils/format'


const KINDS = ['DEPOSIT', 'CAFETERIA', 'HOSTEL', 'MESS', 'PAYBACK', 'OTHER'] as const

export default function CategoriesPage() {
  const caps = useSeCapabilities()
  const { data, isLoading, isFetching, error, refetch } = useSeConfig()
  const [kindFilter, setKindFilter] = useState('')
  const [editing, setEditing] = useState<ExpenseCategory | null | 'new'>(null)
  const [deleteRow, setDeleteRow] = useState<ExpenseCategory | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const deleteMut = useSeMutation(async (id: string) => studentExpensesApi.deleteCategory(id))

  const rows = (data?.categories ?? []).filter((c) => !kindFilter || c.kind === kindFilter)

  const doDelete = async () => {
    if (!deleteRow) return
    setActionError(null)
    try {
      await deleteMut.mutateAsync(deleteRow.id)
      setDeleteRow(null)
    } catch (e) {
      setActionError(errorMessage(e))
      setDeleteRow(null)
    }
  }

  return (
    <Box>
      <PageHeader
        title="Expense Categories"
        subtitle="Deposit, cafeteria, hostel, mess and payback categories"
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <RefreshButton onRefresh={() => void refetch()} busy={isFetching} />
            {caps.canManage && (
              <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEditing('new')}>New Category</Button>
            )}
          </Stack>
        }
      />
      <ErrorAlert message={actionError ?? (error ? errorMessage(error) : null)} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <TextField select label="Kind" size="small" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="">All Kinds</MenuItem>
          {KINDS.map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
        </TextField>
      </Paper>
      {isLoading ? <LoadingState /> : rows.length === 0 ? (
        <EmptyState message="No categories found." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Kind</TableCell>
                  <TableCell>Code</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Refundable</TableCell>
                  <TableCell>Active</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id} hover>
                    <TableCell><Chip size="small" label={c.kind} variant="outlined" /></TableCell>
                    <TableCell>{c.code}</TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell>{c.is_refundable ? 'Yes' : 'No'}</TableCell>
                    <TableCell>{c.is_active === false ? 'No' : 'Yes'}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.25}>
                        {caps.canManage && <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => setEditing(c)}><Pencil size={15} /></IconButton></Tooltip>}
                        {caps.canManage && <Tooltip title="Delete"><IconButton aria-label="Delete" size="small" color="error" onClick={() => setDeleteRow(c)}><Trash2 size={15} /></IconButton></Tooltip>}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {editing && (
        <CategoryDialog
          category={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleteRow)}
        title="Delete Category"
        message={deleteRow ? <>Delete category <strong>{deleteRow.name}</strong> ({deleteRow.code})? Categories in use cannot be deleted.</> : null}
        confirmLabel="Delete"
        danger
        busy={deleteMut.isPending}
        onConfirm={doDelete}
        onClose={() => setDeleteRow(null)}
      />
    </Box>
  )
}

function CategoryDialog({ category, onClose }: { category: ExpenseCategory | null; onClose: () => void }) {
  const isNew = !category
  const [kind, setKind] = useState(category?.kind ?? 'DEPOSIT')
  const [code, setCode] = useState(category?.code ?? '')
  const [name, setName] = useState(category?.name ?? '')
  const [isRefundable, setIsRefundable] = useState(Boolean(category?.is_refundable))
  const [isActive, setIsActive] = useState(category?.is_active !== false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const createMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.createCategory(body))
  const updateMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.updateCategory(category?.id ?? '', body))

  const save = async () => {
    setError(null)
    if (isNew && (!code.trim() || !name.trim())) { setError('Code and name are required.'); return }
    if (!isNew && !name.trim()) { setError('Name is required.'); return }
    setSaving(true)
    try {
      if (isNew) {
        await createMut.mutateAsync({ kind, code: code.trim(), name: name.trim(), is_refundable: isRefundable, is_active: isActive })
      } else {
        await updateMut.mutateAsync({ name: name.trim(), is_refundable: isRefundable, is_active: isActive })
      }
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog aria-labelledby="dialog-title-1" open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-1">{isNew ? 'New Category' : `Edit ${category?.name}`}</DialogTitle>
      <DialogContent>
        <ErrorAlert message={error} />
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField select label="Kind" size="small" fullWidth value={kind} onChange={(e) => setKind(e.target.value)} disabled={!isNew}>
              {KINDS.map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField label="Code" size="small" fullWidth value={code} onChange={(e) => setCode(e.target.value)} disabled={!isNew} placeholder="e.g. HOSTEL_DEPOSIT" />
          </Grid>
          <Grid size={{xs: 12}}>
            <TextField label="Name" size="small" fullWidth value={name} onChange={(e) => setName(e.target.value)} />
          </Grid>
          <Grid size={{xs: 6}}>
            <FormControlLabel control={<Switch checked={isRefundable} onChange={(e) => setIsRefundable(e.target.checked)} />} label="Refundable" />
          </Grid>
          <Grid size={{xs: 6}}>
            <FormControlLabel control={<Switch checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />} label="Active" />
          </Grid>
        </Grid>
        <Typography variant="caption" color="text.secondary">
          Code and kind cannot be changed after creation; deposits snapshot the category name at posting time.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
  )
}
