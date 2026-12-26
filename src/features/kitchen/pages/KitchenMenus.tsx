import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  TextField,
  Typography,
} from '@mui/material'
import { Trash2 } from 'lucide-react'
import KitchenEntityManager, { type FieldDef } from '../components/KitchenEntityManager'
import {
  KitchenTable,
  NumberCell,
  PageHeader,
  StatusChip,
  type KitchenColumn,
} from '../components/KitchenUi'
import {
  useHostelOptions,
  useKitchenCapabilities,
  useKitchenWrite,
  useMenus,
  useRecipes,
} from '../hooks/useKitchen'
import { DAYS_OF_WEEK, MEAL_TYPES, mealLabel } from '../types'
import type { MenuItemRecord, MenuRecord } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

interface Snack {
  message: string
  severity: 'success' | 'error'
}

const KitchenMenus: React.FC = () => {
  const { canManageMenus } = useKitchenCapabilities()
  const write = useKitchenWrite()
  const hostels = useHostelOptions()
  const recipes = useRecipes()
  const [hostelId, setHostelId] = useState('')
  const menus = useMenus(hostelId || undefined)

  const [itemsMenuId, setItemsMenuId] = useState<string | null>(null)
  const [recipeId, setRecipeId] = useState('')
  const [displayOrder, setDisplayOrder] = useState('1')
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<Snack | null>(null)

  const hostelName = (id: string) => hostels.data?.find((hostel) => hostel.id === id)?.name || id
  const recipeName = (id: string) => recipes.data?.find((recipe) => recipe.id === id)?.name || id
  const hostelOptions = (hostels.data || []).map((hostel) => ({ value: hostel.id, label: hostel.name }))
  const activeMenu = menus.data?.find((menu) => menu.id === itemsMenuId)

  const menuFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions, required: true },
    { name: 'name', label: 'Menu name', required: true },
    {
      name: 'day_of_week',
      label: 'Day of week',
      type: 'select',
      options: DAYS_OF_WEEK.map((day, index) => ({ value: index, label: day })),
      required: true,
    },
    {
      name: 'meal_type',
      label: 'Meal / snack session',
      type: 'select',
      options: MEAL_TYPES.map((meal) => ({ value: meal, label: mealLabel(meal) })),
      required: true,
    },
    {
      name: 'schedule_type',
      label: 'Schedule',
      type: 'select',
      options: [
        { value: 'WEEKLY', label: 'Weekly template' },
        { value: 'DATED', label: 'Specific date' },
      ],
    },
    { name: 'menu_date', label: 'Menu date (dated menus)', type: 'date' },
    { name: 'notes', label: 'Notes' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
  ]

  const openItems = (menuId: string) => {
    setItemsMenuId(menuId)
    setRecipeId('')
    setDisplayOrder('1')
    setSnack(null)
  }

  const menuColumns: KitchenColumn<MenuRecord>[] = [
    { key: 'hostel', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'name', label: 'Menu' },
    {
      key: 'day_of_week',
      label: 'Day',
      render: (row) => DAYS_OF_WEEK[row.day_of_week] ?? String(row.day_of_week),
    },
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'schedule_type', label: 'Schedule', render: (row) => row.schedule_type },
    { key: 'menu_date', label: 'Date', render: (row) => row.menu_date || '—' },
    {
      key: 'item_count',
      label: 'Items',
      align: 'right',
      render: (row) => <NumberCell value={row.items.length} />,
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => <StatusChip status={row.is_active ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'items_action',
      label: 'Menu items',
      render: (row) => (
        <Button size="small" onClick={() => openItems(row.id)}>
          Items
        </Button>
      ),
    },
  ]

  const itemColumns: KitchenColumn<MenuItemRecord>[] = [
    {
      key: 'recipe',
      label: 'Recipe',
      render: (row) => row.recipe_name || recipeName(row.recipe_id),
    },
    {
      key: 'display_order',
      label: 'Order',
      align: 'right',
      render: (row) => <NumberCell value={row.display_order} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) =>
        canManageMenus ? (
          <Button
            size="small"
            color="error"
            startIcon={<Trash2 size={13} />}
            onClick={() => removeItem(row)}
            disabled={busy}
          >
            Remove
          </Button>
        ) : (
          '—'
        ),
    },
  ]

  const addItem = async () => {
    if (!activeMenu || !recipeId) {
      setSnack({ message: 'Select a recipe', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', `/menus/${activeMenu.id}/items`, {
        recipe_id: recipeId,
        display_order: Number(displayOrder) || 1,
      })
      setSnack({ message: 'Menu item added', severity: 'success' })
      setRecipeId('')
      setDisplayOrder('1')
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const removeItem = async (item: MenuItemRecord) => {
    if (!window.confirm('Remove this item from the menu?')) return
    setBusy(true)
    try {
      await write('delete', `/menu-items/${item.id}`)
      setSnack({ message: 'Menu item removed', severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen menus"
        subtitle="Weekly recurring menus by hostel, day and meal. Assign recipes to each menu."
      />

      <FormControl size="small" sx={{ minWidth: 220, mb: 2 }}>
        <InputLabel id="kitchen-menu-hostel-filter">Hostel</InputLabel>
        <Select
          labelId="kitchen-menu-hostel-filter"
          label="Hostel"
          value={hostelId}
          onChange={(event) => setHostelId(event.target.value)}
        >
          <MenuItem value="">All hostels</MenuItem>
          {hostelOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {hostels.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {apiErrorMessage(hostels.error)}
        </Alert>
      )}

      <KitchenEntityManager<MenuRecord>
        title="Menus"
        rows={menus.data || []}
        loading={menus.isLoading}
        error={menus.error}
        columns={menuColumns}
        fields={menuFields}
        path="/menus"
        defaults={{ is_active: true, schedule_type: 'WEEKLY', day_of_week: 0 }}
        canWrite={canManageMenus}
        canEdit={canManageMenus}
        canDelete={canManageMenus}
        onRefresh={() => {
          void menus.refetch()
        }}
        emptyText="No menus found for this hostel."
      />

      <Dialog aria-labelledby="dialog-title-1"
        open={Boolean(activeMenu)}
        onClose={() => setItemsMenuId(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle id="dialog-title-1">Menu items · {activeMenu?.name}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Typography variant="body2" color="text.secondary">
            {activeMenu
              ? `${hostelName(activeMenu.hostel_id)} · ${DAYS_OF_WEEK[activeMenu.day_of_week] ?? activeMenu.day_of_week} · ${mealLabel(activeMenu.meal_type)}`
              : ''}
          </Typography>

          <KitchenTable<MenuItemRecord>
            rows={activeMenu?.items || []}
            columns={itemColumns}
            rowKey={(item) => item.id}
            loading={menus.isLoading && Boolean(activeMenu)}
            error={menus.error}
            emptyText="No recipes assigned to this menu yet."
          />

          {canManageMenus && (
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: '1fr', sm: '1fr 140px auto' },
                alignItems: 'center',
              }}
            >
              <FormControl fullWidth size="small">
                <InputLabel id="kitchen-menu-item-recipe">Recipe</InputLabel>
                <Select
                  labelId="kitchen-menu-item-recipe"
                  label="Recipe"
                  value={recipeId}
                  onChange={(event) => setRecipeId(event.target.value)}
                >
                  {(recipes.data || []).map((recipe) => (
                    <MenuItem key={recipe.id} value={recipe.id}>
                      {recipe.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                size="small"
                type="number"
                label="Display order"
                value={displayOrder}
                onChange={(event) => setDisplayOrder(event.target.value)}
                inputProps={{ min: 1 }}
              />
              <Button variant="contained" onClick={addItem} disabled={busy || !recipeId}>
                Add item
              </Button>
            </Box>
          )}
          {recipes.isError && (
            <Alert severity="error">{apiErrorMessage(recipes.error)}</Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setItemsMenuId(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)}>
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}

export default KitchenMenus
