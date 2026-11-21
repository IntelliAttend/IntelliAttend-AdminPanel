import React, { useState } from 'react'
import { Box, Chip, Tab, Tabs, Typography } from '@mui/material'
import StoreEntityManager, {
  type ColumnDef,
  type FieldDef,
} from '../components/StoreEntityManager'
import { useBatches, useMasters } from '../hooks/useStore'
import type { BatchRecord, MasterRecord } from '../types'

const TABS = [
  { key: 'categories', label: 'Categories' },
  { key: 'subcategories', label: 'Subcategories' },
  { key: 'units', label: 'Units' },
  { key: 'conversions', label: 'Conversions' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'items', label: 'Items' },
  { key: 'batches', label: 'Batches' },
] as const

type TabKey = (typeof TABS)[number]['key']

const activeChip = (active?: boolean) => (
  <Chip size="small" color={active ? 'success' : 'default'} label={active ? 'Active' : 'Inactive'} />
)

const labelOf = (row: MasterRecord | undefined) => row?.name ?? row?.code ?? row?.id ?? '—'

const asOptions = (rows: MasterRecord[] | undefined) =>
  (rows || []).map((row) => ({ value: row.id, label: labelOf(row) }))

const StoreMasters: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('categories')

  const categories = useMasters('categories')
  const subcategories = useMasters('subcategories')
  const units = useMasters('units')
  const conversions = useMasters('conversions')
  const suppliers = useMasters('suppliers')
  const items = useMasters('items')
  const batches = useBatches()

  const categoryOptions = asOptions(categories.data)
  const unitOptions = asOptions(units.data)
  const itemMasterOptions = asOptions(items.data)
  const subcategoryOptions = asOptions(subcategories.data)

  const categoryColumns: ColumnDef<MasterRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'description', label: 'Description' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]
  const categoryFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'description', label: 'Description' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]

  const subcategoryColumns: ColumnDef<MasterRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    {
      key: 'category_id',
      label: 'Category',
      render: (row) => labelOf(categories.data?.find((r) => r.id === row.category_id)),
    },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]
  const subcategoryFields: FieldDef[] = [
    { name: 'category_id', label: 'Category', type: 'select', options: categoryOptions, required: true },
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'description', label: 'Description' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]

  const unitColumns: ColumnDef<MasterRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]
  const unitFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]

  const conversionColumns: ColumnDef<MasterRecord>[] = [
    {
      key: 'from_unit_id',
      label: 'From',
      render: (row) => labelOf(units.data?.find((r) => r.id === row.from_unit_id)),
    },
    {
      key: 'to_unit_id',
      label: 'To',
      render: (row) => labelOf(units.data?.find((r) => r.id === row.to_unit_id)),
    },
    { key: 'factor', label: 'Factor' },
  ]
  const conversionFields: FieldDef[] = [
    { name: 'from_unit_id', label: 'From unit', type: 'select', options: unitOptions, required: true },
    { name: 'to_unit_id', label: 'To unit', type: 'select', options: unitOptions, required: true },
    { name: 'factor', label: 'Factor', type: 'number', required: true, helper: '1 from unit = factor × to unit' },
  ]

  const supplierColumns: ColumnDef<MasterRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'contact_person', label: 'Contact' },
    { key: 'phone', label: 'Phone' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]
  const supplierFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'contact_person', label: 'Contact person' },
    { name: 'phone', label: 'Phone' },
    { name: 'email', label: 'Email' },
    { name: 'address', label: 'Address' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]

  const itemColumns: ColumnDef<MasterRecord>[] = [
    { key: 'name', label: 'Item' },
    { key: 'code', label: 'Code' },
    {
      key: 'category_id',
      label: 'Category',
      render: (row) => labelOf(categories.data?.find((r) => r.id === row.category_id)),
    },
    {
      key: 'unit_id',
      label: 'Unit',
      render: (row) => labelOf(units.data?.find((r) => r.id === row.unit_id)),
    },
    { key: 'purchase_price', label: 'Purchase price' },
    { key: 'sale_price', label: 'Sale price' },
    { key: 'minimum_qty', label: 'Min' },
    { key: 'reorder_level', label: 'Reorder' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]
  const itemFields: FieldDef[] = [
    { name: 'category_id', label: 'Category', type: 'select', options: categoryOptions, required: true },
    {
      name: 'subcategory_id',
      label: 'Subcategory',
      type: 'select',
      options: subcategoryOptions,
    },
    { name: 'unit_id', label: 'Unit', type: 'select', options: unitOptions, required: true },
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'barcode', label: 'Barcode' },
    { name: 'description', label: 'Description' },
    { name: 'purchase_price', label: 'Purchase price', type: 'number' },
    { name: 'sale_price', label: 'Sale price', type: 'number' },
    { name: 'gst_pct', label: 'GST %', type: 'number' },
    { name: 'minimum_qty', label: 'Minimum qty', type: 'number' },
    { name: 'maximum_qty', label: 'Maximum qty', type: 'number' },
    { name: 'reorder_level', label: 'Reorder level', type: 'number' },
    { name: 'image_url', label: 'Image URL' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]

  const batchColumns: ColumnDef<BatchRecord>[] = [
    {
      key: 'item_id',
      label: 'Item',
      render: (row) => labelOf(items.data?.find((r) => r.id === row.item_id)),
    },
    { key: 'batch_number', label: 'Batch number' },
    { key: 'manufacturing_date', label: 'Manufactured' },
    { key: 'expiry_date', label: 'Expiry' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]
  const batchFields: FieldDef[] = [
    { name: 'item_id', label: 'Item', type: 'select', options: itemMasterOptions, required: true },
    { name: 'batch_number', label: 'Batch number', required: true },
    { name: 'manufacturing_date', label: 'Manufacturing date', type: 'date' },
    { name: 'expiry_date', label: 'Expiry date', type: 'date' },
  ]

  const renderManager = () => {
    switch (tab) {
      case 'categories':
        return (
          <StoreEntityManager
            title="Item categories"
            path="masters/categories"
            rows={categories.data || []}
            loading={categories.isLoading}
            error={categories.error}
            columns={categoryColumns}
            fields={categoryFields}
            defaults={{ is_active: true }}
            onRefresh={() => categories.refetch()}
          />
        )
      case 'subcategories':
        return (
          <StoreEntityManager
            title="Subcategories"
            path="masters/subcategories"
            rows={subcategories.data || []}
            loading={subcategories.isLoading}
            error={subcategories.error}
            columns={subcategoryColumns}
            fields={subcategoryFields}
            defaults={{ is_active: true }}
            onRefresh={() => subcategories.refetch()}
          />
        )
      case 'units':
        return (
          <StoreEntityManager
            title="Units"
            path="masters/units"
            rows={units.data || []}
            loading={units.isLoading}
            error={units.error}
            columns={unitColumns}
            fields={unitFields}
            defaults={{ is_active: true }}
            onRefresh={() => units.refetch()}
          />
        )
      case 'conversions':
        return (
          <StoreEntityManager
            title="Unit conversions"
            path="masters/conversions"
            rows={conversions.data || []}
            loading={conversions.isLoading}
            error={conversions.error}
            columns={conversionColumns}
            fields={conversionFields}
            onRefresh={() => conversions.refetch()}
          />
        )
      case 'suppliers':
        return (
          <StoreEntityManager
            title="Suppliers"
            path="masters/suppliers"
            rows={suppliers.data || []}
            loading={suppliers.isLoading}
            error={suppliers.error}
            columns={supplierColumns}
            fields={supplierFields}
            defaults={{ is_active: true }}
            onRefresh={() => suppliers.refetch()}
          />
        )
      case 'items':
        return (
          <StoreEntityManager
            title="Items"
            path="masters/items"
            rows={items.data || []}
            loading={items.isLoading}
            error={items.error}
            columns={itemColumns}
            fields={itemFields}
            defaults={{ is_active: true }}
            onRefresh={() => items.refetch()}
          />
        )
      case 'batches':
        return (
          <StoreEntityManager
            title="Batches"
            path="batches"
            rows={batches.data || []}
            loading={batches.isLoading}
            error={batches.error}
            columns={batchColumns}
            fields={batchFields}
            canEdit={false}
            canDelete={false}
            onRefresh={() => batches.refetch()}
            emptyText="Items get a DEFAULT batch automatically. Add explicit batches for expiry tracking."
          />
        )
    }
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
        Store masters
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Categories, units, suppliers, items and batches are tenant-wide. A keeper can only post
        stock into their assigned location.
      </Typography>
      <Tabs
        value={TABS.findIndex((entry) => entry.key === tab)}
        onChange={(_, value: number) => setTab(TABS[value].key)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        {TABS.map((entry) => (
          <Tab key={entry.key} label={entry.label} />
        ))}
      </Tabs>
      {renderManager()}
    </Box>
  )
}

export default StoreMasters
