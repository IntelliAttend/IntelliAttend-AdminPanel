import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { Trash2 } from 'lucide-react'
import DocumentLineEditor, { type LineFieldDef } from '../components/DocumentLineEditor'
import {
  KitchenTable,
  NumberCell,
  PageHeader,
  StatusChip,
  type KitchenColumn,
} from '../components/KitchenUi'
import {
  useIngredients,
  useKitchenCapabilities,
  useKitchenWrite,
  useRecipe,
  useRecipes,
  useUnits,
} from '../hooks/useKitchen'
import type {
  RecipeIngredientRecord,
  RecipeRecord,
  RecipeVersionRecord,
} from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type IngredientLine = {
  ingredient_id: string
  unit_id: string
  quantity: string
  preparation_notes: string
}

type CreateForm = {
  name: string
  code: string
  description: string
  category: string
  instructions: string
  base_servings: string
  effective_from: string
  is_active: boolean
}

type EditForm = {
  name: string
  code: string
  description: string
  category: string
  instructions: string
  base_servings: string
  is_active: boolean
}

type VersionForm = {
  effective_from: string
  notes: string
  publish: boolean
}

interface Snack {
  message: string
  severity: 'success' | 'error'
}

const blankLine = (): IngredientLine => ({
  ingredient_id: '',
  unit_id: '',
  quantity: '',
  preparation_notes: '',
})

const toIngredientPayload = (lines: IngredientLine[]) =>
  lines
    .filter((line) => line.ingredient_id && line.unit_id && Number(line.quantity) > 0)
    .map((line) => ({
      ingredient_id: line.ingredient_id,
      unit_id: line.unit_id,
      quantity: Number(line.quantity),
      preparation_notes: line.preparation_notes || undefined,
    }))

const KitchenRecipes: React.FC = () => {
  const { canManageRecipes } = useKitchenCapabilities()
  const write = useKitchenWrite()
  const recipes = useRecipes()
  const ingredients = useIngredients()
  const units = useUnits()

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreateForm>({
    name: '',
    code: '',
    description: '',
    category: 'MAIN',
    instructions: '',
    base_servings: '',
    effective_from: '',
    is_active: true,
  })
  const [createLines, setCreateLines] = useState<IngredientLine[]>([blankLine()])

  const [editRecipe, setEditRecipe] = useState<RecipeRecord | null>(null)
  const [editForm, setEditForm] = useState<EditForm>({
    name: '',
    code: '',
    description: '',
    category: '',
    instructions: '',
    base_servings: '',
    is_active: true,
  })

  const [versionRecipeId, setVersionRecipeId] = useState<string | null>(null)
  const [versionForm, setVersionForm] = useState<VersionForm>({
    effective_from: '',
    notes: '',
    publish: false,
  })
  const [versionLines, setVersionLines] = useState<IngredientLine[]>([blankLine()])
  const detail = useRecipe(versionRecipeId)

  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<Snack | null>(null)

  const ingredientOptions = (ingredients.data || []).map((item) => ({
    value: item.id,
    label: `${item.name}${item.code ? ` (${item.code})` : ''}`,
  }))
  const unitOptions = (units.data || []).map((unit) => ({ value: unit.id, label: unit.code || unit.name }))

  const ingredientFields: LineFieldDef[] = [
    { name: 'ingredient_id', label: 'Ingredient', type: 'select', options: ingredientOptions, required: true },
    { name: 'unit_id', label: 'Unit', type: 'select', options: unitOptions, required: true },
    { name: 'quantity', label: 'Quantity', type: 'number', required: true },
    { name: 'preparation_notes', label: 'Prep notes' },
  ]

  const setCreateField = <K extends keyof CreateForm>(key: K, value: CreateForm[K]) =>
    setCreateForm((current) => ({ ...current, [key]: value }))
  const setEditField = <K extends keyof EditForm>(key: K, value: EditForm[K]) =>
    setEditForm((current) => ({ ...current, [key]: value }))
  const setVersionField = <K extends keyof VersionForm>(key: K, value: VersionForm[K]) =>
    setVersionForm((current) => ({ ...current, [key]: value }))

  const openCreate = () => {
    setCreateForm({
      name: '',
      code: '',
      description: '',
      category: 'MAIN',
      instructions: '',
      base_servings: '',
      effective_from: '',
      is_active: true,
    })
    setCreateLines([blankLine()])
    setSnack(null)
    setCreateOpen(true)
  }

  const openEdit = (recipe: RecipeRecord) => {
    setEditRecipe(recipe)
    setEditForm({
      name: recipe.name,
      code: recipe.code,
      description: recipe.description || '',
      category: recipe.category || '',
      instructions: recipe.instructions || '',
      base_servings: String(recipe.base_servings),
      is_active: recipe.is_active,
    })
    setSnack(null)
  }

  const openVersions = (recipeId: string) => {
    setVersionRecipeId(recipeId)
    setVersionForm({ effective_from: '', notes: '', publish: false })
    setVersionLines([blankLine()])
    setSnack(null)
  }

  const ingredientName = (id: string) => ingredients.data?.find((item) => item.id === id)?.name || id

  const createRecipe = async () => {
    if (!createForm.name || !createForm.code || Number(createForm.base_servings) <= 0) {
      setSnack({ message: 'Name, code and base servings are required', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/recipes', {
        name: createForm.name,
        code: createForm.code,
        description: createForm.description || undefined,
        category: createForm.category || 'MAIN',
        instructions: createForm.instructions || null,
        base_servings: Number(createForm.base_servings),
        is_active: createForm.is_active,
        effective_from: createForm.effective_from || undefined,
        ingredients: toIngredientPayload(createLines),
      })
      setSnack({ message: 'Recipe created', severity: 'success' })
      setCreateOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const saveMetadata = async () => {
    if (!editRecipe) return
    if (!editForm.name || !editForm.code || Number(editForm.base_servings) <= 0) {
      setSnack({ message: 'Name, code and base servings are required', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('put', `/recipes/${editRecipe.id}`, {
        name: editForm.name,
        code: editForm.code,
        description: editForm.description || null,
        category: editForm.category || null,
        instructions: editForm.instructions || null,
        base_servings: Number(editForm.base_servings),
        is_active: editForm.is_active,
      })
      setSnack({ message: 'Recipe updated', severity: 'success' })
      setEditRecipe(null)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const deleteRecipe = async (recipe: RecipeRecord) => {
    if (!window.confirm(`Delete recipe "${recipe.name}"? This cannot be undone.`)) return
    setBusy(true)
    try {
      await write('delete', `/recipes/${recipe.id}`)
      setSnack({ message: 'Recipe deleted', severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const publishVersion = async (recipeId: string, version: RecipeVersionRecord) => {
    setBusy(true)
    try {
      await write('post', `/recipes/${recipeId}/versions/${version.id}/publish`)
      setSnack({ message: `Version ${version.version_no} published`, severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const createVersion = async () => {
    if (!versionRecipeId) return
    setBusy(true)
    try {
      await write('post', `/recipes/${versionRecipeId}/versions`, {
        effective_from: versionForm.effective_from || undefined,
        notes: versionForm.notes || undefined,
        publish: versionForm.publish,
        ingredients: toIngredientPayload(versionLines),
      })
      setSnack({ message: 'Recipe version created', severity: 'success' })
      setVersionForm({ effective_from: '', notes: '', publish: false })
      setVersionLines([blankLine()])
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const columns: KitchenColumn<RecipeRecord>[] = [
    { key: 'name', label: 'Recipe' },
    { key: 'code', label: 'Code' },
    { key: 'category', label: 'Category', render: (row) => row.category || '—' },
    {
      key: 'base_servings',
      label: 'Base servings',
      align: 'right',
      render: (row) => <NumberCell value={row.base_servings} />,
    },
    {
      key: 'current_version',
      label: 'Current version',
      render: (row) =>
        row.current_version ? (
          <Stack direction="row" spacing={1} alignItems="center">
            <span>v{row.current_version.version_no}</span>
            <StatusChip status={row.current_version.status} />
          </Stack>
        ) : (
          '—'
        ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (row) => <StatusChip status={row.is_active ? 'ACTIVE' : 'INACTIVE'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          <Button size="small" onClick={() => openVersions(row.id)}>
            Versions
          </Button>
          {canManageRecipes && (
            <>
              <Button size="small" onClick={() => openEdit(row)} disabled={busy}>
                Edit
              </Button>
              <Button
                size="small"
                color="error"
                startIcon={<Trash2 size={13} />}
                onClick={() => deleteRecipe(row)}
                disabled={busy}
              >
                Delete
              </Button>
            </>
          )}
        </Stack>
      ),
    },
  ]

  const ingredientColumns: KitchenColumn<RecipeIngredientRecord>[] = [
    { key: 'ingredient', label: 'Ingredient', render: (row) => row.ingredient_name || ingredientName(row.ingredient_id) },
    { key: 'unit', label: 'Unit', render: (row) => row.unit_code || row.unit_id },
    {
      key: 'quantity',
      label: 'Quantity',
      align: 'right',
      render: (row) => <NumberCell value={row.quantity} />,
    },
    { key: 'notes', label: 'Prep notes', render: (row) => row.preparation_notes || '—' },
  ]

  const versionColumns: KitchenColumn<RecipeVersionRecord>[] = [
    {
      key: 'version_no',
      label: 'Version',
      render: (row) => `v${row.version_no}`,
    },
    { key: 'effective_from', label: 'Effective from', render: (row) => row.effective_from || '—' },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'notes', label: 'Notes', render: (row) => row.notes || '—' },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) =>
        row.status === 'DRAFT' && canManageRecipes ? (
          <Button size="small" onClick={() => publishVersion(versionRecipeId || '', row)} disabled={busy}>
            Publish
          </Button>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen recipes"
        subtitle="Recipe masters with ingredient lines and version history. Published versions are immutable."
        actions={
          canManageRecipes ? (
            <Button variant="contained" onClick={openCreate}>
              New recipe
            </Button>
          ) : undefined
        }
      />

      {(ingredients.isError || units.isError) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {apiErrorMessage(ingredients.error || units.error)}
        </Alert>
      )}

      <KitchenTable<RecipeRecord>
        rows={recipes.data || []}
        columns={columns}
        rowKey={(row) => row.id}
        loading={recipes.isLoading}
        error={recipes.error}
        emptyText="No recipes yet."
        pageSize={25}
      />

      <Dialog aria-labelledby="dialog-title-1" open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="md">
        <DialogTitle id="dialog-title-1">New recipe</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField
              size="small"
              label="Name"
              value={createForm.name}
              onChange={(event) => setCreateField('name', event.target.value)}
              required
            />
            <TextField
              size="small"
              label="Code"
              value={createForm.code}
              onChange={(event) => setCreateField('code', event.target.value)}
              required
            />
            <TextField
              size="small"
              label="Category (use SNACK for snacks)"
              value={createForm.category}
              onChange={(event) => setCreateField('category', event.target.value)}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label="Preparation instructions"
              value={createForm.instructions}
              onChange={(event) => setCreateField('instructions', event.target.value)}
            />
            <TextField
              size="small"
              type="number"
              label="Base servings"
              value={createForm.base_servings}
              onChange={(event) => setCreateField('base_servings', event.target.value)}
              inputProps={{ min: 0.0001, step: 'any' }}
              required
            />
            <TextField
              size="small"
              type="date"
              label="Effective from"
              value={createForm.effective_from}
              onChange={(event) => setCreateField('effective_from', event.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={createForm.is_active}
                  onChange={(event) => setCreateField('is_active', event.target.checked)}
                />
              }
              label="Active"
            />
          </Box>
          <TextField
            size="small"
            label="Description"
            value={createForm.description}
            onChange={(event) => setCreateField('description', event.target.value)}
            multiline
            minRows={2}
          />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Ingredients
          </Typography>
          <DocumentLineEditor<IngredientLine>
            lines={createLines}
            fields={ingredientFields}
            defaults={blankLine()}
            onChange={setCreateLines}
            addLabel="Add ingredient"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={createRecipe} disabled={busy}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={Boolean(editRecipe)} onClose={() => setEditRecipe(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">Edit recipe metadata</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField
              size="small"
              label="Name"
              value={editForm.name}
              onChange={(event) => setEditField('name', event.target.value)}
              required
            />
            <TextField
              size="small"
              label="Code"
              value={editForm.code}
              onChange={(event) => setEditField('code', event.target.value)}
              required
            />
            <TextField
              size="small"
              label="Category (use SNACK for snacks)"
              value={editForm.category}
              onChange={(event) => setEditField('category', event.target.value)}
            />
            <TextField
              size="small"
              multiline
              minRows={2}
              label="Preparation instructions"
              value={editForm.instructions}
              onChange={(event) => setEditField('instructions', event.target.value)}
            />
            <TextField
              size="small"
              type="number"
              label="Base servings"
              value={editForm.base_servings}
              onChange={(event) => setEditField('base_servings', event.target.value)}
              inputProps={{ min: 0.0001, step: 'any' }}
              required
            />
          </Box>
          <TextField
            size="small"
            label="Description"
            value={editForm.description}
            onChange={(event) => setEditField('description', event.target.value)}
            multiline
            minRows={2}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={editForm.is_active}
                onChange={(event) => setEditField('is_active', event.target.checked)}
              />
            }
            label="Active"
          />
          <Alert severity="info">
            Ingredients are versioned. Use the Versions dialog to add a new ingredient set.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditRecipe(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveMetadata} disabled={busy}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3"
        open={Boolean(versionRecipeId)}
        onClose={() => setVersionRecipeId(null)}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle id="dialog-title-3">Versions · {detail.data?.name || 'Recipe'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          {detail.isLoading && <Typography variant="body2">Loading recipe…</Typography>}
          {detail.isError && <Alert severity="error">{apiErrorMessage(detail.error)}</Alert>}

          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Current ingredients
          </Typography>
          <KitchenTable<RecipeIngredientRecord>
            rows={detail.data?.ingredients || []}
            columns={ingredientColumns}
            rowKey={(row) => row.id}
            loading={detail.isLoading}
            error={detail.error}
            emptyText="No ingredient lines on this recipe."
            pageSize={5}
          />

          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Version history
          </Typography>
          <KitchenTable<RecipeVersionRecord>
            rows={detail.data?.versions || []}
            columns={versionColumns}
            rowKey={(row) => row.id}
            loading={detail.isLoading}
            error={detail.error}
            emptyText="No versions recorded yet."
            pageSize={5}
          />

          {canManageRecipes && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                New version
              </Typography>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
                <TextField
                  size="small"
                  type="date"
                  label="Effective from"
                  value={versionForm.effective_from}
                  onChange={(event) => setVersionField('effective_from', event.target.value)}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  size="small"
                  label="Notes"
                  value={versionForm.notes}
                  onChange={(event) => setVersionField('notes', event.target.value)}
                />
              </Box>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={versionForm.publish}
                    onChange={(event) => setVersionField('publish', event.target.checked)}
                  />
                }
                label="Publish immediately"
              />
              <DocumentLineEditor<IngredientLine>
                lines={versionLines}
                fields={ingredientFields}
                defaults={blankLine()}
                onChange={setVersionLines}
                addLabel="Add ingredient"
              />
              <Button variant="contained" onClick={createVersion} disabled={busy} sx={{ alignSelf: 'flex-start' }}>
                Create version
              </Button>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setVersionRecipeId(null)}>Close</Button>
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

export default KitchenRecipes
