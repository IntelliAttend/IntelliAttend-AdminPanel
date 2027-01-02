import React, { useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, IconButton, MenuItem, Stack, Switch, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useCreatePlanningGrid, useCreatePlanningPeriod, useDeletePlanningPeriod,
  usePlanningGrids, useUpdatePlanningGrid, useUpdatePlanningPeriod,
  type PlanningGrid, type PlanningGridPayload, type PlanningPeriod,
  type PlanningPeriodPayload,
} from '@hooks/useApi'

const emptyGrid: PlanningGridPayload = { code: '', name: '', scope_type: 'institution', is_default: false }
const emptyPeriod: PlanningPeriodPayload = {
  period_number: 1, label: '', start_time: '09:00', end_time: '09:50', kind: 'class', sort_order: 1,
}

const PlanningGrids: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brand = '#0d9488'

  const { data: grids = [] } = usePlanningGrids()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [gridDialog, setGridDialog] = useState(false)
  const [periodDialog, setPeriodDialog] = useState(false)
  const [editingGrid, setEditingGrid] = useState<PlanningGrid | null>(null)
  const [editingPeriod, setEditingPeriod] = useState<PlanningPeriod | null>(null)
  const [gridForm, setGridForm] = useState<PlanningGridPayload>(emptyGrid)
  const [periodForm, setPeriodForm] = useState<PlanningPeriodPayload>(emptyPeriod)
  const [error, setError] = useState('')

  const createGrid = useCreatePlanningGrid()
  const updateGrid = useUpdatePlanningGrid()
  const createPeriod = useCreatePlanningPeriod()
  const updatePeriod = useUpdatePlanningPeriod()
  const deletePeriod = useDeletePlanningPeriod()

  const selected = grids.find((grid) => grid.id === selectedId) ?? grids[0]

  const openGridForm = (grid?: PlanningGrid) => {
    setError('')
    setEditingGrid(grid || null)
    setGridForm(grid ? {
      code: grid.code, name: grid.name, scope_type: grid.scope_type,
      scope_id: grid.scope_id || null, is_default: grid.is_default,
    } : { ...emptyGrid })
    setGridDialog(true)
  }

  const openPeriodForm = (period?: PlanningPeriod) => {
    setError('')
    setEditingPeriod(period || null)
    setPeriodForm(period ? {
      period_number: period.period_number,
      label: period.label,
      start_time: period.start_time,
      end_time: period.end_time,
      kind: period.kind,
      sort_order: period.sort_order,
    } : { ...emptyPeriod, sort_order: (selected?.periods.length || 0) + 1 })
    setPeriodDialog(true)
  }

  const saveGrid = async () => {
    setError('')
    try {
      if (editingGrid) await updateGrid.mutateAsync({ id: editingGrid.id, payload: gridForm })
      else await createGrid.mutateAsync(gridForm)
      setGridDialog(false)
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save grid')
    }
  }

  // The server clears is_default on all other grids when one is activated.
  const setActiveSchedule = async (grid: PlanningGrid) => {
    setError('')
    try {
      await updateGrid.mutateAsync({
        id: grid.id,
        payload: {
          code: grid.code, name: grid.name, scope_type: grid.scope_type,
          scope_id: grid.scope_id || null, is_default: true,
        },
      })
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to set active schedule')
    }
  }

  const savePeriod = async () => {
    setError('')
    if (!selected) return
    try {
      if (editingPeriod) {
        await updatePeriod.mutateAsync({ gridId: selected.id, periodId: editingPeriod.id, payload: periodForm })
      } else {
        await createPeriod.mutateAsync({ gridId: selected.id, payload: periodForm })
      }
      setPeriodDialog(false)
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save period')
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Planning Grids</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
              The blueprint layer — periods and breaks that timetables, exams and calendars all reference.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Plus size={14} />} onClick={() => openGridForm()}
            sx={{ textTransform: 'none', borderRadius: 2, bgcolor: brand, '&:hover': { bgcolor: '#0f766e' } }}>
            Add grid
          </Button>
        </Box>
      </Reveal>

      <Reveal as="div" delay={0.09} y={9}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '280px 1fr' }, gap: 2 }}>
          <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
            <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${border}` }}>
              <Typography sx={{ fontSize: '0.86rem', fontWeight: 600 }}>Grids ({grids.length})</Typography>
            </Box>
            <Stack spacing={0.5} sx={{ p: 1 }}>
              {grids.length === 0 && <Typography sx={{ p: 1.5, fontSize: '0.78rem', color: 'text.secondary' }}>No grids yet.</Typography>}
              {grids.map((grid) => (
                <Box key={grid.id} onClick={() => setSelectedId(grid.id)}
                  sx={{ p: 1.25, borderRadius: 2, cursor: 'pointer', bgcolor: selectedId === grid.id ? alpha(brand, 0.08) : 'transparent', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{grid.name}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>{grid.code}</Typography>
                  </Box>
                  {grid.is_default && <Chip size="small" label="default" sx={{ fontSize: '0.58rem', height: 18 }} />}
                  <Tooltip title="Set as Active Schedule">
                    <span>
                      <IconButton aria-label={`Set ${grid.name} as Active Schedule`} size="small"
                        disabled={grid.is_default || updateGrid.isPending}
                        onClick={(e) => { e.stopPropagation(); void setActiveSchedule(grid) }}
                        sx={{ color: grid.is_default ? 'success.main' : brand }}>
                        <CheckCircle2 size={13} />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={(e) => { e.stopPropagation(); openGridForm(grid) }} sx={{ color: brand }}><Pencil size={12} /></IconButton></Tooltip>
                </Box>
              ))}
              {error && !gridDialog && !periodDialog && <Alert severity="error" sx={{ fontSize: '0.72rem', mx: 1 }}>{error}</Alert>}
            </Stack>
          </Card>

          <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
            <Box sx={{ px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${border}` }}>
              <Typography sx={{ fontSize: '0.86rem', fontWeight: 600 }}>
                {selected ? `${selected.name} — periods (${selected.periods.length})` : 'Select a grid'}
              </Typography>
              <Button size="small" startIcon={<Plus size={13} />} disabled={!selected} onClick={() => openPeriodForm()}
                sx={{ textTransform: 'none', fontSize: '0.72rem', color: brand }}>Add period</Button>
            </Box>
            {!selected ? (
              <Box sx={{ p: 4, color: 'text.secondary', fontSize: '0.8rem' }}>Choose a grid to see its periods.</Box>
            ) : selected.periods.length === 0 ? (
              <Box sx={{ p: 4, color: 'text.secondary', fontSize: '0.8rem' }}>No periods in this grid.</Box>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>#</TableCell>
                      <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>LABEL</TableCell>
                      <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>WINDOW</TableCell>
                      <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>KIND</TableCell>
                      <TableCell />
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selected.periods.map((period) => (
                      <TableRow key={period.id} hover>
                        <TableCell sx={{ fontSize: '0.78rem' }}>{period.period_number}</TableCell>
                        <TableCell sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{period.label}</TableCell>
                        <TableCell sx={{ fontSize: '0.78rem' }}>{period.start_time}–{period.end_time}</TableCell>
                        <TableCell><Chip size="small" label={period.kind} sx={{ fontSize: '0.6rem', height: 20, bgcolor: alpha(brand, 0.12), color: brand }} /></TableCell>
                        <TableCell>
                          <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => openPeriodForm(period)} sx={{ color: brand }}><Pencil size={12} /></IconButton></Tooltip>
                          <Tooltip title="Delete"><IconButton aria-label="Delete" size="small" onClick={() => deletePeriod.mutate({ gridId: selected.id, periodId: period.id })} sx={{ color: '#ef4444' }}><Trash2 size={12} /></IconButton></Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        </Box>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={gridDialog} onClose={() => setGridDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-1" sx={{ fontSize: '0.95rem', fontWeight: 600 }}>{editingGrid ? 'Edit grid' : 'Add grid'}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField label="Code" value={gridForm.code} onChange={(e) => setGridForm({ ...gridForm, code: e.target.value })} fullWidth size="small" />
            <TextField label="Name" value={gridForm.name} onChange={(e) => setGridForm({ ...gridForm, name: e.target.value })} fullWidth size="small" />
            <TextField select label="Scope" value={gridForm.scope_type || 'institution'} onChange={(e) => setGridForm({ ...gridForm, scope_type: e.target.value })} fullWidth size="small">
              {['institution', 'campus', 'department', 'program'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
            <FormControlLabel
              control={<Switch checked={Boolean(gridForm.is_default)} onChange={(e) => setGridForm({ ...gridForm, is_default: e.target.checked })} />}
              label="Set as Active Schedule"
            />
            {error && <Alert severity="error" sx={{ fontSize: '0.76rem' }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGridDialog(false)} sx={{ fontSize: '0.78rem' }}>Cancel</Button>
          <Button variant="contained" onClick={saveGrid} sx={{ fontSize: '0.78rem', bgcolor: brand }}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={periodDialog} onClose={() => setPeriodDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-2" sx={{ fontSize: '0.95rem', fontWeight: 600 }}>{editingPeriod ? 'Edit period' : 'Add period'}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="#" type="number" value={periodForm.period_number} onChange={(e) => setPeriodForm({ ...periodForm, period_number: Number(e.target.value) })} fullWidth size="small" />
              <TextField label="Label" value={periodForm.label} onChange={(e) => setPeriodForm({ ...periodForm, label: e.target.value })} fullWidth size="small" />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Start" type="time" value={periodForm.start_time} onChange={(e) => setPeriodForm({ ...periodForm, start_time: e.target.value })} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="End" type="time" value={periodForm.end_time} onChange={(e) => setPeriodForm({ ...periodForm, end_time: e.target.value })} fullWidth size="small" InputLabelProps={{ shrink: true }} />
            </Box>
            <TextField select label="Kind" value={periodForm.kind || 'class'} onChange={(e) => setPeriodForm({ ...periodForm, kind: e.target.value })} fullWidth size="small">
              {['class', 'break', 'lab'].map((k) => <MenuItem key={k} value={k}>{k}</MenuItem>)}
            </TextField>
            {error && <Alert severity="error" sx={{ fontSize: '0.76rem' }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPeriodDialog(false)} sx={{ fontSize: '0.78rem' }}>Cancel</Button>
          <Button variant="contained" onClick={savePeriod} sx={{ fontSize: '0.78rem', bgcolor: brand }}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default PlanningGrids
