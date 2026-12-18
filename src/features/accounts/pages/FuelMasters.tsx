import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { ArrowLeft, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import {
  useAccountsCapabilities,
  useCreateFuelMaster,
  useDeleteFuelMaster,
  useFuelMasters,
  useToggleFuelMaster,
  useUpdateFuelMaster,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader, StatusChip } from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import type { FuelMasterRow } from '../types'

const errorMessage = (error: unknown): string => {
  const err = error as {
    response?: { status?: number; data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail.replaceAll('_', ' ')
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code.replaceAll('_', ' ')
  if (err.response?.status === 409) return 'This change conflicts with existing data. Refresh and try again.'
  return err.message ?? 'Something went wrong.'
}

const SECTION_LABELS: Record<string, string> = {
  TYPE: 'Fuel Types',
  STATION: 'Fuel Stations',
  CATEGORY: 'Fuel Categories',
}

interface MasterSectionProps {
  kind: string
  rows: FuelMasterRow[]
  canManage: boolean
  onAdd: () => void
  onEdit: (row: FuelMasterRow) => void
  onToggle: (row: FuelMasterRow) => void
  onDelete: (row: FuelMasterRow) => void
}

const MasterSection: React.FC<MasterSectionProps> = ({
  kind, rows, canManage, onAdd, onEdit, onToggle, onDelete,
}) => (
  <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
      <Typography variant="subtitle1" fontWeight={700}>{SECTION_LABELS[kind]}</Typography>
      {canManage && (
        <Button size="small" startIcon={<Plus size={14} />} onClick={onAdd}>Add</Button>
      )}
    </Stack>
    {rows.length === 0 ? (
      <Typography variant="body2" color="text.secondary">
        No {SECTION_LABELS[kind].toLowerCase()} configured yet.
      </Typography>
    ) : (
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Value</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} hover>
              <TableCell>{row.value}</TableCell>
              <TableCell><StatusChip status={row.is_active ? 'APPROVED' : 'CANCELLED'} /></TableCell>
              <TableCell align="right">
                {canManage && (
                  <>
                    <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => onEdit(row)}><Pencil size={14} /></IconButton></Tooltip>
                    <Tooltip title={row.is_active ? 'Deactivate' : 'Activate'}><IconButton size="small" onClick={() => onToggle(row)}><Power size={14} /></IconButton></Tooltip>
                    <Tooltip title="Delete"><IconButton aria-label="Delete" size="small" color="error" onClick={() => onDelete(row)}><Trash2 size={14} /></IconButton></Tooltip>
                  </>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )}
  </Paper>
)

const FuelMasters: React.FC = () => {
  const navigate = useNavigate()
  const caps = useAccountsCapabilities()
  const masters = useFuelMasters()
  const create = useCreateFuelMaster()
  const update = useUpdateFuelMaster()
  const toggle = useToggleFuelMaster()
  const remove = useDeleteFuelMaster()
  const [dialog, setDialog] = useState<{ kind: string; row: FuelMasterRow | null } | null>(null)
  const [value, setValue] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [deleteTarget, setDeleteTarget] = useState<FuelMasterRow | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const canManage = caps.canManageFuel
  const data = masters.data

  const openAdd = (kind: string) => {
    setDialog({ kind, row: null })
    setValue('')
    setSortOrder('0')
  }
  const openEdit = (kind: string, row: FuelMasterRow) => {
    setDialog({ kind, row })
    setValue(row.value)
    setSortOrder(String(row.sort_order))
  }

  const submit = async () => {
    if (!dialog) return
    if (!value.trim()) {
      setSnack({ severity: 'warning', message: 'Enter a value.' })
      return
    }
    try {
      if (dialog.row) {
        await update.mutateAsync({
          id: dialog.row.id,
          body: { value: value.trim(), sort_order: Number(sortOrder) || 0 },
        })
      } else {
        await create.mutateAsync({
          kind: dialog.kind,
          value: value.trim(),
          sort_order: Number(sortOrder) || 0,
        })
      }
      setDialog(null)
      setSnack({ severity: 'success', message: 'Fuel master saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onToggle = async (row: FuelMasterRow) => {
    try {
      const result = await toggle.mutateAsync(row.id)
      setSnack({ severity: 'success', message: `"${row.value}" ${result.is_active ? 'activated' : 'deactivated'}.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onDelete = async () => {
    if (!deleteTarget) return
    try {
      await remove.mutateAsync(deleteTarget.id)
      setDeleteTarget(null)
      setSnack({ severity: 'success', message: `"${deleteTarget.value}" deleted.` })
    } catch (error) {
      setDeleteTarget(null)
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  return (
    <Box>
      <PageHeader
        title="Fuel Masters"
        subtitle="Configurable fuel types, stations and categories. Payment modes live in Accounts Settings; rates come from posted entries."
        actions={(
          <Button size="small" variant="outlined" startIcon={<ArrowLeft size={15} />} onClick={() => navigate('/dashboard/accounts/fuel-management/manage-fuel')}>
            Manage Fuel
          </Button>
        )}
      />
      <ErrorNote error={masters.error} />

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(3, 1fr)' }, gap: 2, mb: 2 }}>
        {(['TYPE', 'STATION', 'CATEGORY'] as const).map((kind) => (
          <MasterSection
            key={kind}
            kind={kind}
            rows={data?.[kind === 'TYPE' ? 'types' : kind === 'STATION' ? 'stations' : 'categories'] ?? []}
            canManage={canManage}
            onAdd={() => openAdd(kind)}
            onEdit={(row) => openEdit(kind, row)}
            onToggle={(row) => void onToggle(row)}
            onDelete={(row) => setDeleteTarget(row)}
          />
        ))}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>Fuel Rates (derived)</Typography>
          <Typography variant="caption" color="text.secondary">
            Average rate per litre from posted fuel entries. Rates are never re-entered here.
          </Typography>
          <Table size="small" sx={{ mt: 1 }}>
            <TableHead>
              <TableRow>
                <TableCell>Fuel Type</TableCell>
                <TableCell>Last Entry</TableCell>
                <TableCell align="right">Entries</TableCell>
                <TableCell align="right">Avg Rate / L</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data?.rates ?? []).length === 0 ? (
                <TableRow><TableCell colSpan={4}><Typography variant="body2" color="text.secondary">No fuel entries yet.</Typography></TableCell></TableRow>
              ) : data?.rates.map((row) => (
                <TableRow key={row.fuel_type}>
                  <TableCell>{row.fuel_type}</TableCell>
                  <TableCell>{shortDate(row.last_date)}</TableCell>
                  <TableCell align="right">{row.entries}</TableCell>
                  <TableCell align="right">{money(row.avg_rate)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>

        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography variant="subtitle1" fontWeight={700} gutterBottom>Payment Modes</Typography>
          <Typography variant="caption" color="text.secondary">
            Shared with the Accounts voucher engine; edit them in Accounts Settings.
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.5, mb: 2 }}>
            {(data?.payment_modes ?? []).map((mode) => (
              <Chip key={mode} label={mode.replaceAll('_', ' ')} size="small" variant="outlined" />
            ))}
          </Stack>
          <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/accounts/settings')}>
            Accounts Settings
          </Button>

          <Typography variant="subtitle1" fontWeight={700} sx={{ mt: 3 }} gutterBottom>Vehicle Fuel Types</Typography>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            {(data?.vehicle_fuel_types ?? []).length === 0 ? (
              <Typography variant="body2" color="text.secondary">No fuel types recorded on vehicles.</Typography>
            ) : data?.vehicle_fuel_types.map((type) => (
              <Chip key={type} label={type} size="small" color="primary" variant="outlined" />
            ))}
          </Stack>
        </Paper>
      </Box>

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(dialog)} onClose={() => setDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-1">{dialog?.row ? 'Edit' : 'Add'} {dialog ? SECTION_LABELS[dialog.kind] : ''}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Value" value={value} onChange={(event) => setValue(event.target.value)} required autoFocus />
            <TextField label="Sort order" type="number" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" disabled={create.isPending || update.isPending} onClick={() => void submit()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-2">Delete "{deleteTarget?.value}"?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Values already used by a fuel entry cannot be deleted - deactivate them instead.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => void onDelete()}>Delete</Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default FuelMasters
