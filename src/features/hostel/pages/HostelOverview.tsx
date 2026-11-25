import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { ArrowRight, BedDouble } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import { useAvailability, useDashboard } from '../hooks/useHostel'

const STAT_CARDS = [
  { key: 'blocks', label: 'Blocks', color: '#00695c' },
  { key: 'rooms', label: 'Rooms', color: '#3949ab' },
  { key: 'total', label: 'Total seats', color: '#1976d2' },
  { key: 'available', label: 'Available', color: '#2e7d32' },
  { key: 'occupied', label: 'Occupied', color: '#ed6c02' },
  { key: 'reserved', label: 'Reserved', color: '#9c27b0' },
  { key: 'blocked', label: 'Blocked', color: '#d32f2f' },
] as const

const statusColor = (status: string) =>
  status === 'AVAILABLE' ? 'success'
  : status === 'OCCUPIED' ? 'warning'
  : status === 'RESERVED' ? 'secondary'
  : 'error'

const HostelOverview: React.FC = () => {
  const navigate = useNavigate()
  const hostelId = useAuthStore((state) => state.hostelId)
  const persona = useAuthStore((state) => state.persona)
  const dashboard = useDashboard()
  const availability = useAvailability({})

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <BedDouble color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Hostel seat inventory</Typography>
        <Chip size="small" label={persona || 'warden'} color="primary" />
        <Chip size="small" variant="outlined" label={hostelId || 'all hostels'} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Live occupancy and seat availability for your assigned hostel. All figures come from the
        Hostel API.
      </Typography>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(4, 1fr)', lg: 'repeat(7, 1fr)' }, mb: 3 }}>
        {STAT_CARDS.map((card) => (
          <Card key={card.key} variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">{card.label}</Typography>
              <Typography variant="h4" sx={{ fontWeight: 700, color: card.color }}>
                {dashboard.isLoading ? '…' : (dashboard.data?.[card.key] ?? 0)}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Paper sx={{ p: 2.5, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Occupancy</Typography>
          <Typography variant="h6" color="primary">
            {dashboard.data?.occupancy_pct?.toFixed(1) ?? '0.0'}%
          </Typography>
        </Box>
        <LinearProgress
          variant="determinate"
          value={Math.min(100, dashboard.data?.occupancy_pct ?? 0)}
          sx={{ height: 10, borderRadius: 5 }}
        />
      </Paper>

      <Paper sx={{ p: 2.5, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Seat snapshot</Typography>
          <Button size="small" endIcon={<ArrowRight size={14} />} onClick={() => navigate('/dashboard/hostel/availability')}>
            Full availability
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Room</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Floor</TableCell>
                <TableCell>Seat</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(availability.data || []).slice(0, 8).map((seat) => (
                <TableRow key={seat.seat_id} hover>
                  <TableCell>{seat.room_number}</TableCell>
                  <TableCell>{seat.category_name}</TableCell>
                  <TableCell>Floor {seat.floor_number}</TableCell>
                  <TableCell>{seat.seat_code}</TableCell>
                  <TableCell>
                    <Chip size="small" color={statusColor(seat.status)} label={seat.status} />
                  </TableCell>
                </TableRow>
              ))}
              {!availability.isLoading && (availability.data || []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center">No seats found.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={() => navigate('/dashboard/hostel/allocations')}>
          Manage allocations
        </Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/hostel/availability')}>
          View availability
        </Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/hostel/masters')}>
          Configure rooms & seats
        </Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/hostel/masters?tab=plans')}>
          Configure joining plans
        </Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/hostel/attendance')}>
          Daily attendance
        </Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/hostel/guests')}>
          Guest beds
        </Button>
      </Box>
    </Box>
  )
}

export default HostelOverview
