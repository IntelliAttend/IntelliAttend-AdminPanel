import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import {
  useCreateCategory,
  useCreateCustomer,
  useCreateItem,
  useCreateLocation,
  useCreateSupplier,
  useCreateTaxRate,
  useCreateUnit,
  useDeleteCategory,
  useStoreConfig,
  useStoreStock,
  useStoresCapabilities,
  useUpdateCategory,
  useUpdateCustomer,
  useUpdateItem,
  useUpdateLocation,
  useUpdateSupplier,
  useUpdateTaxRate,
  useUpdateUnit,
} from '../hooks/useStores'
import DocumentEntryForm from '../components/DocumentEntryForm'
import DocumentView from '../components/DocumentView'
import { PageHeader, SectionCard, StatusChip } from '../components/StoresUi'
import { errorMessage, money } from '../utils/format'
import type { StoreCustomer, StoreItem, StoreSupplier, StoreUnit } from '../types'

// ── stock overview ──────────────────────────────────────────────────────────
const StockTable: React.FC<{ title: string; lowOnly?: boolean; outOnly?: boolean }> = ({ title, lowOnly = false, outOnly = false }) => {
  const [filters, setFilters] = useState({ location_id: '', search: '', low: lowOnly, out: outOnly })
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const config = useStoreConfig()
  const stock = useStoreStock({ ...filters, low_only: filters.low || undefined, out_only: filters.out || undefined, page: page + 1, page_size: pageSize })

  return (
    <Box>
      <PageHeader title={title} subtitle="Live quantities and values from the append-only stock ledger." />
      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <TextField select label="Location" size="small" value={filters.location_id} onChange={(event) => { setFilters({ ...filters, location_id: event.target.value }); setPage(0) }} sx={{ width: 200 }}>
            <MenuItem value="">All locations</MenuItem>
            {(config.data?.locations ?? []).map((location) => (
              <MenuItem key={location.id} value={location.id}>{location.name}</MenuItem>
            ))}
          </TextField>
          <TextField size="small" placeholder="Search item / code / barcode…" value={filters.search} onChange={(event) => { setFilters({ ...filters, search: event.target.value }); setPage(0) }} InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }} sx={{ width: 260 }} />
          <Button variant={filters.low ? 'contained' : 'outlined'} size="small" onClick={() => { setFilters({ ...filters, low: !filters.low, out: false }); setPage(0) }}>Low Stock</Button>
          <Button variant={filters.out ? 'contained' : 'outlined'} size="small" onClick={() => { setFilters({ ...filters, out: !filters.out, low: false }); setPage(0) }}>Out of Stock</Button>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={() => { setFilters({ location_id: '', search: '', low: lowOnly, out: outOnly }); setPage(0) }}>Reset</Button>
        </Stack>
      </Paper>
      <SectionCard>
        {stock.isError && <Alert severity="error" sx={{ mb: 1 }}>{errorMessage(stock.error)}</Alert>}
        <TableContainer sx={{ maxHeight: '62vh', overflowX: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {['Code', 'Item', 'Location', 'Quantity', 'Value', 'Min Level', 'Status'].map((header) => (
                  <TableCell key={header} align={['Quantity', 'Value', 'Min Level'].includes(header) ? 'right' : 'left'} sx={{ fontWeight: 700, backgroundColor: '#e8eef8' }}>{header}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {!stock.isLoading && (stock.data?.items.length ?? 0) === 0 && (
                <TableRow><TableCell colSpan={7}><Alert severity="info">No stock rows for this filter.</Alert></TableCell></TableRow>
              )}
              {stock.data?.items.map((row) => (
                <TableRow key={`${row.item_id}-${row.location}`} hover>
                  <TableCell>{row.code}</TableCell>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.location}</TableCell>
                  <TableCell align="right">{row.quantity.toFixed(2)}</TableCell>
                  <TableCell align="right">{money(row.value)}</TableCell>
                  <TableCell align="right">{row.reorder_level.toFixed(2)}</TableCell>
                  <TableCell><StatusChip status={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={stock.data?.total ?? 0}
          page={page}
          onPageChange={(_, next) => setPage(next)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0) }}
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} of ${count} · Qty ${(stock.data?.total_quantity ?? 0).toFixed(2)} · ${money(stock.data?.total_value ?? 0)}`}
        />
      </SectionCard>
    </Box>
  )
}

export const StockOverview: React.FC = () => <StockTable title="Stock Overview" />
export const LowStock: React.FC = () => <StockTable title="Low Stock Management" lowOnly />

// ── adjustment ─────────────────────────────────────────────────────────────
export const AdjustmentEntry: React.FC = () => (
  <DocumentEntryForm
    documentType="ADJUSTMENT"
    title="Stock Adjustment Entry"
    subtitle="Correct stock up or down with a documented reason and full audit trail."
    afterSavePath="/dashboard/stores/adjustments"
  />
)
export const AdjustmentView: React.FC = () => (
  <DocumentView title="Stock Adjustment View" documentType="ADJUSTMENT" entryPath="/dashboard/stores/adjustments/entry" />
)

// ── stock transfers ────────────────────────────────────────────────────────
export const StockTransfers: React.FC = () => {
  const [tab, setTab] = useState(0)
  return (
    <Box>
      <PageHeader title="Stock Transfers" subtitle="Outward requests approval, sheds stock, then the inward GRN receives it at the destination." />
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2 }}>
        <Tab label="Outward" />
        <Tab label="Inward" />
      </Tabs>
      {tab === 0 ? (
        <DocumentView title="Outward Transfers" documentType="OUTWARD" entryPath="/dashboard/stores/outward/entry" />
      ) : (
        <DocumentView title="Inward Transfers" documentType="INWARD" confirmInward />
      )}
    </Box>
  )
}

// ── item categories ────────────────────────────────────────────────────────
export const ItemCategories: React.FC = () => {
  const config = useStoreConfig()
  const caps = useStoresCapabilities()
  const create = useCreateCategory()
  const update = useUpdateCategory()
  const removeCat = useDeleteCategory()
  const [dialog, setDialog] = useState<{ id?: string; code: string; name: string; description: string } | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const save = async () => {
    if (!dialog) return
    if (!dialog.code.trim() || !dialog.name.trim()) {
      setSnack({ severity: 'warning', message: 'Code and name are required.' })
      return
    }
    try {
      if (dialog.id) {
        await update.mutateAsync({ id: dialog.id, body: { name: dialog.name, description: dialog.description } })
      } else {
        await create.mutateAsync({ code: dialog.code, name: dialog.name, description: dialog.description || undefined })
      }
      setDialog(null)
      setSnack({ severity: 'success', message: 'Category saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onDelete = async (id: string) => {
    try {
      await removeCat.mutateAsync(id)
      setSnack({ severity: 'success', message: 'Category deleted.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  return (
    <Box>
      <PageHeader
        title="Item Categories"
        subtitle="Group store items for stock and report analysis."
        actions={caps.canManageItems ? (
          <Button variant="contained" size="small" startIcon={<Plus size={15} />} onClick={() => setDialog({ code: '', name: '', description: '' })}>Add Category</Button>
        ) : undefined}
      />
      <SectionCard>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell align="right">Items</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(config.data?.categories ?? []).length === 0 ? (
              <TableRow><TableCell colSpan={5}><Alert severity="info">No categories yet.</Alert></TableCell></TableRow>
            ) : config.data?.categories.map((category) => (
              <TableRow key={category.id} hover>
                <TableCell>{category.code}</TableCell>
                <TableCell>{category.name}</TableCell>
                <TableCell align="right">{category.item_count ?? 0}</TableCell>
                <TableCell><StatusChip status={category.is_active === false ? 'CANCELLED' : 'POSTED'} /></TableCell>
                <TableCell align="right">
                  {caps.canManageItems && (
                    <>
                      <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => setDialog({ id: category.id, code: category.code, name: category.name, description: category.description ?? '' })}><Pencil size={14} /></IconButton></Tooltip>
                      <Tooltip title="Delete (only when unused)"><IconButton aria-label="Delete (only when unused)" size="small" color="error" onClick={() => void onDelete(category.id)}><Trash2 size={14} /></IconButton></Tooltip>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(dialog)} onClose={() => setDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-1">{dialog?.id ? 'Edit' : 'Add'} Category</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Code" value={dialog?.code ?? ''} disabled={Boolean(dialog?.id)} required onChange={(event) => setDialog((current) => current ? { ...current, code: event.target.value } : current)} />
            <TextField label="Name" value={dialog?.name ?? ''} required onChange={(event) => setDialog((current) => current ? { ...current, name: event.target.value } : current)} />
            <TextField label="Description" value={dialog?.description ?? ''} onChange={(event) => setDialog((current) => current ? { ...current, description: event.target.value } : current)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void save()}>Save</Button>
        </DialogActions>
      </Dialog>
      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

// ── item management ────────────────────────────────────────────────────────
interface ItemDialogState {
  id?: string
  code: string
  name: string
  barcode: string
  subcategory: string
  description: string
  category_id: string
  unit_id: string
  purchase_price: string
  selling_price: string
  gst_rate: string
  min_stock_level: string
  max_stock_level: string
  opening_stock: string
  opening_location_id: string
  image_url: string
}

const blankItem = (): ItemDialogState => ({
  code: '', name: '', barcode: '', subcategory: '', description: '',
  category_id: '', unit_id: '', purchase_price: '', selling_price: '',
  gst_rate: '', min_stock_level: '0', max_stock_level: '0',
  opening_stock: '', opening_location_id: '', image_url: '',
})

export const ItemManagement: React.FC = () => {
  const config = useStoreConfig()
  const caps = useStoresCapabilities()
  const createItem = useCreateItem()
  const updateItem = useUpdateItem()
  const createSupplier = useCreateSupplier()
  const updateSupplier = useUpdateSupplier()
  const createLocation = useCreateLocation()
  const updateLocation = useUpdateLocation()
  const createUnit = useCreateUnit()
  const updateUnit = useUpdateUnit()
  const createCustomer = useCreateCustomer()
  const updateCustomer = useUpdateCustomer()
  const createTaxRate = useCreateTaxRate()
  const updateTaxRate = useUpdateTaxRate()

  const [itemDialog, setItemDialog] = useState<ItemDialogState | null>(null)
  const [supplierDialog, setSupplierDialog] = useState<{ id?: string; code: string; name: string; phone: string; contact_person: string; email: string; address: string } | null>(null)
  const [locationDialog, setLocationDialog] = useState<{ id?: string; name: string; code: string; description: string } | null>(null)
  const [unitDialog, setUnitDialog] = useState<{ id?: string; code: string; name: string } | null>(null)
  const [customerDialog, setCustomerDialog] = useState<{ id?: string; name: string; kind: string; admission_no: string; phone: string } | null>(null)
  const [taxDialog, setTaxDialog] = useState<{ id?: string; name: string; rate: string } | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const saveItem = async () => {
    if (!itemDialog) return
    if (!itemDialog.code.trim() || !itemDialog.name.trim()) {
      setSnack({ severity: 'warning', message: 'Code and name are required.' })
      return
    }
    try {
      const body: Record<string, unknown> = {
        name: itemDialog.name,
        barcode: itemDialog.barcode || null,
        subcategory: itemDialog.subcategory || null,
        description: itemDialog.description || null,
        category_id: itemDialog.category_id || null,
        unit_id: itemDialog.unit_id || null,
        purchase_price: Number(itemDialog.purchase_price || 0),
        selling_price: Number(itemDialog.selling_price || 0),
        gst_rate: Number(itemDialog.gst_rate || 0),
        min_stock_level: Number(itemDialog.min_stock_level || 0),
        max_stock_level: Number(itemDialog.max_stock_level || 0),
        image_url: itemDialog.image_url || null,
      }
      if (itemDialog.id) await updateItem.mutateAsync({ id: itemDialog.id, body })
      else await createItem.mutateAsync({
        ...body, code: itemDialog.code,
        opening_stock: Number(itemDialog.opening_stock || 0),
        opening_location_id: itemDialog.opening_location_id || undefined,
      })
      setItemDialog(null)
      setSnack({ severity: 'success', message: 'Item saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const saveSupplier = async () => {
    if (!supplierDialog) return
    try {
      const body = {
        name: supplierDialog.name, phone: supplierDialog.phone || undefined,
        contact_person: supplierDialog.contact_person || undefined,
        email: supplierDialog.email || undefined, address: supplierDialog.address || undefined,
      }
      if (supplierDialog.id) await updateSupplier.mutateAsync({ id: supplierDialog.id, body })
      else await createSupplier.mutateAsync({ ...body, code: supplierDialog.code || undefined })
      setSupplierDialog(null)
      setSnack({ severity: 'success', message: 'Supplier saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const saveLocation = async () => {
    if (!locationDialog) return
    try {
      if (locationDialog.id) {
        await updateLocation.mutateAsync({ id: locationDialog.id, body: { name: locationDialog.name, description: locationDialog.description } })
      } else {
        await createLocation.mutateAsync({ name: locationDialog.name, code: locationDialog.code || undefined, description: locationDialog.description || undefined })
      }
      setLocationDialog(null)
      setSnack({ severity: 'success', message: 'Store location saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const saveUnit = async () => {
    if (!unitDialog) return
    try {
      if (unitDialog.id) await updateUnit.mutateAsync({ id: unitDialog.id, body: { name: unitDialog.name } })
      else await createUnit.mutateAsync({ code: unitDialog.code, name: unitDialog.name })
      setUnitDialog(null)
      setSnack({ severity: 'success', message: 'Unit saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const saveCustomer = async () => {
    if (!customerDialog) return
    try {
      const body = { name: customerDialog.name, kind: customerDialog.kind, admission_no: customerDialog.admission_no || undefined, phone: customerDialog.phone || undefined }
      if (customerDialog.id) await updateCustomer.mutateAsync({ id: customerDialog.id, body })
      else await createCustomer.mutateAsync(body)
      setCustomerDialog(null)
      setSnack({ severity: 'success', message: 'Customer saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const saveTax = async () => {
    if (!taxDialog) return
    try {
      if (taxDialog.id) await updateTaxRate.mutateAsync({ id: taxDialog.id, body: { name: taxDialog.name, rate: Number(taxDialog.rate || 0) } })
      else await createTaxRate.mutateAsync({ name: taxDialog.name, rate: Number(taxDialog.rate || 0) })
      setTaxDialog(null)
      setSnack({ severity: 'success', message: 'Tax rate saved.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const editItem = (item: StoreItem) => setItemDialog({
    id: item.id, code: item.code, name: item.name, barcode: item.barcode ?? '',
    subcategory: item.subcategory ?? '', description: item.description ?? '',
    category_id: item.category_id ?? '', unit_id: item.unit_id ?? '',
    purchase_price: String(item.purchase_price ?? ''), selling_price: String(item.selling_price ?? ''),
    gst_rate: String(item.gst_rate ?? ''), min_stock_level: String(item.min_stock_level ?? item.reorder_level ?? 0),
    max_stock_level: String(item.max_stock_level ?? 0), opening_stock: '', opening_location_id: '',
    image_url: item.image_url ?? '',
  })

  return (
    <Box>
      <PageHeader title="Item Management" subtitle="Items, suppliers, customers, units, tax rates and store locations used by every store document." />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.5fr 1fr' }, gap: 2, mb: 2 }}>
        <SectionCard
          title="Items"
          actions={caps.canManageItems ? <Button size="small" startIcon={<Plus size={14} />} onClick={() => setItemDialog(blankItem())}>Add Item</Button> : undefined}
        >
          <Table size="small">
            <TableHead><TableRow><TableCell>Code</TableCell><TableCell>Name</TableCell><TableCell>Barcode</TableCell><TableCell align="right">Buy</TableCell><TableCell align="right">Sell</TableCell><TableCell align="right">GST %</TableCell><TableCell align="right">Stock</TableCell><TableCell align="right">Min</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
            <TableBody>
              {(config.data?.items ?? []).length === 0 ? (
                <TableRow><TableCell colSpan={9}><Alert severity="info">No items yet.</Alert></TableCell></TableRow>
              ) : config.data?.items.map((item: StoreItem) => (
                <TableRow key={item.id} hover>
                  <TableCell>{item.code}</TableCell>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{item.barcode || '—'}</TableCell>
                  <TableCell align="right">{money(item.purchase_price)}</TableCell>
                  <TableCell align="right">{money(item.selling_price)}</TableCell>
                  <TableCell align="right">{item.gst_rate ?? 0}%</TableCell>
                  <TableCell align="right">{(item.stock_quantity ?? 0).toFixed(2)}</TableCell>
                  <TableCell align="right">{(item.min_stock_level ?? item.reorder_level ?? 0).toFixed(2)}</TableCell>
                  <TableCell align="right">
                    {caps.canManageItems && (
                      <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => editItem(item)}><Pencil size={14} /></IconButton></Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </SectionCard>

        <Stack spacing={2}>
          <SectionCard
            title="Suppliers"
            actions={caps.canManageItems ? <Button size="small" startIcon={<Plus size={14} />} onClick={() => setSupplierDialog({ code: '', name: '', phone: '', contact_person: '', email: '', address: '' })}>Add</Button> : undefined}
          >
            <Table size="small">
              <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Phone</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
              <TableBody>
                {(config.data?.suppliers ?? []).length === 0 ? (
                  <TableRow><TableCell colSpan={3}><Alert severity="info">No suppliers yet.</Alert></TableCell></TableRow>
                ) : config.data?.suppliers.map((supplier: StoreSupplier) => (
                  <TableRow key={supplier.id} hover>
                    <TableCell>{supplier.name}</TableCell>
                    <TableCell>{supplier.phone ?? '—'}</TableCell>
                    <TableCell align="right">
                      {caps.canManageItems && (
                        <IconButton size="small" onClick={() => setSupplierDialog({ id: supplier.id, code: supplier.code, name: supplier.name, phone: supplier.phone ?? '', contact_person: supplier.contact_person ?? '', email: supplier.email ?? '', address: supplier.address ?? '' })}><Pencil size={14} /></IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>

          <SectionCard
            title="Store Locations / Warehouses"
            actions={caps.canManageItems ? <Button size="small" startIcon={<Plus size={14} />} onClick={() => setLocationDialog({ name: '', code: '', description: '' })}>Add</Button> : undefined}
          >
            <Table size="small">
              <TableHead><TableRow><TableCell>Name</TableCell><TableCell>Code</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
              <TableBody>
                {(config.data?.locations ?? []).length === 0 ? (
                  <TableRow><TableCell colSpan={3}><Alert severity="info">No locations yet.</Alert></TableCell></TableRow>
                ) : config.data?.locations.map((location) => (
                  <TableRow key={location.id} hover>
                    <TableCell>{location.name}</TableCell>
                    <TableCell>{location.code}</TableCell>
                    <TableCell align="right">
                      {caps.canManageItems && (
                        <IconButton size="small" onClick={() => setLocationDialog({ id: location.id, name: location.name, code: location.code, description: '' })}><Pencil size={14} /></IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </SectionCard>

          <SectionCard
            title="Units, Customers & Tax Rates"
            actions={caps.canManageItems ? (
              <Stack direction="row" spacing={0.5}>
                <Button size="small" onClick={() => setUnitDialog({ code: '', name: '' })}>+ Unit</Button>
                <Button size="small" onClick={() => setCustomerDialog({ name: '', kind: 'STUDENT', admission_no: '', phone: '' })}>+ Customer</Button>
                <Button size="small" onClick={() => setTaxDialog({ name: '', rate: '' })}>+ Tax</Button>
              </Stack>
            ) : undefined}
          >
            <Typography variant="caption" color="text.secondary">Units</Typography>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.5, mb: 1.5 }}>
              {(config.data?.units ?? []).length === 0 ? <Typography variant="body2" color="text.secondary">None</Typography> : config.data?.units.map((unit: StoreUnit) => (
                <Button key={unit.id} size="small" variant="outlined" onClick={() => caps.canManageItems && setUnitDialog({ id: unit.id, code: unit.code, name: unit.name })}>{unit.name} ({unit.code})</Button>
              ))}
            </Stack>
            <Typography variant="caption" color="text.secondary">Customers</Typography>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.5, mb: 1.5 }}>
              {(config.data?.customers ?? []).length === 0 ? <Typography variant="body2" color="text.secondary">None</Typography> : config.data?.customers.map((customer: StoreCustomer) => (
                <Button key={customer.id} size="small" variant="outlined" onClick={() => caps.canManageItems && setCustomerDialog({ id: customer.id, name: customer.name, kind: customer.kind, admission_no: customer.admission_no ?? '', phone: customer.phone ?? '' })}>{customer.name}</Button>
              ))}
            </Stack>
            <Typography variant="caption" color="text.secondary">Tax Rates</Typography>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 0.5 }}>
              {(config.data?.tax_rates ?? []).length === 0 ? <Typography variant="body2" color="text.secondary">None</Typography> : config.data?.tax_rates.map((tax) => (
                <Button key={tax.id} size="small" variant="outlined" onClick={() => caps.canManageItems && setTaxDialog({ id: tax.id, name: tax.name, rate: String(tax.rate) })}>{tax.name} · {tax.rate}%</Button>
              ))}
            </Stack>
          </SectionCard>
        </Stack>
      </Box>

      <Dialog aria-labelledby="dialog-title-2" open={Boolean(itemDialog)} onClose={() => setItemDialog(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">{itemDialog?.id ? 'Edit' : 'Add'} Item</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, mt: 1 }}>
            <TextField label="Code" value={itemDialog?.code ?? ''} disabled={Boolean(itemDialog?.id)} required onChange={(event) => setItemDialog((current) => current ? { ...current, code: event.target.value } : current)} />
            <TextField label="Name" value={itemDialog?.name ?? ''} required onChange={(event) => setItemDialog((current) => current ? { ...current, name: event.target.value } : current)} />
            <TextField label="Barcode" value={itemDialog?.barcode ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, barcode: event.target.value } : current)} />
            <TextField label="Subcategory" value={itemDialog?.subcategory ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, subcategory: event.target.value } : current)} />
            <TextField label="Category" select value={itemDialog?.category_id ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, category_id: event.target.value } : current)}>
              <MenuItem value="">None</MenuItem>
              {(config.data?.categories ?? []).map((category) => <MenuItem key={category.id} value={category.id}>{category.name}</MenuItem>)}
            </TextField>
            <TextField label="Unit" select value={itemDialog?.unit_id ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, unit_id: event.target.value } : current)}>
              <MenuItem value="">None</MenuItem>
              {(config.data?.units ?? []).map((unit) => <MenuItem key={unit.id} value={unit.id}>{unit.name}</MenuItem>)}
            </TextField>
            <TextField label="Purchase Price (₹)" type="number" value={itemDialog?.purchase_price ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, purchase_price: event.target.value } : current)} />
            <TextField label="Selling Price (₹)" type="number" value={itemDialog?.selling_price ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, selling_price: event.target.value } : current)} />
            <TextField label="GST Rate %" type="number" value={itemDialog?.gst_rate ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, gst_rate: event.target.value } : current)} />
            <TextField label="Minimum Stock Level" type="number" value={itemDialog?.min_stock_level ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, min_stock_level: event.target.value } : current)} />
            <TextField label="Maximum Stock Level" type="number" value={itemDialog?.max_stock_level ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, max_stock_level: event.target.value } : current)} />
            {!itemDialog?.id && (
              <>
                <TextField label="Opening Stock" type="number" value={itemDialog?.opening_stock ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, opening_stock: event.target.value } : current)} />
                <TextField label="Opening Location" select value={itemDialog?.opening_location_id ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, opening_location_id: event.target.value } : current)}>
                  <MenuItem value="">Default location</MenuItem>
                  {(config.data?.locations ?? []).map((location) => <MenuItem key={location.id} value={location.id}>{location.name}</MenuItem>)}
                </TextField>
              </>
            )}
            <TextField label="Image URL" value={itemDialog?.image_url ?? ''} sx={{ gridColumn: '1 / -1' }} onChange={(event) => setItemDialog((current) => current ? { ...current, image_url: event.target.value } : current)} />
            <TextField label="Description" multiline minRows={2} sx={{ gridColumn: '1 / -1' }} value={itemDialog?.description ?? ''} onChange={(event) => setItemDialog((current) => current ? { ...current, description: event.target.value } : current)} />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setItemDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveItem()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={Boolean(supplierDialog)} onClose={() => setSupplierDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-3">{supplierDialog?.id ? 'Edit' : 'Add'} Supplier</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={supplierDialog?.name ?? ''} onChange={(event) => setSupplierDialog((current) => current ? { ...current, name: event.target.value } : current)} />
            <TextField label="Code" value={supplierDialog?.code ?? ''} disabled={Boolean(supplierDialog?.id)} onChange={(event) => setSupplierDialog((current) => current ? { ...current, code: event.target.value } : current)} />
            <TextField label="Phone" value={supplierDialog?.phone ?? ''} onChange={(event) => setSupplierDialog((current) => current ? { ...current, phone: event.target.value } : current)} />
            <TextField label="Contact person" value={supplierDialog?.contact_person ?? ''} onChange={(event) => setSupplierDialog((current) => current ? { ...current, contact_person: event.target.value } : current)} />
            <TextField label="Email" value={supplierDialog?.email ?? ''} onChange={(event) => setSupplierDialog((current) => current ? { ...current, email: event.target.value } : current)} />
            <TextField label="Address" value={supplierDialog?.address ?? ''} onChange={(event) => setSupplierDialog((current) => current ? { ...current, address: event.target.value } : current)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSupplierDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveSupplier()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-4" open={Boolean(locationDialog)} onClose={() => setLocationDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-4">{locationDialog?.id ? 'Edit' : 'Add'} Store Location</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={locationDialog?.name ?? ''} onChange={(event) => setLocationDialog((current) => current ? { ...current, name: event.target.value } : current)} />
            <TextField label="Code" value={locationDialog?.code ?? ''} disabled={Boolean(locationDialog?.id)} onChange={(event) => setLocationDialog((current) => current ? { ...current, code: event.target.value } : current)} />
            <TextField label="Description" value={locationDialog?.description ?? ''} onChange={(event) => setLocationDialog((current) => current ? { ...current, description: event.target.value } : current)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLocationDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveLocation()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-5" open={Boolean(unitDialog)} onClose={() => setUnitDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-5">{unitDialog?.id ? 'Edit' : 'Add'} Unit</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Code" value={unitDialog?.code ?? ''} disabled={Boolean(unitDialog?.id)} onChange={(event) => setUnitDialog((current) => current ? { ...current, code: event.target.value } : current)} />
            <TextField label="Name" value={unitDialog?.name ?? ''} onChange={(event) => setUnitDialog((current) => current ? { ...current, name: event.target.value } : current)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUnitDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveUnit()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-6" open={Boolean(customerDialog)} onClose={() => setCustomerDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-6">{customerDialog?.id ? 'Edit' : 'Add'} Customer</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={customerDialog?.name ?? ''} onChange={(event) => setCustomerDialog((current) => current ? { ...current, name: event.target.value } : current)} />
            <TextField select label="Type" value={customerDialog?.kind ?? 'PUBLIC'} onChange={(event) => setCustomerDialog((current) => current ? { ...current, kind: event.target.value } : current)}>
              <MenuItem value="STUDENT">Student</MenuItem>
              <MenuItem value="PUBLIC">Public</MenuItem>
              <MenuItem value="STAFF">Staff</MenuItem>
            </TextField>
            <TextField label="Admission No (students)" value={customerDialog?.admission_no ?? ''} onChange={(event) => setCustomerDialog((current) => current ? { ...current, admission_no: event.target.value } : current)} />
            <TextField label="Phone" value={customerDialog?.phone ?? ''} onChange={(event) => setCustomerDialog((current) => current ? { ...current, phone: event.target.value } : current)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCustomerDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveCustomer()}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-7" open={Boolean(taxDialog)} onClose={() => setTaxDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-7">{taxDialog?.id ? 'Edit' : 'Add'} Tax Rate</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={taxDialog?.name ?? ''} onChange={(event) => setTaxDialog((current) => current ? { ...current, name: event.target.value } : current)} />
            <TextField label="Rate %" type="number" value={taxDialog?.rate ?? ''} onChange={(event) => setTaxDialog((current) => current ? { ...current, rate: event.target.value } : current)} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTaxDialog(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveTax()}>Save</Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
