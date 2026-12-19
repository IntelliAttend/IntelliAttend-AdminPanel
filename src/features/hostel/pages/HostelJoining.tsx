import React from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Typography,
} from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import { useAllocations, useRooms, useSeats } from '../hooks/useHostel'
import {
  useHostelPlanInventory,
  useHostelPlanPurchases,
  useHostelPlans,
  useHostelPlanWrite,
} from '../hooks/useHostelPlans'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import type { HostelPlan } from '../types'

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0)

const HostelJoining: React.FC = () => {
  const [searchParams] = useSearchParams()
  const [allocationId, setAllocationId] = React.useState(searchParams.get('allocation') || '')
  const [selectedPlan, setSelectedPlan] = React.useState<HostelPlan | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const allocations = useAllocations('ACTIVE')
  const seats = useSeats()
  const rooms = useRooms()
  const plans = useHostelPlans()
  const inventory = useHostelPlanInventory()
  const purchases = useHostelPlanPurchases()
  const write = useHostelPlanWrite()

  React.useEffect(() => {
    if (!allocationId && (allocations.data || []).length) {
      setAllocationId(allocations.data![0].id)
    }
  }, [allocationId, allocations.data])

  const activeAllocations = allocations.data || []
  const allocation = activeAllocations.find((row) => row.id === allocationId)
  const existingPurchase = (purchases.data || []).find((row) => row.allocation_id === allocationId)
  const availablePlans = (plans.data || []).filter((plan) => plan.is_active)
  const stockByItem = React.useMemo(() => {
    const map = new Map<string, number>()
    inventory.data?.forEach((row) => map.set(row.item_id, row.quantity_on_hand))
    return map
  }, [inventory.data])

  const seatLabel = (seatId: string) => {
    const seat = seats.data?.find((row) => row.id === seatId)
    if (!seat) return seatId
    const room = rooms.data?.find((row) => row.id === seat.room_id)
    return `${room?.room_number || 'Room'} / ${seat.seat_code}`
  }

  const shortfall = (plan: HostelPlan) =>
    plan.items.filter((line) => (stockByItem.get(line.item_id) ?? 0) < line.quantity)

  const confirmPurchase = async () => {
    if (!allocation || !selectedPlan) return
    if (shortfall(selectedPlan).length) {
      setNotice({ message: 'Selected package items are out of stock', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/purchases', { allocation_id: allocation.id, plan_id: selectedPlan.id })
      setNotice({ message: `${selectedPlan.name} issued to ${allocation.student_id}`, severity: 'success' })
      setSelectedPlan(null)
    } catch (error) {
      setNotice({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
        <ShoppingCart color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Hostel joining package</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Select one package for a student’s hostel joining. Seat allocation and package issue are separate operations.
      </Typography>

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <FormControl fullWidth size="small">
          <InputLabel id="joining-allocation-label">Active hostel admission</InputLabel>
          <Select
            labelId="joining-allocation-label"
            label="Active hostel admission"
            value={allocationId}
            onChange={(event) => {
              setAllocationId(event.target.value)
              setSelectedPlan(null)
            }}
          >
            {activeAllocations.map((row) => (
              <MenuItem key={row.id} value={row.id}>
                {row.student_id} · {seatLabel(row.seat_id)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {activeAllocations.length === 0 && !allocations.isLoading && (
          <Alert severity="info" sx={{ mt: 2 }}>No active admissions. Allocate a seat first in Allocations.</Alert>
        )}
        {existingPurchase && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {existingPurchase.plan_name} already issued for this admission on{' '}
            {new Date(existingPurchase.purchased_at).toLocaleString()}.
          </Alert>
        )}
      </Paper>

      {allocation && !existingPurchase && (
        <Grid container spacing={2}>
          {availablePlans.map((plan) => {
            const missing = shortfall(plan)
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={plan.id}>
                <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box
                    component="img"
                    src={plan.image_url || undefined}
                    alt={plan.name}
                    sx={{ width: '100%', height: 140, objectFit: 'cover', bgcolor: 'grey.100' }}
                  />
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{plan.name}</Typography>
                    <Typography variant="h6" color="primary" sx={{ mt: 0.5 }}>{money(plan.price)}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      {plan.description || 'No description'}
                    </Typography>
                    <Box sx={{ mt: 1.5 }}>
                      {plan.items.map((item) => (
                        <Typography variant="body2" key={item.id}>
                          {item.item_name} × {item.quantity} {item.unit}
                          {(stockByItem.get(item.item_id) ?? 0) < item.quantity && (
                            <Chip size="small" color="error" label="Low stock" sx={{ ml: 1 }} />
                          )}
                        </Typography>
                      ))}
                    </Box>
                  </CardContent>
                  <CardActions>
                    <Button
                      fullWidth
                      variant="contained"
                      disabled={missing.length > 0 || busy}
                      onClick={() => setSelectedPlan(plan)}
                    >
                      {missing.length ? 'Out of stock' : 'Select plan'}
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            )
          })}
        </Grid>
      )}

      {!allocation && (
        <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
          Choose an active admission to compare the four joining packages.
        </Paper>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(selectedPlan)} onClose={() => setSelectedPlan(null)} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-1">Confirm package issue</DialogTitle>
        <DialogContent sx={{ pt: '24px !important', overflowX: 'hidden' }}>
          <Typography variant="body1">{selectedPlan?.name}</Typography>
          <Typography variant="h5" color="primary" sx={{ mt: 1 }}>{money(selectedPlan?.price || 0)}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            This records the package against {allocation?.student_id} and reduces item stock. It does not change the seat allocation.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedPlan(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void confirmPurchase()} disabled={busy}>
            Issue package
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={6000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default HostelJoining
