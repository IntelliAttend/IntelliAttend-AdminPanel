import React, { useState } from 'react'
import { Alert, Box, Tab, Tabs } from '@mui/material'
import KitchenEntityManager from '../components/KitchenEntityManager'
import type { FieldDef } from '../components/KitchenEntityManager'
import { NumberCell, PageHeader, StatusChip } from '../components/KitchenUi'
import type { KitchenColumn } from '../components/KitchenUi'
import {
  useIngredientCategories,
  useIngredientConversions,
  useIngredients,
  useKitchenCapabilities,
  useLocations,
  useSuppliers,
  useUnitConversions,
  useUnits,
} from '../hooks/useKitchen'
import type {
  CategoryRecord,
  IngredientConversionRecord,
  IngredientRecord,
  LocationRecord,
  SupplierRecord,
  UnitConversionRecord,
  UnitRecord,
} from '../types'

const asOptions = (rows: { id: string; name: string; code?: string | null }[] | undefined) =>
  (rows ?? []).map((row) => ({
    value: row.id,
    label: row.code ? `${row.name} (${row.code})` : row.name,
  }))

const activeStatus = (active: boolean) => (
  <StatusChip status={active ? 'ACTIVE' : 'INACTIVE'} />
)

const KitchenMasters: React.FC = () => {
  const [tab, setTab] = useState(0)
  const { canManageIngredients } = useKitchenCapabilities()

  const locations = useLocations()
  const units = useUnits()
  const conversions = useUnitConversions()
  const suppliers = useSuppliers()
  const categories = useIngredientCategories()
  const ingredients = useIngredients()
  const ingredientConversions = useIngredientConversions()

  const unitOptions = asOptions(units.data)
  const categoryOptions = asOptions(categories.data)
  const ingredientOptions = asOptions(ingredients.data)

  const unitCode = (id?: string | null) =>
    units.data?.find((unit) => unit.id === id)?.code || id || '—'
  const categoryName = (id: string) =>
    categories.data?.find((category) => category.id === id)?.name || id
  const ingredientName = (id: string) =>
    ingredients.data?.find((item) => item.id === id)?.name || id

  const locationFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'description', label: 'Description' },
    {
      name: 'location_type',
      label: 'Location type',
      type: 'select',
      options: [
        { value: 'STORE', label: 'Store' },
        { value: 'KITCHEN', label: 'Kitchen' },
      ],
      required: true,
    },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]
  const locationColumns: KitchenColumn<LocationRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'location_type', label: 'Type' },
    { key: 'description', label: 'Description', render: (row) => row.description || '—' },
    { key: 'is_active', label: 'Status', render: (row) => activeStatus(row.is_active) },
  ]

  const unitFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]
  const unitColumns: KitchenColumn<UnitRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'is_active', label: 'Status', render: (row) => activeStatus(row.is_active) },
  ]

  const conversionFields: FieldDef[] = [
    { name: 'from_unit_id', label: 'From unit', type: 'select', options: unitOptions, required: true },
    { name: 'to_unit_id', label: 'To unit', type: 'select', options: unitOptions, required: true },
    { name: 'factor', label: 'Factor', type: 'number', required: true, helper: '1 from unit = factor to units' },
  ]
  const conversionColumns: KitchenColumn<UnitConversionRecord>[] = [
    { key: 'from_unit_id', label: 'From', render: (row) => unitCode(row.from_unit_id) },
    { key: 'to_unit_id', label: 'To', render: (row) => unitCode(row.to_unit_id) },
    { key: 'factor', label: 'Factor', align: 'right', render: (row) => <NumberCell value={row.factor} /> },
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
  const supplierColumns: KitchenColumn<SupplierRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'contact_person', label: 'Contact', render: (row) => row.contact_person || '—' },
    { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
    { key: 'email', label: 'Email', render: (row) => row.email || '—' },
    { key: 'is_active', label: 'Status', render: (row) => activeStatus(row.is_active) },
  ]

  const categoryFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'description', label: 'Description' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]
  const categoryColumns: KitchenColumn<CategoryRecord>[] = [
    { key: 'name', label: 'Name' },
    { key: 'code', label: 'Code' },
    { key: 'description', label: 'Description', render: (row) => row.description || '—' },
    { key: 'is_active', label: 'Status', render: (row) => activeStatus(row.is_active) },
  ]

  const ingredientFields: FieldDef[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'category_id', label: 'Category', type: 'select', options: categoryOptions },
    { name: 'base_unit_id', label: 'Base unit', type: 'select', options: unitOptions, required: true },
    { name: 'purchase_unit_id', label: 'Purchase unit', type: 'select', options: unitOptions },
    { name: 'description', label: 'Description' },
    { name: 'minimum_stock', label: 'Minimum stock', type: 'number' },
    { name: 'reorder_level', label: 'Reorder level', type: 'number' },
    { name: 'maximum_stock', label: 'Maximum stock', type: 'number' },
    { name: 'standard_cost', label: 'Standard cost', type: 'number' },
    { name: 'shelf_life_days', label: 'Shelf life (days)', type: 'number' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]
  const ingredientDefaults: Record<string, unknown> = {
    is_active: true,
    minimum_stock: 0,
    reorder_level: 0,
    maximum_stock: 0,
    standard_cost: 0,
  }
  const ingredientColumns: KitchenColumn<IngredientRecord>[] = [
    { key: 'name', label: 'Ingredient' },
    { key: 'code', label: 'Code' },
    {
      key: 'category_name',
      label: 'Category',
      render: (row) => row.category_name || (row.category_id ? categoryName(row.category_id) : '—'),
    },
    { key: 'base_unit_code', label: 'Base unit', render: (row) => row.base_unit_code || unitCode(row.base_unit_id) },
    { key: 'reorder_level', label: 'Reorder level', align: 'right', render: (row) => <NumberCell value={row.reorder_level} /> },
    { key: 'standard_cost', label: 'Std cost', align: 'right', render: (row) => <NumberCell value={row.standard_cost} /> },
    { key: 'is_active', label: 'Status', render: (row) => activeStatus(row.is_active) },
  ]

  const ingredientConversionFields: FieldDef[] = [
    { name: 'ingredient_id', label: 'Ingredient', type: 'select', options: ingredientOptions, required: true },
    { name: 'from_unit_id', label: 'From unit', type: 'select', options: unitOptions, required: true },
    { name: 'to_unit_id', label: 'To unit', type: 'select', options: unitOptions, required: true },
    { name: 'factor', label: 'Factor', type: 'number', required: true },
  ]
  const ingredientConversionColumns: KitchenColumn<IngredientConversionRecord>[] = [
    { key: 'ingredient_id', label: 'Ingredient', render: (row) => ingredientName(row.ingredient_id) },
    { key: 'from_unit_id', label: 'From', render: (row) => unitCode(row.from_unit_id) },
    { key: 'to_unit_id', label: 'To', render: (row) => unitCode(row.to_unit_id) },
    { key: 'factor', label: 'Factor', align: 'right', render: (row) => <NumberCell value={row.factor} /> },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen masters"
        subtitle="Locations, units, suppliers and the ingredient catalog shared by every kitchen module."
      />
      <Alert severity="info" sx={{ mb: 3 }}>
        Units and conversions drive recipe scaling; published recipe versions never change.
      </Alert>

      <Tabs
        value={tab}
        onChange={(_, value: number) => setTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 3 }}
      >
        <Tab label="Locations" />
        <Tab label="Units" />
        <Tab label="Unit conversions" />
        <Tab label="Suppliers" />
        <Tab label="Ingredient categories" />
        <Tab label="Ingredients" />
        <Tab label="Ingredient conversions" />
      </Tabs>

      {tab === 0 && (
        <KitchenEntityManager
          title="Locations"
          rows={locations.data ?? []}
          loading={locations.isLoading}
          error={locations.error}
          columns={locationColumns}
          fields={locationFields}
          path="/masters/locations"
          defaults={{ location_type: 'KITCHEN', is_active: true }}
          canWrite={canManageIngredients}
          canEdit={canManageIngredients}
          canDelete={false}
          onRefresh={() => { void locations.refetch() }}
        />
      )}

      {tab === 1 && (
        <KitchenEntityManager
          title="Units"
          rows={units.data ?? []}
          loading={units.isLoading}
          error={units.error}
          columns={unitColumns}
          fields={unitFields}
          path="/masters/units"
          defaults={{ is_active: true }}
          canWrite={canManageIngredients}
          canEdit={canManageIngredients}
          canDelete={canManageIngredients}
          onRefresh={() => { void units.refetch() }}
        />
      )}

      {tab === 2 && (
        <KitchenEntityManager
          title="Unit conversions"
          rows={conversions.data ?? []}
          loading={conversions.isLoading}
          error={conversions.error}
          columns={conversionColumns}
          fields={conversionFields}
          path="/masters/conversions"
          canWrite={canManageIngredients}
          canEdit={false}
          canDelete={canManageIngredients}
          onRefresh={() => { void conversions.refetch() }}
        />
      )}

      {tab === 3 && (
        <KitchenEntityManager
          title="Suppliers"
          rows={suppliers.data ?? []}
          loading={suppliers.isLoading}
          error={suppliers.error}
          columns={supplierColumns}
          fields={supplierFields}
          path="/masters/suppliers"
          defaults={{ is_active: true }}
          canWrite={canManageIngredients}
          canEdit={canManageIngredients}
          canDelete={canManageIngredients}
          onRefresh={() => { void suppliers.refetch() }}
        />
      )}

      {tab === 4 && (
        <KitchenEntityManager
          title="Ingredient categories"
          rows={categories.data ?? []}
          loading={categories.isLoading}
          error={categories.error}
          columns={categoryColumns}
          fields={categoryFields}
          path="/masters/ingredient-categories"
          defaults={{ is_active: true }}
          canWrite={canManageIngredients}
          canEdit={canManageIngredients}
          canDelete={canManageIngredients}
          onRefresh={() => { void categories.refetch() }}
        />
      )}

      {tab === 5 && (
        <KitchenEntityManager
          title="Ingredients"
          rows={ingredients.data ?? []}
          loading={ingredients.isLoading}
          error={ingredients.error}
          columns={ingredientColumns}
          fields={ingredientFields}
          defaults={ingredientDefaults}
          path="/masters/ingredients"
          canWrite={canManageIngredients}
          canEdit={canManageIngredients}
          canDelete={canManageIngredients}
          onRefresh={() => { void ingredients.refetch() }}
        />
      )}

      {tab === 6 && (
        <KitchenEntityManager
          title="Ingredient conversions"
          rows={ingredientConversions.data ?? []}
          loading={ingredientConversions.isLoading}
          error={ingredientConversions.error}
          columns={ingredientConversionColumns}
          fields={ingredientConversionFields}
          path="/masters/ingredient-conversions"
          canWrite={canManageIngredients}
          canEdit={false}
          canDelete={canManageIngredients}
          onRefresh={() => { void ingredientConversions.refetch() }}
        />
      )}
    </Box>
  )
}

export default KitchenMasters
