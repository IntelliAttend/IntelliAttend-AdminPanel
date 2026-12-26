import React from 'react'
import {
  Box,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useAvailability, useCategories, useFloors } from '../hooks/useHostel'
import { apiErrorMessage } from '../utils/apiErrorMessage'

const statusColor = (status: string) =>
  status === 'AVAILABLE' ? 'success'
  : status === 'OCCUPIED' ? 'warning'
  : status === 'RESERVED' ? 'secondary'
  : 'error'

const HostelAvailability: React.FC = () => {
  const [categoryId, setCategoryId] = React.useState('')
  const [floorId, setFloorId] = React.useState('')
  const [status, setStatus] = React.useState('')

  const availability = useAvailability({ categoryId, floorId, status })
  const categories = useCategories()
  const floors = useFloors()
  const rows = availability.data || []

  const summary = rows.reduce<Record<string, number>>((acc, row) => {
    acc[row.status] = (acc[row.status] || 0) + 1
    return acc
  }, {})

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Seat availability</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Filter by category, floor and status. Reservations and releases update these figures instantly.
      </Typography>

      <Paper sx={{ p: 2, mb: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="availability-category">Category</InputLabel>
          <Select
            labelId="availability-category"
            label="Category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <MenuItem value="">All categories</MenuItem>
            {(categories.data || []).map((category) => (
              <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="availability-floor">Floor</InputLabel>
          <Select
            labelId="availability-floor"
            label="Floor"
            value={floorId}
            onChange={(event) => setFloorId(event.target.value)}
          >
            <MenuItem value="">All floors</MenuItem>
            {(floors.data || []).map((floor) => (
              <MenuItem key={floor.id} value={floor.id}>Floor {floor.floor_number}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel id="availability-status">Status</InputLabel>
          <Select
            labelId="availability-status"
            label="Status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <MenuItem value="">All statuses</MenuItem>
            {['AVAILABLE', 'OCCUPIED', 'RESERVED', 'BLOCKED'].map((item) => (
              <MenuItem key={item} value={item}>{item}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 'auto' }}>
          {Object.entries(summary).map(([key, value]) => (
            <Chip key={key} size="small" color={statusColor(key)} label={`${key}: ${value}`} />
          ))}
        </Box>
      </Paper>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Hostel</TableCell>
              <TableCell>Block / Floor</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Room</TableCell>
              <TableCell>Seat</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {availability.isLoading && (
              <TableRow><TableCell colSpan={6} align="center">Loading availability…</TableCell></TableRow>
            )}
            {availability.isError && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography color="error" variant="body2">{apiErrorMessage(availability.error)}</Typography>
                </TableCell>
              </TableRow>
            )}
            {!availability.isLoading && !availability.isError && rows.length === 0 && (
              <TableRow><TableCell colSpan={6} align="center">No seats match these filters.</TableCell></TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.seat_id} hover>
                <TableCell>{row.hostel_name}</TableCell>
                <TableCell>Floor {row.floor_number}</TableCell>
                <TableCell>{row.category_name}</TableCell>
                <TableCell>{row.room_number}</TableCell>
                <TableCell>{row.seat_code}</TableCell>
                <TableCell>
                  <Chip size="small" color={statusColor(row.status)} label={row.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}

export default HostelAvailability
