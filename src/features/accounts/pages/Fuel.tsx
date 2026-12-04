import React, { useState } from 'react'
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, TextField, Typography,
} from '@mui/material'
import { Plus } from 'lucide-react'
import {
  useAccountsCapabilities,
  useApproveFuelEntry,
  useCreateFuelEntry,
  useFuelEntries,
  useVehicles,
} from '../hooks/useAccounts'
import { AccountsTable, ErrorNote, type Column, PageHeader, StatusChip } from '../components/AccountsUi'
import { money } from '../utils/format'
import type { FuelEntry } from '../types'

const today = new Date().toISOString().slice(0, 10)

const Fuel: React.FC = () => {
  const [vehicleNumber, setVehicleNumber] = useState('')
  const [open, setOpen] = useState(false)
  const [formError, setFormError] = useState<unknown>(null)
  const [form, setForm] = useState({
    entry_date: today, vehicle_id: '', fuel_type: 'PETROL', fuel_station: '',
    quantity_litres: '0', rate_per_litre: '0', odometer_reading: '',
    driver_name: '', payment_mode: 'CASH', remarks: '',
  })

  const vehicles = useVehicles()
  const entries = useFuelEntries(vehicleNumber || undefined)
  const capabilities = useAccountsCapabilities()
  const create = useCreateFuelEntry()
  const approve = useApproveFuelEntry()

  const computedTotal = Number(form.quantity_litres || 0) * Number(form.rate_per_litre || 0)

  const columns: Array<Column<FuelEntry>> = [
    { key: 'no', header: 'Entry no.', render: (row) => <strong>{row.entry_no}</strong> },
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'vehicle', header: 'Vehicle', render: (row) => row.vehicle_number },
    { key: 'type', header: 'Fuel', render: (row) => row.fuel_type },
    { key: 'qty', header: 'Litres', align: 'right', render: (row) => row.quantity_litres },
    { key: 'rate', header: 'Rate', align: 'right', render: (row) => money(row.rate_per_litre) },
    { key: 'total', header: 'Total', align: 'right', render: (row) => money(row.total_amount) },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'approve', header: '', align: 'right',
      render: (row) => row.status === 'PENDING' && capabilities.canApproveFuel ? (
        <Button size="small" disabled={approve.isPending} onClick={() => void run(() => approve.mutateAsync(row.id))}>Approve</Button>
      ) : null,
    },
  ]

  const run = async (action: () => Promise<unknown>) => {
    setFormError(null)
    try { await action() } catch (error) { setFormError(error) }
  }

  const submit = async () => {
    await run(async () => {
      await create.mutateAsync({
        entry_date: form.entry_date,
        vehicle_id: form.vehicle_id,
        fuel_type: form.fuel_type,
        fuel_station: form.fuel_station,
        quantity_litres: Number(form.quantity_litres || 0),
        rate_per_litre: Number(form.rate_per_litre || 0),
        odometer_reading: form.odometer_reading ? Number(form.odometer_reading) : null,
        driver_name: form.driver_name || null,
        payment_mode: form.payment_mode,
        remarks: form.remarks || null,
      })
      setForm({ ...form, quantity_litres: '0', rate_per_litre: '0', fuel_station: '', remarks: '' })
      setOpen(false)
    })
  }

  return (
    <Box>
      <PageHeader
        title="Fuel Register"
        subtitle="Fuel issues by vehicle. Total amount is recomputed and validated by the backend."
        actions={capabilities.canManageFuel ? (
          <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setOpen(true)}>Add fuel entry</Button>
        ) : undefined}
      />
      <ErrorNote error={vehicles.error ?? entries.error ?? formError} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <TextField
          select size="small" label="Filter by vehicle" value={vehicleNumber}
          onChange={(e) => setVehicleNumber(e.target.value)} sx={{ minWidth: 220 }}
        >
          <MenuItem value="">All vehicles</MenuItem>
          {(vehicles.data ?? []).map((vehicle) => (
            <MenuItem key={vehicle.id} value={vehicle.vehicle_number}>{vehicle.vehicle_number} — {vehicle.vehicle_name}</MenuItem>
          ))}
        </TextField>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <AccountsTable columns={columns} rows={entries.data ?? []} rowKey={(row) => row.id} empty="No fuel entries recorded." />
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add fuel entry</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField type="date" label="Entry date" InputLabelProps={{ shrink: true }} value={form.entry_date} onChange={(e) => setForm({ ...form, entry_date: e.target.value })} />
          <TextField select label="Vehicle" value={form.vehicle_id} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} required>
            {(vehicles.data ?? []).map((vehicle) => <MenuItem key={vehicle.id} value={vehicle.id}>{vehicle.vehicle_number} — {vehicle.vehicle_name}</MenuItem>)}
          </TextField>
          <TextField select label="Fuel type" value={form.fuel_type} onChange={(e) => setForm({ ...form, fuel_type: e.target.value })}>
            {['PETROL', 'DIESEL', 'CNG', 'ELECTRIC'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
          </TextField>
          <TextField label="Fuel station" value={form.fuel_station} onChange={(e) => setForm({ ...form, fuel_station: e.target.value })} required />
          <TextField type="number" label="Quantity (litres)" value={form.quantity_litres} onChange={(e) => setForm({ ...form, quantity_litres: e.target.value })} required />
          <TextField type="number" label="Rate per litre" value={form.rate_per_litre} onChange={(e) => setForm({ ...form, rate_per_litre: e.target.value })} required />
          <TextField label="Total (server validated)" value={money(computedTotal)} InputProps={{ readOnly: true }} />
          <TextField type="number" label="Odometer reading" value={form.odometer_reading} onChange={(e) => setForm({ ...form, odometer_reading: e.target.value })} />
          <TextField label="Driver name" value={form.driver_name} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} />
          <TextField select label="Payment mode" value={form.payment_mode} onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}>
            {['CASH', 'BANK', 'UPI', 'CHEQUE'].map((mode) => <MenuItem key={mode} value={mode}>{mode}</MenuItem>)}
          </TextField>
          <TextField label="Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} multiline minRows={2} />
          <Typography variant="caption" color="text.secondary">The total amount is recalculated by the backend from quantity and rate.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={create.isPending} onClick={() => void submit()}>Save entry</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default Fuel
