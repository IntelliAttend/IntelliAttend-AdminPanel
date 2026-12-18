import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Download, Plus, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import DocumentLineEditor from '../components/DocumentLineEditor'
import KitchenEntityManager from '../components/KitchenEntityManager'
import { KitchenTable, PageHeader, StatusChip } from '../components/KitchenUi'
import type { KitchenColumn } from '../components/KitchenUi'
import {
  useHostelOptions,
  useKitchenCapabilities,
  useKitchenWrite,
  useMealCounts,
  useMealPlans,
  useMealSessions,
  useMenus,
  useRecipes,
  useIngredients,
  useUnits,
  useSnackReport,
} from '../hooks/useKitchen'
import type { DayPlanResult, MealSessionRecord, MenuRecord, RecipeRecord, SnackReportRecord } from '../types'
import { MEAL_TYPES, SNACK_SESSION_TYPES, mealLabel } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import { downloadCsv, todayIso } from '../utils/format'

type MenuLine = { recipe_id: string; display_order: string }
type IngredientLine = { ingredient_id: string; unit_id: string; quantity: string; preparation_notes: string }

const addDays = (iso: string, days: number) => {
  const value = new Date(`${iso}T00:00:00`)
  value.setDate(value.getDate() + days)
  return value.toISOString().slice(0, 10)
}

const KitchenSnacks = () => {
  const navigate = useNavigate()
  const write = useKitchenWrite()
  const { canManageMenus, canManageRecipes, canManageIngredients, canManagePlans, canViewReports } = useKitchenCapabilities()
  const [tab, setTab] = useState(0)
  const [notice, setNotice] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const sessions = useMealSessions()
  const hostels = useHostelOptions()
  const menus = useMenus()
  const recipes = useRecipes()
  const ingredients = useIngredients()
  const units = useUnits()

  const [planDate, setPlanDate] = useState(addDays(todayIso(), 1))
  const [hostelId, setHostelId] = useState('')
  const counts = useMealCounts({ dateFrom: planDate, dateTo: planDate, hostelId: hostelId || undefined })
  const plans = useMealPlans({ dateFrom: planDate, dateTo: planDate, hostelId: hostelId || undefined })

  const [reportFrom, setReportFrom] = useState(addDays(todayIso(), -30))
  const [reportTo, setReportTo] = useState(todayIso())
  const [reportGranularity, setReportGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [reportSession, setReportSession] = useState('')
  const [reportItem, setReportItem] = useState('')
  const report = useSnackReport({
    dateFrom: reportFrom,
    dateTo: reportTo,
    granularity: reportGranularity,
    session: reportSession || undefined,
    snackItem: reportItem || undefined,
  })

  // ── Snack menu form ────────────────────────────────────────────────────
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuEditing, setMenuEditing] = useState<MenuRecord | null>(null)
  const [menuForm, setMenuForm] = useState({
    name: '',
    hostel_id: '',
    meal_type: 'MORNING_SNACK',
    schedule_type: 'WEEKLY',
    menu_date: todayIso(),
    day_of_week: 0,
    notes: '',
  })
  const [menuLines, setMenuLines] = useState<MenuLine[]>([{ recipe_id: '', display_order: '1' }])

  const openMenu = (row?: MenuRecord) => {
    setMenuEditing(row ?? null)
    setMenuForm(
      row
        ? {
            name: row.name,
            hostel_id: row.hostel_id || '',
            meal_type: row.meal_type,
            schedule_type: row.schedule_type,
            menu_date: row.menu_date || todayIso(),
            day_of_week: row.day_of_week,
            notes: row.notes || '',
          }
        : {
            name: '',
            hostel_id: hostelId,
            meal_type: 'MORNING_SNACK',
            schedule_type: 'WEEKLY',
            menu_date: planDate,
            day_of_week: 0,
            notes: '',
          },
    )
    setMenuLines(
      row && row.items.length
        ? row.items.map((item) => ({ recipe_id: item.recipe_id, display_order: String(item.display_order) }))
        : [{ recipe_id: '', display_order: '1' }],
    )
    setMenuOpen(true)
  }

  const saveMenu = async () => {
    if (!menuForm.name.trim()) {
      setNotice({ message: 'Menu name is required', severity: 'error' })
      return
    }
    const validLines = menuLines.filter((line) => line.recipe_id)
    if (!validLines.length) {
      setNotice({ message: 'Add at least one snack item', severity: 'error' })
      return
    }
    const payload = {
      ...menuForm,
      hostel_id: menuForm.hostel_id || null,
      menu_date: menuForm.schedule_type === 'DATED' ? menuForm.menu_date : null,
    }
    try {
      const saved = menuEditing
        ? await write<MenuRecord>('put', `/menus/${menuEditing.id}`, payload)
        : await write<MenuRecord>('post', '/menus', payload)
      if (menuEditing) {
        await Promise.all(menuEditing.items.map((item) => write('delete', `/menu-items/${item.id}`)))
      }
      await Promise.all(
        validLines.map((line, index) =>
          write('post', `/menus/${saved.id}/items`, {
            recipe_id: line.recipe_id,
            display_order: Number(line.display_order) || index + 1,
          }),
        ),
      )
      setMenuOpen(false)
      setNotice({ message: 'Snack menu saved', severity: 'success' })
    } catch (err) {
      setNotice({ message: apiErrorMessage(err), severity: 'error' })
    }
  }

  // ── Snack recipe form ──────────────────────────────────────────────────
  const [recipeOpen, setRecipeOpen] = useState(false)
  const [recipeForm, setRecipeForm] = useState({ name: '', code: '', base_servings: '100', instructions: '' })
  const [recipeLines, setRecipeLines] = useState<IngredientLine[]>([
    { ingredient_id: '', unit_id: '', quantity: '', preparation_notes: '' },
  ])

  const saveSnackRecipe = async () => {
    const valid = recipeLines.filter((line) => line.ingredient_id && line.unit_id && line.quantity)
    if (!recipeForm.name.trim() || !recipeForm.code.trim() || !valid.length) {
      setNotice({ message: 'Name, code and at least one ingredient are required', severity: 'error' })
      return
    }
    try {
      await write<RecipeRecord>('post', '/recipes', {
        name: recipeForm.name,
        code: recipeForm.code,
        category: 'SNACK',
        base_servings: Number(recipeForm.base_servings),
        instructions: recipeForm.instructions || null,
        ingredients: valid.map((line) => ({
          ingredient_id: line.ingredient_id,
          unit_id: line.unit_id,
          quantity: Number(line.quantity),
          preparation_notes: line.preparation_notes || null,
        })),
      })
      setRecipeOpen(false)
      setRecipeForm({ name: '', code: '', base_servings: '100', instructions: '' })
      setRecipeLines([{ ingredient_id: '', unit_id: '', quantity: '', preparation_notes: '' }])
      setNotice({ message: 'Snack recipe created', severity: 'success' })
    } catch (err) {
      setNotice({ message: apiErrorMessage(err), severity: 'error' })
    }
  }

  // ── Snack counts and whole-day planning ────────────────────────────────
  const [countOpen, setCountOpen] = useState(false)
  const [countForm, setCountForm] = useState<Record<string, string>>({})
  const [planning, setPlanning] = useState(false)

  const countBySession = useMemo(() => {
    const map: Record<string, number> = {}
    counts.data?.forEach((row) => {
      map[row.meal_type] = row.confirmed_count ?? row.expected_count
    })
    return map
  }, [counts.data])

  const openCounts = () => {
    const form: Record<string, string> = {}
    MEAL_TYPES.forEach((code) => {
      form[code] = String(countBySession[code] ?? 0)
    })
    setCountForm(form)
    setCountOpen(true)
  }

  const saveCounts = async () => {
    try {
      await Promise.all(
        SNACK_SESSION_TYPES.map((code) =>
          write('post', '/meal-counts', {
            hostel_id: hostelId || null,
            count_date: planDate,
            meal_type: code,
            expected_count: Number(countForm[code] || 0),
            status: 'DRAFT',
            notes: 'Snack expected count',
          }),
        ),
      )
      setCountOpen(false)
      setNotice({ message: 'Snack counts saved', severity: 'success' })
    } catch (err) {
      setNotice({ message: apiErrorMessage(err), severity: 'error' })
    }
  }

  const planAllSessions = async () => {
    setPlanning(true)
    try {
      const expected_counts: Record<string, number> = {}
      MEAL_TYPES.forEach((code) => {
        expected_counts[code] = Number(countForm[code] ?? countBySession[code] ?? 0)
      })
      const result = await write<DayPlanResult>('post', '/meal-plans/generate-day', {
        plan_date: planDate,
        hostel_id: hostelId || null,
        expected_counts,
      })
      setNotice({ message: `Planned ${result.plans.length} sessions for ${result.plan_date}`, severity: 'success' })
    } catch (err) {
      setNotice({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setPlanning(false)
    }
  }

  // ── Columns ────────────────────────────────────────────────────────────
  const sessionColumns: KitchenColumn<MealSessionRecord>[] = [
    { key: 'sort_order', label: 'Order', align: 'right' },
    { key: 'code', label: 'Session', render: (row) => mealLabel(row.code) },
    { key: 'label', label: 'Display name' },
    { key: 'is_snack', label: 'Snack', render: (row) => (row.is_snack ? 'Yes' : 'No') },
    { key: 'allow_multiple_items', label: 'Multiple items', render: (row) => (row.allow_multiple_items ? 'Yes' : 'No') },
    { key: 'is_active', label: 'Status', render: (row) => <StatusChip status={row.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
  ]

  const snackMenus = useMemo(
    () => menus.data?.filter((menu) => SNACK_SESSION_TYPES.includes(menu.meal_type as (typeof SNACK_SESSION_TYPES)[number])) ?? [],
    [menus.data],
  )
  const menuColumns: KitchenColumn<MenuRecord>[] = [
    { key: 'name', label: 'Menu' },
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'schedule_type', label: 'Schedule', render: (row) => row.schedule_type },
    { key: 'menu_date', label: 'Date', render: (row) => row.menu_date || '—' },
    { key: 'day_of_week', label: 'Weekday', render: (row) => String(row.day_of_week) },
    { key: 'items', label: 'Items', align: 'right', render: (row) => row.items.length },
    { key: 'is_active', label: 'Status', render: (row) => <StatusChip status={row.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Button size="small" disabled={!canManageMenus} onClick={() => openMenu(row)}>Edit</Button>
          <Button
            size="small"
            color="error"
            disabled={!canManageMenus}
            onClick={async () => {
              if (!window.confirm('Delete this snack menu?')) return
              try {
                await write('delete', `/menus/${row.id}`)
                setNotice({ message: 'Snack menu deleted', severity: 'success' })
              } catch (err) {
                setNotice({ message: apiErrorMessage(err), severity: 'error' })
              }
            }}
          >
            Delete
          </Button>
        </Box>
      ),
    },
  ]

  const snackRecipes = useMemo(() => recipes.data?.filter((recipe) => recipe.category === 'SNACK') ?? [], [recipes.data])
  const recipeColumns: KitchenColumn<RecipeRecord>[] = [
    { key: 'name', label: 'Snack' },
    { key: 'code', label: 'Code' },
    { key: 'base_servings', label: 'Base servings', align: 'right' },
    { key: 'ingredients', label: 'Ingredients', align: 'right', render: (row) => row.ingredients.length },
    { key: 'is_active', label: 'Status', render: (row) => <StatusChip status={row.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
  ]

  const countColumns: KitchenColumn<{ code: (typeof MEAL_TYPES)[number]; expected: number; confirmed: number }>[] = [
    { key: 'code', label: 'Session', render: (row) => mealLabel(row.code) },
    { key: 'expected', label: 'Expected students', align: 'right' },
    { key: 'confirmed', label: 'Served / confirmed', align: 'right' },
  ]
  const countRows = MEAL_TYPES.map((code) => ({
    code,
    expected: countBySession[code] ?? 0,
    confirmed: counts.data?.find((row) => row.meal_type === code)?.confirmed_count ?? 0,
  }))

  const snackPlans = useMemo(
    () => plans.data?.filter((plan) => SNACK_SESSION_TYPES.includes(plan.meal_type as (typeof SNACK_SESSION_TYPES)[number])) ?? [],
    [plans.data],
  )
  const planColumns: KitchenColumn<(typeof snackPlans)[number]>[] = [
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'expected_count', label: 'Expected', align: 'right' },
    { key: 'items', label: 'Snack items', align: 'right', render: (row) => row.items.map((item) => item.recipe_name || item.recipe_id).join(', ') || '—' },
    { key: 'requirements', label: 'Requirement lines', align: 'right', render: (row) => row.requirements.length },
  ]

  const reportColumns: KitchenColumn<SnackReportRecord>[] = [
    { key: 'period', label: 'Period' },
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'snack_item', label: 'Snack item' },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'expected_count', label: 'Expected', align: 'right' },
    { key: 'confirmed_count', label: 'Served', align: 'right' },
    { key: 'required_qty', label: 'Required', align: 'right' },
    { key: 'shortage_qty', label: 'Shortage', align: 'right' },
    { key: 'consumed_qty', label: 'Consumed', align: 'right' },
    { key: 'wastage_qty', label: 'Waste', align: 'right' },
    { key: 'estimated_cost', label: 'Cost', align: 'right' },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Sessions management"
        subtitle="Configure snack sessions, menus, recipes, counts, requirements and reports in the existing kitchen workflow."
        actions={
          <Button size="small" startIcon={<RefreshCw size={14} />} onClick={() => {
            void sessions.refetch(); void menus.refetch(); void recipes.refetch(); void counts.refetch(); void plans.refetch(); void report.refetch()
          }}>
            Refresh
          </Button>
        }
      />

      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto">
          <Tab label="Sessions" />
          <Tab label="Snack menus" />
          <Tab label="Snack recipes" />
          <Tab label="Counts & planning" />
          <Tab label="Requirements" />
          <Tab label="Reports" />
        </Tabs>
      </Paper>

      {tab === 0 && (
        <KitchenEntityManager
          title="Meal sessions"
          rows={sessions.data ?? []}
          loading={sessions.isLoading}
          error={sessions.error}
          columns={sessionColumns}
          fields={[
            { name: 'code', label: 'Session code', type: 'select', options: MEAL_TYPES.map((code) => ({ value: code, label: mealLabel(code) })), createOnly: true, required: true },
            { name: 'label', label: 'Display name', required: true },
            { name: 'sort_order', label: 'Sort order', type: 'number' },
            { name: 'is_snack', label: 'Snack session', type: 'checkbox' },
            { name: 'allow_multiple_items', label: 'Multiple items', type: 'checkbox' },
            { name: 'is_active', label: 'Enabled', type: 'checkbox' },
          ]}
          path="/meal-sessions"
          defaults={{ is_active: true, is_snack: true, allow_multiple_items: true, sort_order: 9 }}
          canWrite={canManageIngredients}
          canDelete={false}
          onRefresh={() => { void sessions.refetch() }}
          emptyText="No meal sessions configured."
        />
      )}

      {tab === 1 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            <Button variant="contained" size="small" startIcon={<Plus size={14} />} disabled={!canManageMenus} onClick={() => openMenu()}>
              New snack menu
            </Button>
          </Box>
          <KitchenTable rows={snackMenus} columns={menuColumns} rowKey={(row) => row.id} loading={menus.isLoading} error={menus.error} emptyText="No snack menus planned yet." />
        </Box>
      )}

      {tab === 2 && (
        <Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1 }}>
            <Alert severity="info" sx={{ flex: 1 }}>
              Snack recipes use the existing recipe versions and ingredient inventory. Base servings drive automatic quantity calculation.
            </Alert>
            <Button variant="contained" size="small" startIcon={<Plus size={14} />} disabled={!canManageRecipes} onClick={() => setRecipeOpen(true)}>
              New snack recipe
            </Button>
          </Box>
          <KitchenTable rows={snackRecipes} columns={recipeColumns} rowKey={(row) => row.id} loading={recipes.isLoading} error={recipes.error} emptyText="No snack recipes yet." />
          <Button size="small" sx={{ mt: 2 }} onClick={() => navigate('/dashboard/kitchen/recipes')}>Open full recipe manager</Button>
        </Box>
      )}

      {tab === 3 && (
        <Box>
          <Paper variant="outlined" sx={{ p: 2, mb: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <TextField size="small" type="date" label="Planning date" value={planDate} onChange={(event) => setPlanDate(event.target.value)} InputLabelProps={{ shrink: true }} />
            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Hostel</InputLabel>
              <Select value={hostelId} label="Hostel" onChange={(event) => setHostelId(event.target.value)}>
                <MenuItem value="">All / scoped hostel</MenuItem>
                {hostels.data?.map((hostel) => <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>)}
              </Select>
            </FormControl>
            <Button size="small" onClick={openCounts}>Enter expected counts</Button>
            <Button size="small" variant="contained" disabled={planning || !canManagePlans} onClick={() => { void planAllSessions() }}>
              {planning ? 'Planning…' : 'Plan all sessions'}
            </Button>
          </Paper>
          <KitchenTable rows={countRows} columns={countColumns} rowKey={(row) => row.code} loading={counts.isLoading} error={counts.error} emptyText="No counts yet." />
        </Box>
      )}

      {tab === 4 && (
        <KitchenTable
          rows={snackPlans}
          columns={planColumns}
          rowKey={(row) => row.id}
          loading={plans.isLoading}
          error={plans.error}
          emptyText="No snack plans for the selected date."
        />
      )}

      {tab === 5 && (
        <Box>
          <Paper variant="outlined" sx={{ p: 2, mb: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
            <TextField size="small" type="date" label="From" value={reportFrom} onChange={(event) => setReportFrom(event.target.value)} InputLabelProps={{ shrink: true }} />
            <TextField size="small" type="date" label="To" value={reportTo} onChange={(event) => setReportTo(event.target.value)} InputLabelProps={{ shrink: true }} />
            <FormControl size="small" sx={{ minWidth: 140 }}>
              <InputLabel>Grouping</InputLabel>
              <Select value={reportGranularity} label="Grouping" onChange={(event) => setReportGranularity(event.target.value as 'daily' | 'weekly' | 'monthly')}>
                <MenuItem value="daily">Daily</MenuItem>
                <MenuItem value="weekly">Weekly</MenuItem>
                <MenuItem value="monthly">Monthly</MenuItem>
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Session</InputLabel>
              <Select value={reportSession} label="Session" onChange={(event) => setReportSession(event.target.value)}>
                <MenuItem value="">All snack sessions</MenuItem>
                {SNACK_SESSION_TYPES.map((code) => <MenuItem key={code} value={code}>{mealLabel(code)}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField size="small" label="Snack item" value={reportItem} onChange={(event) => setReportItem(event.target.value)} />
            <Button size="small" startIcon={<Download size={14} />} disabled={!canViewReports || !report.data?.length} onClick={() => downloadCsv('snack-report.csv', (report.data ?? []).map((row) => ({ ...row })))}>
              Export CSV
            </Button>
          </Paper>
          <KitchenTable rows={report.data ?? []} columns={reportColumns} rowKey={(row) => `${row.period}:${row.meal_type}:${row.snack_item}:${row.ingredient_id}`} loading={report.isLoading} error={report.error} emptyText="No snack records for the selected filters." />
        </Box>
      )}

      {/* Snack menu dialog */}
      <Dialog aria-labelledby="dialog-title-1" open={menuOpen} onClose={() => setMenuOpen(false)} fullWidth maxWidth="md">
        <DialogTitle id="dialog-title-1">{menuEditing ? 'Edit snack menu' : 'New snack menu'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField size="small" label="Menu name" value={menuForm.name} onChange={(event) => setMenuForm({ ...menuForm, name: event.target.value })} required />
          <FormControl size="small" fullWidth>
            <InputLabel>Session</InputLabel>
            <Select value={menuForm.meal_type} label="Session" onChange={(event) => setMenuForm({ ...menuForm, meal_type: event.target.value })}>
              {SNACK_SESSION_TYPES.map((code) => <MenuItem key={code} value={code}>{mealLabel(code)}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth>
            <InputLabel>Schedule</InputLabel>
            <Select value={menuForm.schedule_type} label="Schedule" onChange={(event) => setMenuForm({ ...menuForm, schedule_type: event.target.value })}>
              <MenuItem value="WEEKLY">Weekly template</MenuItem>
              <MenuItem value="DATED">Specific date</MenuItem>
            </Select>
          </FormControl>
          {menuForm.schedule_type === 'DATED' ? (
            <TextField size="small" type="date" label="Menu date" value={menuForm.menu_date} onChange={(event) => setMenuForm({ ...menuForm, menu_date: event.target.value })} InputLabelProps={{ shrink: true }} />
          ) : (
            <FormControl size="small" fullWidth>
              <InputLabel>Day of week</InputLabel>
              <Select value={menuForm.day_of_week} label="Day of week" onChange={(event) => setMenuForm({ ...menuForm, day_of_week: Number(event.target.value) })}>
                {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day, index) => (
                  <MenuItem key={day} value={index}>{day}</MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
          <FormControl size="small" fullWidth>
            <InputLabel>Hostel (optional)</InputLabel>
            <Select value={menuForm.hostel_id} label="Hostel (optional)" onChange={(event) => setMenuForm({ ...menuForm, hostel_id: event.target.value })}>
              <MenuItem value="">All hostels</MenuItem>
              {hostels.data?.map((hostel) => <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Typography variant="subtitle2">Snack items</Typography>
          <DocumentLineEditor
            lines={menuLines}
            fields={[
              { name: 'recipe_id', label: 'Snack recipe', type: 'select', required: true, options: (recipes.data ?? []).map((recipe) => ({ value: recipe.id, label: recipe.name })) },
              { name: 'display_order', label: 'Order', type: 'number' },
            ]}
            defaults={{ recipe_id: '', display_order: String(menuLines.length + 1) }}
            onChange={(lines) => setMenuLines(lines as MenuLine[])}
            addLabel="Add snack item"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMenuOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { void saveMenu() }}>Save menu</Button>
        </DialogActions>
      </Dialog>

      {/* Snack recipe dialog */}
      <Dialog aria-labelledby="dialog-title-2" open={recipeOpen} onClose={() => setRecipeOpen(false)} fullWidth maxWidth="md">
        <DialogTitle id="dialog-title-2">New snack recipe</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField size="small" label="Snack name" value={recipeForm.name} onChange={(event) => setRecipeForm({ ...recipeForm, name: event.target.value })} />
          <TextField size="small" label="Code" value={recipeForm.code} onChange={(event) => setRecipeForm({ ...recipeForm, code: event.target.value })} />
          <TextField size="small" type="number" label="Recipe base servings" value={recipeForm.base_servings} onChange={(event) => setRecipeForm({ ...recipeForm, base_servings: event.target.value })} />
          <TextField size="small" multiline minRows={3} label="Preparation instructions" value={recipeForm.instructions} onChange={(event) => setRecipeForm({ ...recipeForm, instructions: event.target.value })} />
          <Typography variant="subtitle2">Ingredients</Typography>
          <DocumentLineEditor
            lines={recipeLines}
            fields={[
              { name: 'ingredient_id', label: 'Ingredient', type: 'select', required: true, options: (ingredients.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
              { name: 'unit_id', label: 'Unit', type: 'select', required: true, options: (units.data ?? []).map((unit) => ({ value: unit.id, label: unit.code })) },
              { name: 'quantity', label: 'Quantity', type: 'number', required: true },
              { name: 'preparation_notes', label: 'Notes' },
            ]}
            defaults={{ ingredient_id: '', unit_id: '', quantity: '', preparation_notes: '' }}
            onChange={(lines) => setRecipeLines(lines as IngredientLine[])}
            addLabel="Add ingredient"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecipeOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { void saveSnackRecipe() }}>Create recipe</Button>
        </DialogActions>
      </Dialog>

      {/* Expected counts dialog */}
      <Dialog aria-labelledby="dialog-title-3" open={countOpen} onClose={() => setCountOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-3">Expected students by session</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          {MEAL_TYPES.map((code) => (
            <TextField
              key={code}
              size="small"
              type="number"
              label={`${mealLabel(code)} — expected students`}
              value={countForm[code] ?? '0'}
              onChange={(event) => setCountForm({ ...countForm, [code]: event.target.value })}
              InputLabelProps={{ shrink: true }}
              inputProps={{ inputMode: 'numeric', min: 0 }}
            />
          ))}
          <FormControlLabel control={<Switch checked={true} disabled />} label="Snack counts are stored separately from main meals" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCountOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { void saveCounts() }}>Save counts</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default KitchenSnacks
