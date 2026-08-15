import {
  Box,
  Typography,
  Button,
  IconButton,
  Tooltip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  Alert,
  Snackbar,
  Switch,
  FormControlLabel,
  useTheme,
  alpha,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  Paper,
} from '@mui/material'
import apiClient from '@shared/lib/apiClient'
import { Plus, Edit, Trash2, RefreshCw, Save } from 'lucide-react'
import React, { useState, useEffect, useCallback } from 'react'

interface SlotDef {
  id: number
  period_number: number
  period_name: string
  start: string
  end: string
  is_break: boolean
  slot_type: string
  sort_order: number
}

const DAYS_LIST = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS_SHORT = {
  Monday: 'MON',
  Tuesday: 'TUE',
  Wednesday: 'WED',
  Thursday: 'THU',
  Friday: 'FRI',
  Saturday: 'SAT',
}

const DEFAULT_SLOTS: SlotDef[] = [
  { id: 1, period_number: 1, period_name: 'Period 1', start: '09:30', end: '10:20', is_break: false, slot_type: 'regular', sort_order: 1 },
  { id: 2, period_number: 2, period_name: 'Period 2', start: '10:20', end: '11:10', is_break: false, slot_type: 'regular', sort_order: 2 },
  { id: 3, period_number: 3, period_name: 'Short Break', start: '11:10', end: '11:20', is_break: true, slot_type: 'break', sort_order: 3 },
  { id: 4, period_number: 4, period_name: 'Period 3', start: '11:20', end: '12:10', is_break: false, slot_type: 'regular', sort_order: 4 },
  { id: 5, period_number: 5, period_name: 'Lunch Break', start: '12:10', end: '12:50', is_break: true, slot_type: 'break', sort_order: 5 },
  { id: 6, period_number: 6, period_name: 'Period 4', start: '12:50', end: '13:50', is_break: false, slot_type: 'regular', sort_order: 6 },
  { id: 7, period_number: 7, period_name: 'Period 5', start: '13:50', end: '14:50', is_break: false, slot_type: 'regular', sort_order: 7 },
  { id: 8, period_number: 8, period_name: 'Period 6', start: '14:50', end: '15:50', is_break: false, slot_type: 'regular', sort_order: 8 },
]

const SlotDefinitions: React.FC = () => {
  const theme = useTheme()
  const [slots, setSlots] = useState<SlotDef[]>(DEFAULT_SLOTS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<SlotDef | null>(null)
  const [form, setForm] = useState({
    period_number: 1,
    period_name: '',
    start: '09:00',
    end: '10:00',
    is_break: false,
  })
  const [snackbar, setSnackbar] = useState<{
    message: string
    severity: 'success' | 'error'
  } | null>(null)
  const [hasChanges, setHasChanges] = useState(false)
  const [saving, setSaving] = useState(false)

  const fetchSlots = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await apiClient.get('/api/v1/admin/slot-definitions')
      const existing = data?.slots || []
      if (existing.length === 0) {
        setSlots(DEFAULT_SLOTS)
      } else {
        existing.sort((a: SlotDef, b: SlotDef) => a.sort_order - b.sort_order)
        setSlots(existing)
      }
      setHasChanges(false)
    } catch (err: unknown) {
      setSlots(DEFAULT_SLOTS)
      setHasChanges(false)
      console.warn('Backend slot fetch failed, using default slots:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSlots()
  }, [fetchSlots])

  const handleSaveBlueprint = async () => {
    setSaving(true)
    try {
      // Transform slots to match backend API format
      const slotsPayload = slots.map((slot, index) => ({
        period_number: slot.period_number,
        period_name: slot.period_name,
        start: slot.start,
        end: slot.end,
        is_break: slot.is_break,
        slot_type: slot.is_break ? 'break' : 'regular',
        sort_order: index + 1,
      }))
      await apiClient.put('/api/v1/admin/slot-definitions', { slots: slotsPayload })
      setHasChanges(false)
      setSnackbar({
        message: 'Timetable blueprint saved to backend successfully',
        severity: 'success',
      })
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unknown error'
      setSnackbar({ message: `Failed to save blueprint: ${errMsg}`, severity: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleSave = () => {
    let updated: SlotDef[]
    if (editing) {
      updated = slots.map((s) =>
        s.period_number === editing.period_number
          ? { ...s, ...form, id: s.id, slot_type: form.is_break ? 'break' : 'regular', sort_order: s.sort_order }
          : s
      )
    } else {
      const newSlot: SlotDef = {
        id: Date.now(), // Temporary ID for local state
        period_number: form.period_number,
        period_name: form.period_name,
        start: form.start,
        end: form.end,
        is_break: form.is_break,
        slot_type: form.is_break ? 'break' : 'regular',
        sort_order: slots.length + 1,
      }
      updated = [...slots, newSlot]
    }
    // Re-sort before saving
    updated.sort((a, b) => a.start.localeCompare(b.start))

    setSlots(updated)
    setHasChanges(true)
    setOpen(false)
    setEditing(null)
    setSnackbar({
      message: 'Block updated locally. Click "Save Blueprint" to submit changes.',
      severity: 'success',
    })
  }

  const handleDelete = (periodNumber: number) => {
    const updated = slots.filter((s) => s.period_number !== periodNumber)
    setSlots(updated)
    setHasChanges(true)
    setSnackbar({
      message: 'Block deleted locally. Click "Save Blueprint" to submit changes.',
      severity: 'success',
    })
  }

  const handleEditClick = (slot: SlotDef) => {
    setForm({
      period_number: slot.period_number,
      period_name: slot.period_name,
      start: slot.start,
      end: slot.end,
      is_break: slot.is_break,
    })
    setEditing(slot)
    setOpen(true)
  }

  const handleAddClick = (isBreak: boolean) => {
    setEditing(null)
    const nextPeriodNumber = Math.max(...slots.map((s) => s.period_number), 0) + 1
    if (isBreak) {
      setForm({
        period_number: nextPeriodNumber,
        period_name: 'Break',
        start: '11:10',
        end: '11:20',
        is_break: true,
      })
    } else {
      setForm({
        period_number: nextPeriodNumber,
        period_name: `Period ${slots.filter((s) => !s.is_break).length + 1}`,
        start: '09:00',
        end: '10:00',
        is_break: false,
      })
    }
    setOpen(true)
  }

  return (
    <Box sx={{ pb: 6 }}>
      {/* Header Section */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          mb: 4,
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Timetable Blueprint (Slots)
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 750 }}>
            Define the weekly structure. Adding or deleting periods/breaks here changes the columns
            in the actual timetable. Click edit or delete on the column headers to customize the
            blueprint.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1.5} sx={{ alignSelf: 'center' }}>
          <Tooltip title="Refresh blueprint">
            <IconButton
              onClick={fetchSlots}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, p: 1.5 }}
            >
              <RefreshCw size={20} />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick(true)}
            sx={{ borderRadius: 3, px: 3, py: 1.5, fontWeight: 700 }}
          >
            Add Break
          </Button>
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick(false)}
            sx={{
              borderRadius: 3,
              px: 3,
              py: 1.5,
              fontWeight: 700,
              boxShadow: '0 4px 14px rgba(0,0,0,0.1)',
            }}
          >
            Add Period
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={saving || !hasChanges}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save size={16} />}
            onClick={handleSaveBlueprint}
            sx={{
              borderRadius: 3,
              px: 3,
              py: 1.5,
              fontWeight: 800,
              boxShadow: hasChanges ? '0 4px 14px rgba(46, 125, 50, 0.2)' : 'none',
              bgcolor: hasChanges ? 'success.main' : 'action.disabledBackground',
              color: hasChanges ? 'success.contrastText' : 'text.disabled',
            }}
          >
            Save Blueprint
          </Button>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 4, borderRadius: 3 }}>
          Failed to load blueprint: {error.message}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        /* Empty Timetable Grid Blueprint */
        <TableContainer
          component={Paper}
          sx={{
            borderRadius: 4,
            overflow: 'hidden',
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
          }}
        >
          <Table sx={{ borderCollapse: 'collapse', minWidth: 800 }}>
            <TableHead>
              <TableRow>
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: 800,
                    bgcolor: alpha(theme.palette.divider, 0.05),
                    borderBottom: `2px solid ${theme.palette.divider}`,
                    borderRight: `1px solid ${theme.palette.divider}`,
                    color: 'text.secondary',
                    width: 100,
                  }}
                >
                  DAY / HR
                </TableCell>
                {slots.map((col, idx) => (
                  <TableCell
                    key={col.id}
                    align="center"
                    sx={{
                      fontWeight: 800,
                      bgcolor: alpha(theme.palette.divider, 0.05),
                      borderBottom: `2px solid ${theme.palette.divider}`,
                      borderRight: `1px solid ${theme.palette.divider}`,
                      py: 2.5,
                      position: 'relative',
                      '&:hover .header-actions': { opacity: 1 },
                    }}
                  >
                    <Box
                      sx={{
                        minHeight: 60,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: 800,
                          display: 'block',
                          color: col.is_break ? 'text.secondary' : 'primary.main',
                          mb: 0.5,
                        }}
                      >
                        {col.is_break ? 'BREAK' : `PERIOD ${col.period_number}`}
                      </Typography>

                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 800, color: 'text.primary', mb: 0.5 }}
                      >
                        {col.period_name}
                      </Typography>

                      <Typography
                        variant="caption"
                        sx={{ fontWeight: 700, fontFamily: 'monospace', color: 'text.secondary' }}
                      >
                        {col.start} - {col.end}
                      </Typography>
                    </Box>

                    {/* Column Header Actions (Edit / Delete) */}
                    <Box
                      className="header-actions"
                      sx={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        display: 'flex',
                        gap: 0.5,
                        opacity: { xs: 1, md: 0 },
                        transition: 'opacity 0.2s ease-in-out',
                      }}
                    >
                      <Tooltip title="Edit Hours">
                        <IconButton
                          size="small"
                          onClick={() => handleEditClick(col)}
                          sx={{
                            bgcolor: 'background.paper',
                            border: '1px solid',
                            borderColor: 'divider',
                            p: 0.5,
                            '&:hover': { color: 'primary.main', bgcolor: 'background.paper' },
                          }}
                        >
                          <Edit size={12} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove Period">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDelete(col.period_number)}
                          sx={{
                            bgcolor: 'background.paper',
                            border: '1px solid',
                            borderColor: 'divider',
                            p: 0.5,
                            '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.05) },
                          }}
                        >
                          <Trash2 size={12} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                ))}
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: 800,
                    bgcolor: alpha(theme.palette.divider, 0.05),
                    borderBottom: `2px solid ${theme.palette.divider}`,
                    color: 'text.secondary',
                    width: 130,
                    py: 2,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 800, color: 'text.secondary', display: 'block', mb: 1 }}
                  >
                    ACTIONS
                  </Typography>
                  <Stack spacing={1} sx={{ alignItems: 'center', px: 1 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick(false)}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                      }}
                    >
                      + Period
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick(true)}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                      }}
                    >
                      + Break
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {DAYS_LIST.map((day, dayIdx) => (
                <TableRow key={day}>
                  {/* Day column */}
                  <TableCell
                    align="center"
                    sx={{
                      fontWeight: 800,
                      bgcolor: alpha(theme.palette.divider, 0.03),
                      borderRight: `2px solid ${theme.palette.divider}`,
                      borderBottom: `1px solid ${theme.palette.divider}`,
                      fontSize: '0.85rem',
                      color: 'text.primary',
                    }}
                  >
                    {DAYS_SHORT[day as keyof typeof DAYS_SHORT] ||
                      day.substring(0, 3).toUpperCase()}
                  </TableCell>

                  {slots.map((col, colIdx) => {
                    if (col.is_break) {
                      // Render break cell with rowSpan={6} ONLY on the first day row
                      if (dayIdx === 0) {
                        return (
                          <TableCell
                            key={colIdx}
                            rowSpan={6}
                            align="center"
                            sx={{
                              fontWeight: 800,
                              bgcolor: alpha(theme.palette.action.hover, 0.4),
                              borderRight: `1px solid ${theme.palette.divider}`,
                              borderBottom: `1px solid ${theme.palette.divider}`,
                              writingMode: 'vertical-rl',
                              textTransform: 'uppercase',
                              letterSpacing: '0.3em',
                              fontSize: '0.85rem',
                              color: theme.palette.text.secondary,
                              verticalAlign: 'middle',
                              py: 4,
                              userSelect: 'none',
                            }}
                          >
                            {col.period_name}
                          </TableCell>
                        )
                      }
                      return null
                    }

                    // Period slot cells: Rendered as blueprint indicator blocks showing P1, P2, etc.
                    const periodCode = `P${col.period_number}`

                    return (
                      <TableCell
                        key={colIdx}
                        align="center"
                        sx={{
                          borderRight: `1px solid ${theme.palette.divider}`,
                          borderBottom: `1px solid ${theme.palette.divider}`,
                          p: 2,
                          height: 85,
                          transition: 'all 0.2s',
                          bgcolor: alpha(theme.palette.primary.main, 0.01),
                          '&:hover': {
                            bgcolor: alpha(theme.palette.primary.main, 0.06),
                            '& .cell-subject': { transform: 'scale(1.05)' },
                          },
                        }}
                      >
                        <Box>
                          <Typography
                            className="cell-subject"
                            variant="subtitle2"
                            sx={{
                              fontWeight: 800,
                              color: 'primary.main',
                              fontSize: '0.95rem',
                              letterSpacing: '0.03em',
                              transition: 'transform 0.2s ease-in-out',
                            }}
                          >
                            {periodCode}
                          </Typography>
                        </Box>
                      </TableCell>
                    )
                  })}

                  {/* Actions column cell */}
                  <TableCell
                    align="center"
                    sx={{
                      borderBottom: `1px solid ${theme.palette.divider}`,
                      bgcolor: alpha(theme.palette.divider, 0.01),
                      width: 130,
                    }}
                  >
                    <Box sx={{ height: 44 }} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Add / Edit Dialog */}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          {editing ? 'Edit Blueprint Block' : 'Add New Blueprint Block'}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Period Number"
              type="number"
              value={form.period_number}
              onChange={(e) => setForm({ ...form, period_number: parseInt(e.target.value) || 1 })}
              placeholder="e.g. 1, 2, 3"
              disabled={!!editing}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            />
            <TextField
              label="Period Name / Label"
              value={form.period_name}
              onChange={(e) => setForm({ ...form, period_name: e.target.value })}
              placeholder="e.g. Period 1, Tea Break, Lunch Break"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            />
            <Stack direction="row" spacing={2}>
              <TextField
                label="Start Time"
                type="time"
                value={form.start}
                onChange={(e) => setForm({ ...form, start: e.target.value })}
                InputLabelProps={{ shrink: true }}
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
              <TextField
                label="End Time"
                type="time"
                value={form.end}
                onChange={(e) => setForm({ ...form, end: e.target.value })}
                InputLabelProps={{ shrink: true }}
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>
            <FormControlLabel
              control={
                <Switch
                  checked={form.is_break}
                  onChange={(e) => setForm({ ...form, is_break: e.target.checked })}
                />
              }
              label={
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Is Break Period
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Spans vertically across all day lanes in the weekly grid.
                  </Typography>
                </Box>
              }
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            disabled={!form.period_name}
            sx={{ borderRadius: 3, px: 3 }}
          >
            Save Block
          </Button>
        </DialogActions>
      </Dialog>

      {snackbar && (
        <Snackbar
          open
          autoHideDuration={4000}
          onClose={() => setSnackbar(null)}
          message={snackbar.message}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />
      )}
    </Box>
  )
}

export default SlotDefinitions
