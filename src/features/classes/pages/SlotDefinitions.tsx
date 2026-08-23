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
import { motion, AnimatePresence } from 'framer-motion'
import apiClient from '@shared/lib/apiClient'
import { Plus, Edit, Trash2, RefreshCw, Save, Info } from 'lucide-react'
import React, { useState, useEffect, useCallback, useMemo } from 'react'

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

const MotionBox = motion(Box)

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

  // Interactive Lab Selection State
  const [isLabSelectionMode, setIsLabSelectionMode] = useState(false)
  const [selectedLabCells, setSelectedLabCells] = useState<{day: string, period_number: number}[]>([])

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
        slot_type: slot.slot_type || (slot.is_break ? 'break' : 'regular'),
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
          ? { ...s, ...form, id: s.id, slot_type: form.is_break ? 'break' : (s.slot_type === 'lab' ? 'lab' : 'regular'), sort_order: s.sort_order }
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
        slot_type: form.period_name.toUpperCase().includes('LAB') ? 'lab' : (form.is_break ? 'break' : 'regular'),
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

  const handleAddClick = (type: 'period' | 'break' | 'lab') => {
    setEditing(null)
    if (type === 'lab') {
      setIsLabSelectionMode(true)
      setSelectedLabCells([])
      return
    }

    const nextPeriodNumber = Math.max(...slots.map((s) => s.period_number), 0) + 1
    if (type === 'break') {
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
        period_name: `Period ${slots.filter((s) => !s.is_break && s.slot_type !== 'lab').length + 1}`,
        start: '09:00',
        end: '10:00',
        is_break: false,
      })
    }
    setOpen(true)
  }

  const toggleLabCellSelection = (day: string, periodNumber: number) => {
    if (!isLabSelectionMode) return
    setSelectedLabCells((prev) => {
      const exists = prev.some(c => c.day === day && c.period_number === periodNumber)
      if (exists) {
        return prev.filter(c => !(c.day === day && c.period_number === periodNumber))
      }
      return [...prev, { day, period_number: periodNumber }]
    })
  }

  const handleCreateLabFromSelection = () => {
    if (selectedLabCells.length < 1) return
    
    const newSlots = [...slots]
    const days = Array.from(new Set(selectedLabCells.map(c => c.day)))
    
    for (const day of days) {
      const dayCells = selectedLabCells.filter(c => c.day === day)
      const selectedPeriods = Array.from(new Set(dayCells.map(c => c.period_number)))
      const selectedSlotDefs = slots.filter(s => selectedPeriods.includes(s.period_number))
      selectedSlotDefs.sort((a, b) => a.start.localeCompare(b.start))
      
      const start = selectedSlotDefs[0].start
      const end = selectedSlotDefs[selectedSlotDefs.length - 1].end
      const nextPeriodNumber = Math.max(...slots.map((s) => s.period_number), 0) + 1
      
      const newSlot: SlotDef = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        period_number: nextPeriodNumber,
        period_name: 'LAB',
        start: start,
        end: end,
        is_break: false,
        slot_type: `lab:${day}`,
        sort_order: 0,
      }
      newSlots.push(newSlot)
    }
    
    newSlots.sort((a, b) => a.start.localeCompare(b.start))
    const updated = newSlots.map((s, idx) => ({ ...s, sort_order: idx + 1 }))
    
    setSlots(updated)
    setHasChanges(true)
    setSnackbar({
      message: 'Day-specific Lab blocks added. Click "Save Blueprint" to submit changes.',
      severity: 'success',
    })
    
    setIsLabSelectionMode(false)
    setSelectedLabCells([])
  }

  const baseSlots = useMemo(() => slots.filter(s => !s.slot_type?.startsWith('lab:')), [slots])
  const dayLabs = useMemo(() => slots.filter(s => s.slot_type?.startsWith('lab:')), [slots])

  return (
    <Box 
      component={motion.div}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      sx={{ pb: 6 }}
    >
      {/* Floating Lab Selection Banner */}
      <AnimatePresence>
        {isLabSelectionMode && (
          <MotionBox
            initial={{ opacity: 0, y: -50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -50, x: '-50%' }}
            sx={{
              position: 'fixed',
              top: { xs: 70, sm: 80 },
              left: '50%',
              zIndex: 1200,
              bgcolor: alpha(theme.palette.background.paper, 0.95),
              backdropFilter: 'blur(10px)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
              borderRadius: 3,
              p: { xs: 1.5, sm: 2 },
              width: { xs: '92%', sm: 'auto' },
              maxWidth: 600,
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'stretch', sm: 'center' },
              gap: 1.5,
              border: `2px solid ${theme.palette.secondary.main}`,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Info size={24} color={theme.palette.secondary.main} />
              <Box>
                <Typography variant="body1" sx={{ fontWeight: 800, fontSize: { xs: '0.9rem', sm: '1rem' } }}>
                  Lab Selection Mode
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Click on consecutive periods to combine them into a Lab.
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: { xs: 1, sm: 0 }, ml: { sm: 'auto' } }}>
              <Button variant="outlined" color="inherit" onClick={() => setIsLabSelectionMode(false)} sx={{ borderRadius: 2, flex: 1 }}>
                Cancel
              </Button>
              <Button 
                variant="contained" 
                color="secondary" 
                disabled={selectedLabCells.length < 1}
                onClick={handleCreateLabFromSelection}
                sx={{ borderRadius: 2, fontWeight: 700, flex: 1 }}
              >
                Create ({selectedLabCells.length})
              </Button>
            </Stack>
          </MotionBox>
        )}
      </AnimatePresence>

      {/* Header Section */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'stretch', md: 'center' },
          justifyContent: 'space-between',
          mb: 3,
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em', fontSize: { xs: '1.5rem', sm: '2.125rem' } }}>
            Timetable Blueprint (Slots)
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 750 }}>
            Define the weekly structure. Adding or deleting periods/breaks here changes the columns
            in the actual timetable. Click edit or delete on the column headers to customize the
            blueprint.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, width: { xs: '100%', md: 'auto' }, justifyContent: { xs: 'stretch', md: 'flex-end' } }}>
          <Tooltip title="Refresh blueprint">
            <IconButton
              onClick={fetchSlots}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, p: 1.25 }}
            >
              <RefreshCw size={20} />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick('break')}
            disabled={isLabSelectionMode}
            sx={{ 
              borderRadius: 3, px: 2.5, py: 1.25, fontWeight: 700, flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 14px rgba(0,0,0,0.08)', bgcolor: 'background.paper' }
            }}
          >
            Add Break
          </Button>
          <Button
            variant={isLabSelectionMode ? 'contained' : 'outlined'}
            color="secondary"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick('lab')}
            sx={{ 
              borderRadius: 3, px: 2.5, py: 1.25, fontWeight: 700, flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 14px rgba(156, 39, 176, 0.15)', bgcolor: 'secondary.50' }
            }}
          >
            {isLabSelectionMode ? 'Selecting...' : 'Add Lab'}
          </Button>
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick('period')}
            disabled={isLabSelectionMode}
            sx={{
              borderRadius: 3,
              px: 2.5,
              py: 1.25,
              fontWeight: 700,
              flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
              boxShadow: '0 4px 14px rgba(20, 184, 166, 0.2)',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 6px 20px rgba(20, 184, 166, 0.3)' }
            }}
          >
            Add Period
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={saving || !hasChanges || isLabSelectionMode}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save size={16} />}
            onClick={handleSaveBlueprint}
            sx={{
              borderRadius: 3,
              px: 2.5,
              py: 1.25,
              fontWeight: 800,
              flex: { xs: '1 1 100%', sm: '0 0 auto' },
              boxShadow: hasChanges ? '0 4px 14px rgba(46, 125, 50, 0.2)' : 'none',
              bgcolor: hasChanges ? 'success.main' : 'action.disabledBackground',
              color: hasChanges ? 'success.contrastText' : 'text.disabled',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': hasChanges ? { transform: 'translateY(-2px)', boxShadow: '0 6px 20px rgba(46, 125, 50, 0.3)' } : {}
            }}
          >
            Save Blueprint
          </Button>
        </Box>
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
            overflowX: 'auto',
            width: '100%',
            WebkitOverflowScrolling: 'touch',
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: isLabSelectionMode ? `0 0 0 2px ${theme.palette.secondary.main}, 0 12px 40px rgba(0,0,0,0.06)` : '0 12px 40px rgba(0,0,0,0.06)',
            transition: 'all 0.3s ease',
            '&:hover': { boxShadow: isLabSelectionMode ? `0 0 0 2px ${theme.palette.secondary.main}, 0 16px 50px rgba(0,0,0,0.08)` : '0 16px 50px rgba(0,0,0,0.08)' }
          }}
        >
          <Table sx={{ borderCollapse: 'collapse', minWidth: { xs: 650, sm: 800 } }}>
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
                {baseSlots.map((col) => (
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
                          color: col.is_break ? 'text.secondary' : (col.slot_type === 'lab' ? 'secondary.main' : 'primary.main'),
                          mb: 0.5,
                        }}
                      >
                        {col.is_break ? 'BREAK' : (col.slot_type === 'lab' ? 'LAB' : `PERIOD ${col.period_number}`)}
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
                      onClick={() => handleAddClick('period')}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                        justifyContent: 'flex-start'
                      }}
                    >
                      Period
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick('break')}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                        justifyContent: 'flex-start'
                      }}
                    >
                      Break
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="secondary"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick('lab')}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                        justifyContent: 'flex-start'
                      }}
                    >
                      Lab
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

                  {(() => {
                    const cells = []
                    let skipCount = 0

                    baseSlots.forEach((col, colIdx) => {
                      if (skipCount > 0) {
                        skipCount--
                        return
                      }

                      // Check if there is a dayLab starting here for this day
                      const overlappingLab = dayLabs.find(dl => dl.slot_type === `lab:${day}` && dl.start === col.start)

                      if (overlappingLab) {
                        // Calculate colspan based on how many baseSlots it covers
                        const covered = baseSlots.filter(bs => bs.start >= overlappingLab.start && bs.end <= overlappingLab.end)
                        skipCount = covered.length > 0 ? covered.length - 1 : 0

                        cells.push(
                          <TableCell
                            key={`lab-${colIdx}`}
                            align="center"
                            colSpan={covered.length || 1}
                            sx={{
                              bgcolor: '#f7fee7',
                              border: '1px solid #84cc16',
                              borderRight: `1px solid ${theme.palette.divider}`,
                              borderBottom: `1px solid ${theme.palette.divider}`,
                              p: 1.5,
                              height: 60,
                            }}
                          >
                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#84cc16', letterSpacing: '0.03em' }}>
                                LAB
                              </Typography>
                              <Typography variant="caption" sx={{ color: '#65a30d', fontWeight: 700, mt: 0.5 }}>
                                {overlappingLab.start} - {overlappingLab.end}
                              </Typography>
                            </Box>
                          </TableCell>
                        )
                        return
                      }

                      if (col.is_break) {
                        if (dayIdx === 0) {
                          cells.push(
                            <TableCell
                              key={`break-${colIdx}`}
                              rowSpan={6}
                              align="center"
                              sx={{
                                fontWeight: 800,
                                bgcolor: alpha(theme.palette.divider, 0.04),
                                border: `1px solid ${theme.palette.divider}`,
                                borderTop: 'none',
                                borderBottom: 'none',
                                writingMode: 'vertical-rl',
                                textTransform: 'uppercase',
                                letterSpacing: '0.3em',
                                fontSize: '0.9rem',
                                color: 'text.secondary',
                                verticalAlign: 'middle',
                                py: 4,
                                userSelect: 'none',
                              }}
                            >
                              {col.period_name}
                            </TableCell>
                          )
                        }
                        return
                      }

                      const isSelected = selectedLabCells.some(c => c.day === day && c.period_number === col.period_number)

                      cells.push(
                        <TableCell
                          key={colIdx}
                          align="center"
                          onClick={() => toggleLabCellSelection(day, col.period_number)}
                          sx={{
                            borderRight: `1px solid ${theme.palette.divider}`,
                            borderBottom: `1px solid ${theme.palette.divider}`,
                            p: 1.5,
                            height: 60,
                            cursor: isLabSelectionMode ? 'pointer' : 'default',
                            transition: 'all 0.2s ease',
                            bgcolor: isSelected 
                              ? alpha(theme.palette.secondary.main, 0.1) 
                              : 'transparent',
                            ...(isSelected && {
                              border: `2px solid ${theme.palette.secondary.main}`,
                              transform: 'scale(1.02)',
                              boxShadow: `0 8px 24px ${alpha(theme.palette.secondary.main, 0.15)}`,
                              zIndex: 10,
                              position: 'relative',
                            }),
                            '&:hover': {
                              bgcolor: isLabSelectionMode 
                                ? alpha(theme.palette.secondary.main, 0.05) 
                                : alpha(theme.palette.action.hover, 0.6)
                            },
                          }}
                        >
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: 800,
                              color: 'text.secondary',
                              opacity: 0.5,
                              letterSpacing: '0.03em',
                            }}
                          >
                            P{col.period_number}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 600, opacity: 0.5 }}>
                            Empty Slot
                          </Typography>
                        </TableCell>
                      )
                    })
                    return cells
                  })()}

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
              label="Period Number / ID"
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
              placeholder="e.g. Period 1, Tea Break, LAB"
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
