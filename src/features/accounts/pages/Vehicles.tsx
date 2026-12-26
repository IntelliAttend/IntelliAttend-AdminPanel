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
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { Plus, Receipt } from 'lucide-react'
import { useAccountsCapabilities, useCreateVehicle, useVehicles } from '../hooks/useAccounts'
import { AccountsTable, ErrorNote, type Column, PageHeader } from '../components/AccountsUi'
import type { Vehicle } from '../types'

const VEHICLE_TYPES = ['BUS', 'CAR', 'VAN', 'TRUCK', 'BIKE', 'OTHER']
const FUEL_TYPES = ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'OTHER']

const Vehicles: React.FC = () => {
  const navigate = useNavigate()
  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [vehicleForm, setVehicleForm] = useState({
    vehicle_number: '',
    vehicle_name: '',
    vehicle_type: '',
    fuel_type: '',
    driver_name: '',
  })
  const [formError, setFormError] = useState<unknown>(null)

  const vehicles = useVehicles()
  const capabilities = useAccountsCapabilities()
  const createVehicle = useCreateVehicle()

  const columns: Array<Column<Vehicle>> = [
    { key: 'number', header: 'Vehicle no.', render: (row) => <strong>{row.vehicle_number}</strong> },
    { key: 'name', header: 'Name', render: (row) => row.vehicle_name },
    { key: 'type', header: 'Type', render: (row) => row.vehicle_type ?? '—' },
    { key: 'fuel', header: 'Fuel', render: (row) => row.fuel_type ?? '—' },
    { key: 'driver', header: 'Driver', render: (row) => row.driver_name ?? '—' },
    {
      key: 'active',
      header: 'Active',
      render: (row) => (
        <Chip
          size="small"
          variant="outlined"
          color={row.is_active ? 'success' : 'default'}
          label={row.is_active ? 'Active' : 'Inactive'}
        />
      ),
    },
  ]

  const submitVehicle = async () => {
    setFormError(null)
    try {
      await createVehicle.mutateAsync({
        vehicle_number: vehicleForm.vehicle_number.trim(),
        vehicle_name: vehicleForm.vehicle_name.trim(),
        vehicle_type: vehicleForm.vehicle_type || null,
        fuel_type: vehicleForm.fuel_type || null,
        driver_name: vehicleForm.driver_name.trim() || null,
      })
      setVehicleForm({ vehicle_number: '', vehicle_name: '', vehicle_type: '', fuel_type: '', driver_name: '' })
      setVehicleOpen(false)
    } catch (error) {
      setFormError(error)
    }
  }

  return (
    <Box>
      <PageHeader
        title="Vehicles"
        subtitle="Manage the vehicle master. Expenses are recorded as voucher-backed entries with a full ledger trail."
        actions={
          <>
            <Button
              size="small"
              variant="outlined"
              startIcon={<Receipt size={15} />}
              onClick={() => navigate('/dashboard/accounts/vehicle-expenses')}
            >
              Vehicle Expenses
            </Button>
            {capabilities.canManageVehicleExpense && (
              <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setVehicleOpen(true)}>
                Add vehicle
              </Button>
            )}
          </>
        }
      />
      <ErrorNote error={vehicles.error ?? formError} />

      <AccountsTable
        columns={columns}
        rows={vehicles.data ?? []}
        rowKey={(row) => row.id}
        empty="No vehicles registered."
      />

      <Dialog aria-labelledby="dialog-title-1" open={vehicleOpen} onClose={() => setVehicleOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Add vehicle</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField
            label="Vehicle number"
            value={vehicleForm.vehicle_number}
            onChange={(event) => setVehicleForm({ ...vehicleForm, vehicle_number: event.target.value })}
            required
          />
          <TextField
            label="Vehicle name"
            value={vehicleForm.vehicle_name}
            onChange={(event) => setVehicleForm({ ...vehicleForm, vehicle_name: event.target.value })}
            required
          />
          <TextField
            select
            label="Vehicle type"
            value={vehicleForm.vehicle_type}
            onChange={(event) => setVehicleForm({ ...vehicleForm, vehicle_type: event.target.value })}
          >
            <MenuItem value="">Unspecified</MenuItem>
            {VEHICLE_TYPES.map((type) => (
              <MenuItem key={type} value={type}>
                {type}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Fuel type"
            value={vehicleForm.fuel_type}
            onChange={(event) => setVehicleForm({ ...vehicleForm, fuel_type: event.target.value })}
          >
            <MenuItem value="">Unspecified</MenuItem>
            {FUEL_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
          </TextField>
          <TextField
            label="Driver name"
            value={vehicleForm.driver_name}
            onChange={(event) => setVehicleForm({ ...vehicleForm, driver_name: event.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVehicleOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={createVehicle.isPending} onClick={() => void submitVehicle()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Typography variant="caption" color="text.secondary">
        Vehicle type, driver and number are searchable on the Vehicle Expense Entry screen.
      </Typography>
    </Box>
  )
}

export default Vehicles
