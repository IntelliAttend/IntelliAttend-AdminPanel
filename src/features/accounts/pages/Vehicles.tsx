import React, { useState } from 'react'
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, Tab, Tabs, TextField, Typography } from '@mui/material'
import { Plus } from 'lucide-react'
import {
  useAccountsCapabilities,
  useCreateVehicle,
  useCreateVehicleExpense,
  useApproveVehicleExpense,
  useVehicleExpenses,
  useVehicles,
} from '../hooks/useAccounts'
import { AccountsTable, ErrorNote, type Column, PageHeader, StatusChip } from '../components/AccountsUi'
import { money } from '../utils/format'
import type { Vehicle, VehicleExpense } from '../types'

const EXPENSE_CATEGORIES = ['FUEL', 'MAINTENANCE', 'REPAIRS', 'INSURANCE', 'VEHICLE_TAX', 'OTHER']
const today = new Date().toISOString().slice(0, 10)

const Vehicles: React.FC = () => {
  const [tab, setTab] = useState(0)
  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [vehicleForm, setVehicleForm] = useState({ vehicle_number: '', vehicle_name: '', driver_name: '' })
  const [expenseForm, setExpenseForm] = useState({ vehicle_id: '', expense_date: today, driver_name: '', category: 'FUEL', amount: '0', payment_mode: 'CASH', description: '' })
  const [formError, setFormError] = useState<unknown>(null)

  const vehicles = useVehicles()
  const expenses = useVehicleExpenses()
  const capabilities = useAccountsCapabilities()
  const createVehicle = useCreateVehicle()
  const createExpense = useCreateVehicleExpense()
  const approveExpense = useApproveVehicleExpense()

  const vehicleColumns: Array<Column<Vehicle>> = [
    { key: 'number', header: 'Vehicle no.', render: (row) => <strong>{row.vehicle_number}</strong> },
    { key: 'name', header: 'Name', render: (row) => row.vehicle_name },
    { key: 'driver', header: 'Driver', render: (row) => row.driver_name ?? '—' },
    { key: 'active', header: 'Active', render: (row) => <Chip size="small" variant="outlined" color={row.is_active ? 'success' : 'default'} label={row.is_active ? 'Active' : 'Inactive'} /> },
  ]
  const expenseColumns: Array<Column<VehicleExpense>> = [
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'vehicle', header: 'Vehicle', render: (row) => row.vehicle_number },
    { key: 'category', header: 'Category', render: (row) => row.category.replaceAll('_', ' ') },
    { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'approve', header: '', align: 'right',
      render: (row) => row.status === 'PENDING' && capabilities.canApproveVehicleExpense ? (
        <Button size="small" disabled={approveExpense.isPending} onClick={() => void run(() => approveExpense.mutateAsync(row.id))}>Approve</Button>
      ) : null,
    },
  ]

  const run = async (action: () => Promise<unknown>) => {
    setFormError(null)
    try { await action() } catch (error) { setFormError(error) }
  }

  const submitVehicle = async () => {
    await run(async () => {
      await createVehicle.mutateAsync(vehicleForm)
      setVehicleForm({ vehicle_number: '', vehicle_name: '', driver_name: '' })
      setVehicleOpen(false)
    })
  }

  const submitExpense = async () => {
    await run(async () => {
      await createExpense.mutateAsync({
        vehicle_id: expenseForm.vehicle_id,
        expense_date: expenseForm.expense_date,
        driver_name: expenseForm.driver_name || null,
        category: expenseForm.category,
        amount: Number(expenseForm.amount || 0),
        payment_mode: expenseForm.payment_mode,
        description: expenseForm.description || null,
      })
      setExpenseForm({ ...expenseForm, amount: '0', description: '', driver_name: '' })
      setExpenseOpen(false)
    })
  }

  return (
    <Box>
      <PageHeader
        title="Vehicles & Expenses"
        subtitle="Vehicle master and operating expenses awaiting approval."
        actions={capabilities.canManageVehicleExpense ? (
          <>
            <Button size="small" variant="outlined" startIcon={<Plus size={15} />} onClick={() => setVehicleOpen(true)}>Add vehicle</Button>
            <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setExpenseOpen(true)}>Record expense</Button>
          </>
        ) : undefined}
      />
      <ErrorNote error={vehicles.error ?? expenses.error ?? formError} />

      <Paper variant="outlined">
        <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tab label={`Vehicles (${vehicles.data?.length ?? 0})`} />
          <Tab label={`Expenses (${expenses.data?.length ?? 0})`} />
        </Tabs>
        <Box sx={{ p: 2 }}>
          {tab === 0 ? (
            <AccountsTable columns={vehicleColumns} rows={vehicles.data ?? []} rowKey={(row) => row.id} empty="No vehicles registered." />
          ) : (
            <AccountsTable columns={expenseColumns} rows={expenses.data ?? []} rowKey={(row) => row.id} empty="No vehicle expenses recorded." />
          )}
        </Box>
      </Paper>

      <Dialog open={vehicleOpen} onClose={() => setVehicleOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add vehicle</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField label="Vehicle number" value={vehicleForm.vehicle_number} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_number: e.target.value })} required />
          <TextField label="Vehicle name" value={vehicleForm.vehicle_name} onChange={(e) => setVehicleForm({ ...vehicleForm, vehicle_name: e.target.value })} required />
          <TextField label="Driver name" value={vehicleForm.driver_name} onChange={(e) => setVehicleForm({ ...vehicleForm, driver_name: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVehicleOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={createVehicle.isPending} onClick={() => void submitVehicle()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={expenseOpen} onClose={() => setExpenseOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Record vehicle expense</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField select label="Vehicle" value={expenseForm.vehicle_id} onChange={(e) => setExpenseForm({ ...expenseForm, vehicle_id: e.target.value })} required>
            {(vehicles.data ?? []).map((vehicle) => <MenuItem key={vehicle.id} value={vehicle.id}>{vehicle.vehicle_number} — {vehicle.vehicle_name}</MenuItem>)}
          </TextField>
          <TextField type="date" label="Expense date" InputLabelProps={{ shrink: true }} value={expenseForm.expense_date} onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })} />
          <TextField select label="Category" value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}>
            {EXPENSE_CATEGORIES.map((category) => <MenuItem key={category} value={category}>{category.replaceAll('_', ' ')}</MenuItem>)}
          </TextField>
          <TextField type="number" label="Amount" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} required />
          <TextField label="Driver name" value={expenseForm.driver_name} onChange={(e) => setExpenseForm({ ...expenseForm, driver_name: e.target.value })} />
          <TextField select label="Payment mode" value={expenseForm.payment_mode} onChange={(e) => setExpenseForm({ ...expenseForm, payment_mode: e.target.value })}>
            {['CASH', 'BANK', 'UPI', 'CHEQUE'].map((mode) => <MenuItem key={mode} value={mode}>{mode}</MenuItem>)}
          </TextField>
          <TextField label="Description" value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} multiline minRows={2} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExpenseOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={createExpense.isPending} onClick={() => void submitExpense()}>Save expense</Button>
        </DialogActions>
      </Dialog>

      <Typography variant="caption" color="text.secondary">Amounts are validated and stored as typed decimal money on the server.</Typography>
    </Box>
  )
}

export default Vehicles
