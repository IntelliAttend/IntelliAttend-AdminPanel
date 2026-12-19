import React from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Paper,
  Snackbar,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Plus, Package } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import {
  useHostelPlanInventory,
  useHostelPlanInventoryReport,
  useHostelPlanItems,
  useHostelPlanPurchases,
  useHostelPlanReport,
  useHostelPlanWrite,
  useHostelPlans,
  useUploadPlanImage,
} from '../hooks/useHostelPlans'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import type { HostelItem, HostelPlan } from '../types'

type Notice = { message: string; severity: 'success' | 'error' } | null

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0)

interface HostelPlansProps {
  /** Embedded inside Hostel Masters: hide the page title and use compact spacing. */
  embedded?: boolean
}

const HostelPlans: React.FC<HostelPlansProps> = ({ embedded = false }) => {
  const [tab, setTab] = React.useState(0)
  const [notice, setNotice] = React.useState<Notice>(null)
  const [busy, setBusy] = React.useState(false)
  const hostelId = useAuthStore((state) => state.hostelId)

  const plans = useHostelPlans()
  const items = useHostelPlanItems()
  const inventory = useHostelPlanInventory()
  const purchases = useHostelPlanPurchases()
  const report = useHostelPlanReport()
  const inventoryReport = useHostelPlanInventoryReport()
  const write = useHostelPlanWrite()
  const uploadImage = useUploadPlanImage()

  const [planDialog, setPlanDialog] = React.useState<{ open: boolean; plan: HostelPlan | null }>({ open: false, plan: null })
  const [planForm, setPlanForm] = React.useState({ name: '', code: '', description: '', price: '0', sort_order: '0' })
  const [itemDialog, setItemDialog] = React.useState<{ open: boolean; item: HostelItem | null }>({ open: false, item: null })
  const [itemForm, setItemForm] = React.useState({ name: '', code: '', category: 'ESSENTIAL', unit: 'PIECE', description: '' })
  const [stockDialog, setStockDialog] = React.useState<{ open: boolean; itemId: string; name: string }>({ open: false, itemId: '', name: '' })
  const [stockForm, setStockForm] = React.useState({ quantity_on_hand: '0', reorder_level: '0' })
  const [itemsPlan, setItemsPlan] = React.useState<HostelPlan | null>(null)
  const [itemSelection, setItemSelection] = React.useState('')
  const [itemQuantity, setItemQuantity] = React.useState('1')

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    try {
      await action()
      setNotice({ message: success, severity: 'success' })
      return true
    } catch (error) {
      setNotice({ message: apiErrorMessage(error), severity: 'error' })
      return false
    } finally {
      setBusy(false)
    }
  }

  const openPlanDialog = (plan: HostelPlan | null) => {
    setPlanForm({
      name: plan?.name || '',
      code: plan?.code || '',
      description: plan?.description || '',
      price: String(plan?.price ?? 0),
      sort_order: String(plan?.sort_order ?? 0),
    })
    setPlanDialog({ open: true, plan })
  }

  const savePlan = async () => {
    if (!planForm.name.trim() || (!planDialog.plan && !planForm.code.trim())) {
      setNotice({ message: 'Plan name and code are required', severity: 'error' })
      return
    }
    const payload = {
      name: planForm.name.trim(),
      description: planForm.description || null,
      price: Number(planForm.price),
      sort_order: Number(planForm.sort_order),
      ...(planDialog.plan ? {} : { hostel_id: hostelId || '', code: planForm.code.trim() }),
    }
    const ok = await run(
      () => write(planDialog.plan ? 'put' : 'post', planDialog.plan ? `/${planDialog.plan.id}` : '', payload),
      planDialog.plan ? 'Plan updated' : 'Plan created',
    )
    if (ok) setPlanDialog({ open: false, plan: null })
  }

  const togglePlan = async (plan: HostelPlan) => {
    await run(
      () => write('put', `/${plan.id}`, { is_active: !plan.is_active }),
      plan.is_active ? 'Plan deactivated' : 'Plan activated',
    )
  }

  const openItemDialog = (item: HostelItem | null) => {
    setItemForm({
      name: item?.name || '',
      code: item?.code || '',
      category: item?.category || 'ESSENTIAL',
      unit: item?.unit || 'PIECE',
      description: item?.description || '',
    })
    setItemDialog({ open: true, item })
  }

  const saveItem = async () => {
    if (!itemForm.name.trim() || (!itemDialog.item && !itemForm.code.trim())) {
      setNotice({ message: 'Item name and code are required', severity: 'error' })
      return
    }
    const payload = {
      name: itemForm.name.trim(),
      category: itemForm.category,
      unit: itemForm.unit,
      description: itemForm.description || null,
      ...(itemDialog.item ? {} : { hostel_id: hostelId || '', code: itemForm.code.trim() }),
    }
    const ok = await run(
      () => write(itemDialog.item ? 'put' : 'post', itemDialog.item ? `/items/${itemDialog.item.id}` : '/items', payload),
      itemDialog.item ? 'Item updated' : 'Item created',
    )
    if (ok) setItemDialog({ open: false, item: null })
  }

  const openStockDialog = (row: { item_id: string; item_name: string; quantity_on_hand: number; reorder_level: number }) => {
    setStockForm({
      quantity_on_hand: String(row.quantity_on_hand),
      reorder_level: String(row.reorder_level),
    })
    setStockDialog({ open: true, itemId: row.item_id, name: row.item_name })
  }

  const saveStock = async () => {
    await run(
      () => write('post', '/inventory', {
        hostel_id: hostelId || '',
        item_id: stockDialog.itemId,
        quantity_on_hand: Number(stockForm.quantity_on_hand),
        reorder_level: Number(stockForm.reorder_level),
      }),
      'Stock updated',
    )
    setStockDialog({ open: false, itemId: '', name: '' })
  }

  const addPlanItem = async () => {
    if (!itemsPlan || !itemSelection) return
    await run(
      () => write('post', `/${itemsPlan.id}/items`, { item_id: itemSelection, quantity: Number(itemQuantity) }),
      'Item added to plan',
    )
    setItemSelection('')
    setItemQuantity('1')
  }

  const removePlanItem = async (plan: HostelPlan, itemId: string) => {
    await run(() => write('delete', `/${plan.id}/items/${itemId}`), 'Item removed from plan')
  }

  const handleImage = async (plan: HostelPlan, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    await run(() => uploadImage(plan.id, file), 'Package image uploaded')
    event.target.value = ''
  }

  const activePlan = itemsPlan ? plans.data?.find((plan) => plan.id === itemsPlan.id) || itemsPlan : null

  return (
    <Box sx={embedded ? { pt: 1 } : { p: 3 }}>
      {!embedded && (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
            <Package color="primary" />
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Hostel joining plans</Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Configure packages, stock and purchase history for hostel admissions. Seat allocation stays separate.
          </Typography>
        </>
      )}

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
        <Tab label="Plans" />
        <Tab label="Items" />
        <Tab label="Inventory" />
        <Tab label="Purchases" />
        <Tab label="Reports" />
      </Tabs>

      {tab === 0 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => openPlanDialog(null)}>
              Add plan
            </Button>
          </Box>
          <Grid container spacing={2}>
            {(plans.data || []).map((plan) => (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={plan.id}>
                <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box
                    component="img"
                    src={plan.image_url || undefined}
                    alt={plan.name}
                    sx={{ width: '100%', height: 130, objectFit: 'cover', bgcolor: 'grey.100' }}
                  />
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{plan.name}</Typography>
                      <Chip size="small" color={plan.is_active ? 'success' : 'default'} label={plan.is_active ? 'Active' : 'Inactive'} />
                    </Box>
                    <Typography variant="caption" color="text.secondary">{plan.code}</Typography>
                    <Typography variant="h6" color="primary" sx={{ mt: 1 }}>{money(plan.price)}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1, minHeight: 40 }}>
                      {plan.description || 'No description'}
                    </Typography>
                    <Box sx={{ mt: 1.5 }}>
                      {plan.items.map((item) => (
                        <Typography variant="body2" key={item.id}>
                          {item.item_name} × {item.quantity} {item.unit}
                        </Typography>
                      ))}
                      {plan.items.length === 0 && (
                        <Typography variant="body2" color="text.secondary">No items configured</Typography>
                      )}
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {plan.purchase_count} student{plan.purchase_count === 1 ? '' : 's'} selected
                    </Typography>
                  </CardContent>
                  <Box sx={{ p: 1.5, pt: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    <Button size="small" onClick={() => openPlanDialog(plan)}>Edit</Button>
                    <Button size="small" onClick={() => setItemsPlan(plan)}>Items</Button>
                    <Button size="small" onClick={() => void togglePlan(plan)} disabled={busy}>
                      {plan.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      size="small"
                      component="label"
                      disabled={busy}
                    >
                      Image
                      <input hidden type="file" accept="image/*" onChange={(event) => void handleImage(plan, event)} />
                    </Button>
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
          {!plans.isLoading && (plans.data || []).length === 0 && (
            <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>No plans configured yet.</Paper>
          )}
        </Box>
      )}

      {tab === 1 && (
        <Paper variant="outlined">
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1.5 }}>
            <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => openItemDialog(null)}>Add item</Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell><TableCell>Code</TableCell><TableCell>Category</TableCell>
                  <TableCell>Unit</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(items.data || []).map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.name}</TableCell><TableCell>{item.code}</TableCell>
                    <TableCell>{item.category}</TableCell><TableCell>{item.unit}</TableCell>
                    <TableCell><Chip size="small" color={item.is_active ? 'success' : 'default'} label={item.is_active ? 'Active' : 'Inactive'} /></TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => openItemDialog(item)}>Edit</Button>
                      <Button size="small" color="error" disabled={busy} onClick={() => void run(() => write('delete', `/items/${item.id}`), 'Item deleted')}>Delete</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 2 && (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Item</TableCell><TableCell>Code</TableCell><TableCell>Category</TableCell>
                  <TableCell align="right">Available</TableCell><TableCell align="right">Reorder level</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(inventory.data || []).map((row) => (
                  <TableRow key={row.item_id}>
                    <TableCell>{row.item_name}</TableCell><TableCell>{row.item_code}</TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell align="right">
                      <Chip
                        size="small"
                        color={row.quantity_on_hand <= row.reorder_level ? 'warning' : 'default'}
                        label={`${row.quantity_on_hand} ${row.unit}`}
                      />
                    </TableCell>
                    <TableCell align="right">{row.reorder_level}</TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => openStockDialog(row)}>Set stock</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 3 && (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell><TableCell>Plan</TableCell><TableCell align="right">Price</TableCell>
                  <TableCell>Purchased</TableCell><TableCell>Items</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(purchases.data || []).map((purchase) => (
                  <TableRow key={purchase.id}>
                    <TableCell>{purchase.student_name || purchase.student_id}</TableCell>
                    <TableCell>{purchase.plan_name}</TableCell>
                    <TableCell align="right">{money(purchase.plan_price)}</TableCell>
                    <TableCell>{new Date(purchase.purchased_at).toLocaleString()}</TableCell>
                    <TableCell>
                      {purchase.items.map((item) => `${item.item_name} × ${item.quantity}`).join(', ')}
                    </TableCell>
                  </TableRow>
                ))}
                {!purchases.isLoading && (purchases.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={5} align="center">No package purchases yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 4 && (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Card variant="outlined"><CardContent>
              <Typography variant="caption" color="text.secondary">Students</Typography>
              <Typography variant="h4">{report.data?.total_students ?? 0}</Typography>
            </CardContent></Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Card variant="outlined"><CardContent>
              <Typography variant="caption" color="text.secondary">Package sales</Typography>
              <Typography variant="h4">{report.data?.total_sales ?? 0}</Typography>
            </CardContent></Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Card variant="outlined"><CardContent>
              <Typography variant="caption" color="text.secondary">Total revenue</Typography>
              <Typography variant="h4">{money(report.data?.total_revenue ?? 0)}</Typography>
            </CardContent></Card>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Plan-wise sales</Typography>
              <Table size="small">
                <TableHead><TableRow><TableCell>Plan</TableCell><TableCell align="right">Students</TableCell><TableCell align="right">Revenue</TableCell></TableRow></TableHead>
                <TableBody>
                  {(report.data?.plans || []).map((row) => (
                    <TableRow key={row.plan_id}>
                      <TableCell>{row.plan_name}</TableCell>
                      <TableCell align="right">{row.students}</TableCell>
                      <TableCell align="right">{money(row.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Item-wise consumption</Typography>
              <Table size="small">
                <TableHead><TableRow><TableCell>Item</TableCell><TableCell align="right">Consumed</TableCell><TableCell align="right">Available</TableCell></TableRow></TableHead>
                <TableBody>
                  {(inventoryReport.data?.items || []).map((row) => (
                    <TableRow key={row.item_id}>
                      <TableCell>{row.item_name}</TableCell>
                      <TableCell align="right">{row.consumed}</TableCell>
                      <TableCell align="right">{row.quantity_on_hand}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Plan dialog */}
      <Dialog aria-labelledby="dialog-title-1" open={planDialog.open} onClose={() => setPlanDialog({ open: false, plan: null })} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">{planDialog.plan ? 'Edit plan' : 'Add plan'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField label="Plan name" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Code" value={planForm.code} disabled={Boolean(planDialog.plan)} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value.toUpperCase() })} InputLabelProps={{ shrink: true }} />
          <TextField label="Description" multiline minRows={2} value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Price" type="number" value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} InputLabelProps={{ shrink: true }} inputProps={{ min: 0 }} />
          <TextField label="Sort order" type="number" value={planForm.sort_order} onChange={(e) => setPlanForm({ ...planForm, sort_order: e.target.value })} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPlanDialog({ open: false, plan: null })}>Cancel</Button>
          <Button variant="contained" onClick={() => void savePlan()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* Item dialog */}
      <Dialog aria-labelledby="dialog-title-2" open={itemDialog.open} onClose={() => setItemDialog({ open: false, item: null })} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">{itemDialog.item ? 'Edit item' : 'Add item'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField label="Item name" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Code" value={itemForm.code} disabled={Boolean(itemDialog.item)} onChange={(e) => setItemForm({ ...itemForm, code: e.target.value.toUpperCase() })} InputLabelProps={{ shrink: true }} />
          <TextField select label="Category" value={itemForm.category} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} InputLabelProps={{ shrink: true }}>
            {['ESSENTIAL', 'BEDDING', 'PERSONAL_CARE', 'OTHER'].map((category) => (
              <MenuItem key={category} value={category}>{category}</MenuItem>
            ))}
          </TextField>
          <TextField label="Unit" value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Description" value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setItemDialog({ open: false, item: null })}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveItem()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* Stock dialog */}
      <Dialog aria-labelledby="dialog-title-3" open={stockDialog.open} onClose={() => setStockDialog({ open: false, itemId: '', name: '' })} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-3">Set stock · {stockDialog.name}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField label="Quantity on hand" type="number" value={stockForm.quantity_on_hand} onChange={(e) => setStockForm({ ...stockForm, quantity_on_hand: e.target.value })} InputLabelProps={{ shrink: true }} inputProps={{ min: 0 }} />
          <TextField label="Reorder level" type="number" value={stockForm.reorder_level} onChange={(e) => setStockForm({ ...stockForm, reorder_level: e.target.value })} InputLabelProps={{ shrink: true }} inputProps={{ min: 0 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStockDialog({ open: false, itemId: '', name: '' })}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveStock()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      {/* Plan items dialog */}
      <Dialog aria-labelledby="dialog-title-4" open={Boolean(itemsPlan)} onClose={() => setItemsPlan(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-4">Plan items · {activePlan?.name}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          {(activePlan?.items || []).map((line) => (
            <Box key={line.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
              <Typography variant="body2">{line.item_name} × {line.quantity} {line.unit}</Typography>
              <Button size="small" color="error" disabled={busy} onClick={() => activePlan && void removePlanItem(activePlan, line.item_id)}>Remove</Button>
            </Box>
          ))}
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <TextField select label="Item" fullWidth value={itemSelection} onChange={(e) => setItemSelection(e.target.value)} InputLabelProps={{ shrink: true }}>
              {(items.data || []).map((item) => (
                <MenuItem key={item.id} value={item.id}>{item.name}</MenuItem>
              ))}
            </TextField>
            <TextField label="Qty" type="number" sx={{ width: 100 }} value={itemQuantity} onChange={(e) => setItemQuantity(e.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ min: 1 }} />
            <Button variant="contained" onClick={() => void addPlanItem()} disabled={busy || !itemSelection}>Add</Button>
          </Box>
        </DialogContent>
        <DialogActions><Button onClick={() => setItemsPlan(null)}>Close</Button></DialogActions>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default HostelPlans
