import { useState, useEffect } from 'react'
import {
  Box, Typography, Card, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Snackbar, Alert, Popover, alpha, useTheme, Chip, Tabs, Tab,
  LinearProgress, IconButton, Tooltip, Select
} from '@mui/material'
import {
  CalendarClock, CheckCircle2, Clock, XCircle, Calendar, Plus, X, UserCheck, Trash2
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { DayPicker } from 'react-day-picker'
import type { DateRange } from 'react-day-picker'
import 'react-day-picker/dist/style.css'

interface LeaveRequest {
  id: string
  type: string
  typeCode: 'CL' | 'SL' | 'EL'
  dates: string
  days: number
  status: 'Approved' | 'Pending' | 'Rejected'
  reason: string
  substitute: string
  appliedOn: string
}

const INITIAL_LEAVE_HISTORY: LeaveRequest[] = [
  { id: 'L1', type: 'Casual Leave', typeCode: 'CL', dates: 'Aug 25 – Aug 26, 2026', days: 2, status: 'Approved', reason: 'Personal domestic work', substitute: 'Dr. James Smith', appliedOn: 'Aug 18, 2026' },
  { id: 'L2', type: 'Sick Leave', typeCode: 'SL', dates: 'Jul 10 – Jul 11, 2026', days: 2, status: 'Approved', reason: 'Viral fever & medical rest', substitute: 'Prof. Alan Turing', appliedOn: 'Jul 09, 2026' },
  { id: 'L3', type: 'Earned Leave', typeCode: 'EL', dates: 'Sep 01 – Sep 05, 2026', days: 5, status: 'Pending', reason: 'Family vacation & travel', substitute: 'Dr. Maria Garcia', appliedOn: 'Aug 20, 2026' },
  { id: 'L4', type: 'Casual Leave', typeCode: 'CL', dates: 'Jun 14, 2026', days: 1, status: 'Approved', reason: 'Official university work', substitute: 'Dr. Sarah Connor', appliedOn: 'Jun 10, 2026' },
]

const LEAVE_BALANCES = [
  { label: 'Casual Leave', code: 'CL', used: 4, total: 12, color: '#0d9488' },
  { label: 'Sick Leave', code: 'SL', used: 2, total: 10, color: '#0d9488' },
  { label: 'Earned Leave', code: 'EL', used: 5, total: 15, color: '#0d9488' },
]

import { getStoredLeaves, saveStoredLeaves, type LeaveItem } from '../../../pages/LeaveApprovals'

const FacultyLeave = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [leaves, setLeaves] = useState<LeaveItem[]>(getStoredLeaves)
  const [tabFilter, setTabFilter] = useState<'all' | 'Approved' | 'Pending' | 'Rejected'>('all')
  const [applyOpen, setApplyOpen] = useState(false)
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)

  useEffect(() => {
    const handleUpdate = () => {
      setLeaves(getStoredLeaves())
    }
    window.addEventListener('ia_leave_updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)
    return () => {
      window.removeEventListener('ia_leave_updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [])

  // Apply Form State
  const [leaveType, setLeaveType] = useState<'CL' | 'SL' | 'EL'>('CL')
  const [reason, setReason] = useState('')
  const [substitute, setSubstitute] = useState('Dr. James Smith')
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: new Date(),
    to: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  })
  const [dateAnchorEl, setDateAnchorEl] = useState<HTMLDivElement | null>(null)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const filteredLeaves = leaves.filter((l) => {
    if (tabFilter === 'all') return true
    return l.status === tabFilter
  })

  const handleApply = () => {
    if (!dateRange?.from) {
      setSnack({ msg: 'Please select leave dates.', severity: 'error' })
      return
    }

    const typeNames: Record<string, string> = { CL: 'Casual Leave', SL: 'Sick Leave', EL: 'Earned Leave' }
    const fromStr = dateRange.from.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const toStr = dateRange.to ? dateRange.to.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : fromStr

    const diffDays = dateRange.to ? Math.max(1, Math.round((dateRange.to.getTime() - dateRange.from.getTime()) / (1000 * 60 * 60 * 24)) + 1) : 1

    const newLeave: LeaveItem = {
      id: `L-${Date.now().toString().slice(-4)}`,
      facultyName: 'Dr. Alan Turing',
      facultyId: 'EMP-1001',
      facultyEmail: 'alan.turing@univ.edu',
      facultyDept: 'CSE',
      facultyDesignation: 'Professor & HOD',
      type: typeNames[leaveType],
      typeCode: leaveType,
      dates: fromStr === toStr ? fromStr : `${fromStr} – ${toStr}`,
      days: diffDays,
      status: 'Pending',
      reason: reason || 'Personal reasons',
      substitute: substitute || 'None',
      appliedOn: 'Today'
    }

    const updated = [newLeave, ...leaves]
    setLeaves(updated)
    saveStoredLeaves(updated)
    setApplyOpen(false)
    setReason('')
    setSnack({ msg: 'Leave application submitted for approval.', severity: 'success' })
  }

  const handleCancelLeave = (id: string) => {
    const updated = leaves.filter(l => l.id !== id)
    setLeaves(updated)
    saveStoredLeaves(updated)
    setSnack({ msg: 'Leave application cancelled.', severity: 'success' })
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Leave Management
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            View allocated leave quotas, submit absence requests, and track approvals.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="small"
          startIcon={<Plus size={15} />}
          onClick={() => setApplyOpen(true)}
          sx={{
            borderRadius: 2,
            fontWeight: 600,
            fontSize: '0.8rem',
            px: 2.25,
            py: 0.85,
            bgcolor: brandTeal,
            '&:hover': { bgcolor: '#0f766e' }
          }}
        >
          Apply for Leave
        </Button>
      </Box>

      {/* ── Leave Balances Strip ────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        {LEAVE_BALANCES.map((leave) => {
          const remaining = leave.total - leave.used
          const usedPct = Math.round((leave.used / leave.total) * 100)

          return (
            <Card
              key={leave.code}
              sx={{
                p: 2.5,
                borderRadius: 2.5,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                transition: 'border-color 0.2s',
                '&:hover': { borderColor: alpha(leave.color, 0.4) }
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.85rem', color: 'text.primary' }}>
                    {leave.label}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                    Quota: {leave.total} days / year
                  </Typography>
                </Box>
                <Chip
                  label={leave.code}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    borderRadius: 1,
                    bgcolor: alpha(leave.color, 0.1),
                    color: leave.color,
                    border: 'none'
                  }}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1.25 }}>
                <Typography sx={{ fontWeight: 800, fontSize: '1.6rem', color: leave.color, lineHeight: 1 }}>
                  {remaining}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                  days available ({leave.used} used)
                </Typography>
              </Box>

              <LinearProgress
                variant="determinate"
                value={usedPct}
                sx={{
                  height: 4,
                  borderRadius: 99,
                  bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                  '& .MuiLinearProgress-bar': { bgcolor: leave.color, borderRadius: 99 }
                }}
              />
            </Card>
          )
        })}
      </Box>

      {/* ── Leave History Table Card ─────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        {/* Tab bar */}
        <Box sx={{ px: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
          <Tabs
            value={tabFilter}
            onChange={(_, v) => setTabFilter(v)}
            TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
            sx={{ minHeight: 38 }}
          >
            <Tab
              value="all"
              label={`All Requests (${leaves.length})`}
              sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1.5, color: tabFilter === 'all' ? `${brandTeal} !important` : 'text.secondary' }}
            />
            <Tab
              value="Approved"
              label={`Approved (${leaves.filter(l => l.status === 'Approved').length})`}
              sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1.5, color: tabFilter === 'Approved' ? `${brandTeal} !important` : 'text.secondary' }}
            />
            <Tab
              value="Pending"
              label={`Pending (${leaves.filter(l => l.status === 'Pending').length})`}
              sx={{ minHeight: 38, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, color: tabFilter === 'Pending' ? `${brandTeal} !important` : 'text.secondary' }}
            />
          </Tabs>
        </Box>

        {/* Table */}
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: headerBg }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Leave Type
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Dates & Duration
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Substitute Faculty
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Reason
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Status
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Action
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredLeaves.map((req) => {
                const isApproved = req.status === 'Approved'
                const isPending = req.status === 'Pending'
                const statusColor = isApproved ? '#10b981' : isPending ? '#f59e0b' : '#ef4444'

                return (
                  <TableRow
                    key={req.id}
                    hover
                    sx={{
                      '&:last-child td': { borderBottom: 'none' },
                      transition: 'background 0.12s ease'
                    }}
                  >
                    {/* Type */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip
                          label={req.typeCode}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.66rem',
                            fontWeight: 600,
                            borderRadius: 1,
                            bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                            color: 'text.secondary',
                            border: 'none'
                          }}
                        />
                        <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                          {req.type}
                        </Typography>
                      </Box>
                    </TableCell>

                    {/* Dates */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>
                        {req.dates}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                        {req.days} {req.days === 1 ? 'day' : 'days'}
                      </Typography>
                    </TableCell>

                    {/* Substitute */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" sx={{ fontSize: '0.82rem', color: 'text.primary', fontWeight: 500 }}>
                        {req.substitute}
                      </Typography>
                    </TableCell>

                    {/* Reason */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" sx={{ fontSize: '0.8rem', color: 'text.secondary' }}>
                        {req.reason}
                      </Typography>
                    </TableCell>

                    {/* Status Dot */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: statusColor, flexShrink: 0 }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: statusColor, fontSize: '0.74rem' }}>
                          {req.status}
                        </Typography>
                      </Box>
                    </TableCell>

                    {/* Action */}
                    <TableCell align="right" sx={{ py: 1.5 }}>
                      {isPending ? (
                        <Tooltip title="Cancel Request">
                          <IconButton
                            size="small"
                            onClick={() => handleCancelLeave(req.id)}
                            sx={{ color: 'text.secondary', '&:hover': { color: '#ef4444', bgcolor: alpha('#ef4444', 0.08) } }}
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.7rem' }}>
                          —
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}

              {filteredLeaves.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <Typography variant="body2" color="text.secondary">
                      No leave requests found.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* ── Apply Leave Modal ────────────────────────────────────────── */}
      <Dialog
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Apply for Leave
          </Typography>
          <IconButton onClick={() => setApplyOpen(false)} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Leave Type */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}>
              Leave Type
            </Typography>
            <Select
              size="small"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as any)}
              fullWidth
              sx={{ borderRadius: 1.5, fontSize: '0.85rem' }}
            >
              <MenuItem value="CL" sx={{ fontSize: '0.85rem' }}>Casual Leave (CL) — 8 days left</MenuItem>
              <MenuItem value="SL" sx={{ fontSize: '0.85rem' }}>Sick Leave (SL) — 8 days left</MenuItem>
              <MenuItem value="EL" sx={{ fontSize: '0.85rem' }}>Earned Leave (EL) — 10 days left</MenuItem>
            </Select>
          </Box>

          {/* Date Picker Trigger */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}>
              Leave Period
            </Typography>
            <Box
              onClick={(e) => setDateAnchorEl(e.currentTarget)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                p: 1.25,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: dateAnchorEl ? brandTeal : border,
                bgcolor: headerBg,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                '&:hover': { borderColor: brandTeal }
              }}
            >
              <Calendar size={16} color={theme.palette.text.secondary} />
              <Typography sx={{ ml: 1.25, fontSize: '0.82rem', fontWeight: 500, color: 'text.primary', flex: 1 }}>
                {dateRange?.from ? dateRange.from.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select Date Range'}
                {dateRange?.to && dateRange.to.getTime() !== dateRange.from?.getTime() ? ` → ${dateRange.to.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}
              </Typography>
            </Box>

            <Popover
              open={Boolean(dateAnchorEl)}
              anchorEl={dateAnchorEl}
              onClose={() => setDateAnchorEl(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              PaperProps={{
                sx: {
                  borderRadius: 2.5,
                  mt: 1,
                  boxShadow: isDark ? '0 10px 30px rgba(0,0,0,0.6)' : '0 8px 30px rgba(0,0,0,0.1)',
                  border: `1px solid ${border}`,
                  bgcolor: isDark ? '#1a1a1a' : '#ffffff',
                  p: 1.5
                }
              }}
            >
              <Box sx={{
                '.rdp-root, .rdp': {
                  '--rdp-accent-color': '#10b981 !important',
                  '--rdp-background-color': 'rgba(16, 185, 129, 0.15) !important',
                  '--rdp-accent-color-dark': '#0f766e !important',
                  '--rdp-outline': '2px solid #10b981 !important',
                  '--rdp-outline-selected': '2px solid #10b981 !important',
                  '--rdp-selected-color': '#ffffff !important',
                  '--rdp-range_middle-background-color': 'rgba(16, 185, 129, 0.15) !important',
                  '--rdp-range_middle-color': '#047857 !important',
                  '--rdp-range_start-color': '#ffffff !important',
                  '--rdp-range_end-color': '#ffffff !important',
                  m: 0
                },
                '.rdp-day_range_start, .rdp-day_range_end, .rdp-day_range_start .rdp-button, .rdp-day_range_end .rdp-button, .rdp-day_selected:not(.rdp-day_range_middle), .rdp-day_selected:not(.rdp-day_range_middle) .rdp-button, [aria-selected="true"].rdp-day_range_start, [aria-selected="true"].rdp-day_range_end': {
                  borderRadius: '50% !important',
                  backgroundColor: '#10b981 !important',
                  color: '#ffffff !important',
                  fontWeight: '700 !important'
                },
                '.rdp-day_range_middle, .rdp-day_range_middle .rdp-button, .rdp-range_middle, [aria-selected="true"].rdp-day_range_middle': {
                  borderRadius: '0px !important',
                  backgroundColor: 'rgba(16, 185, 129, 0.14) !important',
                  color: isDark ? '#34d399 !important' : '#065f46 !important',
                  fontWeight: '600 !important'
                },
                '.rdp-day:hover:not(.rdp-day_selected)': {
                  backgroundColor: 'rgba(16, 185, 129, 0.1) !important',
                  borderRadius: '50% !important'
                },
                '.rdp-button:focus-visible:not([disabled])': {
                  outline: '2px solid #10b981 !important',
                  borderRadius: '50% !important'
                }
              }}>
                <DayPicker
                  mode="range"
                  selected={dateRange}
                  onSelect={setDateRange}
                />
              </Box>
              <Box sx={{ pt: 1, display: 'flex', justifyContent: 'flex-end' }}>
                <Button onClick={() => setDateAnchorEl(null)} variant="contained" size="small" sx={{ borderRadius: 1.5, fontSize: '0.75rem', px: 2, bgcolor: '#10b981', '&:hover': { bgcolor: '#059669' } }}>
                  Confirm Dates
                </Button>
              </Box>
            </Popover>
          </Box>

          {/* Substitute Faculty */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}>
              Substitute Faculty
            </Typography>
            <TextField
              select
              size="small"
              value={substitute}
              onChange={(e) => setSubstitute(e.target.value)}
              fullWidth
              slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
            >
              <MenuItem value="Dr. James Smith" sx={{ fontSize: '0.85rem' }}>Dr. James Smith (Machine Learning)</MenuItem>
              <MenuItem value="Prof. Alan Turing" sx={{ fontSize: '0.85rem' }}>Prof. Alan Turing (Data Structures)</MenuItem>
              <MenuItem value="Dr. Maria Garcia" sx={{ fontSize: '0.85rem' }}>Dr. Maria Garcia (Digital Logic)</MenuItem>
              <MenuItem value="None" sx={{ fontSize: '0.85rem' }}>None / Self Arranged</MenuItem>
            </TextField>
          </Box>

          {/* Reason */}
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75, fontSize: '0.72rem' }}>
              Reason for Absence
            </Typography>
            <TextField
              size="small"
              multiline
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Brief explanation for your leave..."
              fullWidth
              slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
            />
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setApplyOpen(false)} color="inherit" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleApply}
            sx={{ borderRadius: 2, fontSize: '0.8rem', fontWeight: 600, bgcolor: brandTeal }}
          >
            Submit Application
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Snackbar ─────────────────────────────────────────────────── */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack(null)} severity={snack?.severity || 'info'} sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyLeave
