import React, { useState, useEffect, useMemo } from 'react'
import {
  Box, Typography, Card, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Snackbar, Alert, alpha, useTheme, Chip, Tabs, Tab,
  IconButton, Tooltip, Avatar, Select, Grid
} from '@mui/material'
import {
  CalendarClock, CheckCircle2, Clock, XCircle, Search, UserCheck, Check, X,
  Filter, AlertCircle, Sparkles, Building2, User, FileText, ChevronRight
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

export interface LeaveItem {
  id: string
  facultyName: string
  facultyId: string
  facultyEmail: string
  facultyDept: string
  facultyDesignation: string
  type: string
  typeCode: 'CL' | 'SL' | 'EL' | 'OD'
  dates: string
  days: number
  status: 'Approved' | 'Pending' | 'Rejected'
  reason: string
  substitute: string
  appliedOn: string
  approvedBy?: string
  actionDate?: string
  remarks?: string
}

const DEFAULT_LEAVE_DATA: LeaveItem[] = [
  {
    id: 'L-101',
    facultyName: 'Dr. Geoffrey Hinton',
    facultyId: 'EMP-1003',
    facultyEmail: 'geoffrey.hinton@univ.edu',
    facultyDept: 'AIML',
    facultyDesignation: 'Professor & HOD',
    type: 'Casual Leave',
    typeCode: 'CL',
    dates: 'Aug 25 – Aug 26, 2026',
    days: 2,
    status: 'Pending',
    reason: 'Keynote presentation at National AI Research Summit',
    substitute: 'Dr. Yann LeCun',
    appliedOn: 'Aug 22, 2026'
  },
  {
    id: 'L-102',
    facultyName: 'Dr. Ada Lovelace',
    facultyId: 'EMP-1002',
    facultyEmail: 'ada.lovelace@univ.edu',
    facultyDept: 'CSE',
    facultyDesignation: 'Professor',
    type: 'Sick Leave',
    typeCode: 'SL',
    dates: 'Aug 24, 2026',
    days: 1,
    status: 'Pending',
    reason: 'Medical appointment & recovery',
    substitute: 'Dr. Alan Turing',
    appliedOn: 'Aug 23, 2026'
  },
  {
    id: 'L-103',
    facultyName: 'Dr. Claude Shannon',
    facultyId: 'EMP-1005',
    facultyEmail: 'claude.shannon@univ.edu',
    facultyDept: 'ECE',
    facultyDesignation: 'Professor & HOD',
    type: 'Earned Leave',
    typeCode: 'EL',
    dates: 'Sep 01 – Sep 05, 2026',
    days: 5,
    status: 'Pending',
    reason: 'Family annual vacation',
    substitute: 'Dr. Barbara Liskov',
    appliedOn: 'Aug 20, 2026'
  },
  {
    id: 'L-104',
    facultyName: 'Prof. Linus Torvalds',
    facultyId: 'EMP-1013',
    facultyEmail: 'linus.torvalds@univ.edu',
    facultyDept: 'CSE',
    facultyDesignation: 'Assistant Professor',
    type: 'Casual Leave',
    typeCode: 'CL',
    dates: 'Aug 18, 2026',
    days: 1,
    status: 'Approved',
    reason: 'Kernel architecture workshop',
    substitute: 'Dr. Margaret Hamilton',
    appliedOn: 'Aug 14, 2026',
    approvedBy: 'Admin Office',
    actionDate: 'Aug 15, 2026',
    remarks: 'Approved with substitute coverage verified.'
  },
  {
    id: 'L-105',
    facultyName: 'Dr. Nikola Tesla',
    facultyId: 'EMP-1010',
    facultyEmail: 'nikola.tesla@univ.edu',
    facultyDept: 'EEE',
    facultyDesignation: 'Professor & HOD',
    type: 'Casual Leave',
    typeCode: 'CL',
    dates: 'Aug 10 – Aug 12, 2026',
    days: 3,
    status: 'Approved',
    reason: 'Power grid symposium',
    substitute: 'Dr. James Watt',
    appliedOn: 'Aug 05, 2026',
    approvedBy: 'Principal Office',
    actionDate: 'Aug 06, 2026',
    remarks: 'Duty leave sanctioned.'
  },
  {
    id: 'L-106',
    facultyName: 'Dr. Arthur Casagrande',
    facultyId: 'EMP-1012',
    facultyEmail: 'arthur.casagrande@univ.edu',
    facultyDept: 'CIVIL',
    facultyDesignation: 'Professor & HOD',
    type: 'Casual Leave',
    typeCode: 'CL',
    dates: 'Aug 02, 2026',
    days: 1,
    status: 'Rejected',
    reason: 'Personal work during mid-term examination week',
    substitute: 'None',
    appliedOn: 'Jul 30, 2026',
    approvedBy: 'Academic Dean',
    actionDate: 'Jul 31, 2026',
    remarks: 'Cannot grant leave during central examination duty dates.'
  }
]

const STORAGE_KEY = 'ia_faculty_leave_requests'

export const getStoredLeaves = (): LeaveItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch (e) {
    console.error('Failed to parse leave storage', e)
  }
  return DEFAULT_LEAVE_DATA
}

export const saveStoredLeaves = (data: LeaveItem[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    window.dispatchEvent(new Event('ia_leave_updated'))
  } catch (e) {
    console.error('Failed to save leave storage', e)
  }
}

const LeaveApprovals: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [leaves, setLeaves] = useState<LeaveItem[]>(getStoredLeaves)
  const [tabFilter, setTabFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterDept, setFilterDept] = useState('All')
  const [filterType, setFilterType] = useState('All')
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' | 'info' } | null>(null)

  // Action Dialog state
  const [actionDialog, setActionDialog] = useState<{
    open: boolean
    item: LeaveItem | null
    type: 'approve' | 'reject' | 'view'
    remarks: string
  }>({
    open: false,
    item: null,
    type: 'approve',
    remarks: ''
  })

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

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  // Departments list
  const departments = useMemo(() => {
    const set = new Set<string>()
    leaves.forEach(l => { if (l.facultyDept) set.add(l.facultyDept) })
    return ['All', ...Array.from(set).sort()]
  }, [leaves])

  // KPIs
  const stats = useMemo(() => {
    const total = leaves.length
    const pending = leaves.filter(l => l.status === 'Pending').length
    const approved = leaves.filter(l => l.status === 'Approved').length
    const rejected = leaves.filter(l => l.status === 'Rejected').length
    return { total, pending, approved, rejected }
  }, [leaves])

  const filteredLeaves = useMemo(() => {
    return leaves.filter(l => {
      if (tabFilter !== 'all' && l.status !== tabFilter) return false
      if (filterDept !== 'All' && l.facultyDept !== filterDept) return false
      if (filterType !== 'All' && l.typeCode !== filterType) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchName = l.facultyName.toLowerCase().includes(q)
        const matchId = l.facultyId.toLowerCase().includes(q)
        const matchReason = l.reason.toLowerCase().includes(q)
        const matchSub = l.substitute.toLowerCase().includes(q)
        if (!matchName && !matchId && !matchReason && !matchSub) return false
      }
      return true
    })
  }, [leaves, tabFilter, filterDept, filterType, searchQuery])

  const handleOpenAction = (item: LeaveItem, type: 'approve' | 'reject' | 'view') => {
    setActionDialog({
      open: true,
      item,
      type,
      remarks: type === 'approve' ? 'Approved by Admin.' : type === 'reject' ? 'Schedule conflict with department duties.' : ''
    })
  }

  const handleConfirmAction = () => {
    if (!actionDialog.item) return
    const updated = leaves.map(l => {
      if (l.id === actionDialog.item?.id) {
        return {
          ...l,
          status: actionDialog.type === 'approve' ? ('Approved' as const) : ('Rejected' as const),
          approvedBy: 'Admin Office',
          actionDate: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          remarks: actionDialog.remarks || (actionDialog.type === 'approve' ? 'Sanctioned' : 'Declined')
        }
      }
      return l
    })

    setLeaves(updated)
    saveStoredLeaves(updated)

    // Also dispatch notification to faculty notification inbox
    try {
      const rawNotifs = localStorage.getItem('ia_faculty_notifications')
      const existingNotifs = rawNotifs ? JSON.parse(rawNotifs) : []
      const newNotif = {
        id: `notif-${Date.now()}`,
        title: `Leave Request ${actionDialog.type === 'approve' ? 'Approved' : 'Declined'}: ${actionDialog.item.type} (${actionDialog.item.typeCode})`,
        category: 'Approval',
        message: `Your leave application for ${actionDialog.item.dates} (${actionDialog.item.days} days) has been ${actionDialog.type === 'approve' ? 'approved' : 'declined'} by the Admin Office. Remarks: "${actionDialog.remarks || (actionDialog.type === 'approve' ? 'Sanctioned' : 'Declined')}".`,
        time: 'Just now',
        read: false,
        priority: actionDialog.type === 'approve' ? 'low' : 'high',
        actionLabel: 'View Leave Details',
        actionPath: '/dashboard/faculty/leave'
      }
      localStorage.setItem('ia_faculty_notifications', JSON.stringify([newNotif, ...existingNotifs]))
      window.dispatchEvent(new Event('ia_faculty_notifications_updated'))
    } catch (e) {
      console.error('Failed to dispatch faculty notification', e)
    }

    setActionDialog({ open: false, item: null, type: 'approve', remarks: '' })
    setSnack({
      msg: `Leave request ${actionDialog.type === 'approve' ? 'Approved' : 'Rejected'} successfully.`,
      severity: actionDialog.type === 'approve' ? 'success' : 'info'
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Approved': return { bg: alpha('#10b981', 0.12), text: '#10b981', border: alpha('#10b981', 0.3) }
      case 'Pending': return { bg: alpha('#f59e0b', 0.12), text: '#f59e0b', border: alpha('#f59e0b', 0.3) }
      case 'Rejected': return { bg: alpha('#ef4444', 0.12), text: '#ef4444', border: alpha('#ef4444', 0.3) }
      default: return { bg: alpha('#64748b', 0.12), text: '#64748b', border: alpha('#64748b', 0.3) }
    }
  }

  return (
    <Box sx={{ pb: 6 }}>
      {/* ── Header ───────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 3 }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
            <Box
              sx={{
                p: 0.8,
                borderRadius: 1.5,
                bgcolor: alpha(brandTeal, 0.1),
                color: brandTeal,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <CalendarClock size={22} />
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.45rem' }, letterSpacing: '-0.02em' }}>
              Faculty Leave Approvals
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
            Review, sanction, and manage absence applications submitted by faculty members.
          </Typography>
        </Box>
      </Box>

      {/* ── KPI Summary Cards ────────────────────────────────────────── */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
          gap: 2,
          width: '100%',
          mb: 3
        }}
      >
        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: stats.pending > 0 ? alpha('#f59e0b', 0.4) : border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Pending Review
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#f59e0b', 0.12), color: '#f59e0b' }}>
              <Clock size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: stats.pending > 0 ? '#f59e0b' : 'inherit' }}>
            {stats.pending}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Requires sanction or rejection
          </Typography>
        </Card>

        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Approved
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#10b981', 0.12), color: '#10b981' }}>
              <CheckCircle2 size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: '#10b981' }}>
            {stats.approved}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Sanctioned leaves
          </Typography>
        </Card>

        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Rejected
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444' }}>
              <XCircle size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700, color: '#ef4444' }}>
            {stats.rejected}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Declined requests
          </Typography>
        </Card>

        <Card
          sx={{
            p: 2.2,
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: 'none'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Total Applications
            </Typography>
            <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}>
              <FileText size={16} />
            </Box>
          </Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {stats.total}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
            Across all departments
          </Typography>
        </Card>
      </Box>

      {/* ── Navigation Tabs (Flush With Bottom Border) ───────────────── */}
      <Box sx={{ borderBottom: '1px solid', borderColor: border, mb: 2.5 }}>
        <Tabs
          value={tabFilter}
          onChange={(_, val) => setTabFilter(val)}
          sx={{
            minHeight: 42,
            '& .MuiTabs-indicator': { bgcolor: brandTeal, height: 2.5 },
            '& .MuiTab-root': {
              minHeight: 42,
              py: 1,
              px: { xs: 1.5, sm: 2.5 },
              fontSize: '0.84rem',
              fontWeight: 500,
              textTransform: 'none',
              color: 'text.secondary',
              '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 }
            }
          }}
        >
          <Tab value="all" label={`All (${stats.total})`} />
          <Tab value="Pending" label={`Pending (${stats.pending})`} />
          <Tab value="Approved" label={`Approved (${stats.approved})`} />
          <Tab value="Rejected" label={`Rejected (${stats.rejected})`} />
        </Tabs>
      </Box>

      {/* ── Filters Toolbar Card ─────────────────────────────────────── */}
      <Card
        sx={{
          borderRadius: 2,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          boxShadow: 'none',
          mb: 2.5,
          p: 1.5
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 1.5 }}>
          <TextField
            size="small"
            placeholder="Search faculty, ID, reason, substitute..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />,
                sx: { borderRadius: 2, fontSize: '0.8rem', minWidth: { xs: '100%', sm: 280 }, height: 36 }
              }
            }}
          />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Select
              size="small"
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              displayEmpty
              sx={{
                minWidth: 150,
                height: 36,
                borderRadius: 2,
                fontSize: '0.8rem',
                bgcolor: isDark ? '#121212' : '#ffffff',
                border: '1px solid',
                borderColor: border,
                '& fieldset': { border: 'none' },
                '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
              }}
            >
              {departments.map((d) => (
                <MenuItem key={d} value={d} sx={{ fontSize: '0.8rem' }}>
                  {d === 'All' ? 'All Departments' : `Dept: ${d}`}
                </MenuItem>
              ))}
            </Select>

            <Select
              size="small"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              displayEmpty
              sx={{
                minWidth: 140,
                height: 36,
                borderRadius: 2,
                fontSize: '0.8rem',
                bgcolor: isDark ? '#121212' : '#ffffff',
                border: '1px solid',
                borderColor: border,
                '& fieldset': { border: 'none' },
                '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
              }}
            >
              <MenuItem value="All" sx={{ fontSize: '0.8rem' }}>All Types</MenuItem>
              <MenuItem value="CL" sx={{ fontSize: '0.8rem' }}>Casual Leave (CL)</MenuItem>
              <MenuItem value="SL" sx={{ fontSize: '0.8rem' }}>Sick Leave (SL)</MenuItem>
              <MenuItem value="EL" sx={{ fontSize: '0.8rem' }}>Earned Leave (EL)</MenuItem>
              <MenuItem value="OD" sx={{ fontSize: '0.8rem' }}>On Duty (OD)</MenuItem>
            </Select>
          </Box>
        </Box>
      </Card>

      {/* ── Main Leave Requests Table ────────────────────────────────── */}
      <Card
        sx={{
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          boxShadow: 'none',
          overflow: 'hidden'
        }}
      >
        <TableContainer>
          <Table sx={{ minWidth: 800 }}>
            <TableHead sx={{ bgcolor: headerBg }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary', py: 1.5 }}>
                  Faculty Member
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary', py: 1.5 }}>
                  Leave Type
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary', py: 1.5 }}>
                  Duration & Dates
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary', py: 1.5 }}>
                  Reason & Substitute
                </TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary', py: 1.5 }}>
                  Status
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 600, fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'text.secondary', py: 1.5, pr: 3 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredLeaves.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                      <CalendarClock size={36} style={{ opacity: 0.3 }} />
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                        No leave applications match the selected filter.
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              ) : (
                filteredLeaves.map((l) => {
                  const statusStyling = getStatusColor(l.status)
                  return (
                    <TableRow
                      key={l.id}
                      hover
                      sx={{
                        '&:last-child td, &:last-child th': { border: 0 },
                        transition: 'background-color 0.15s ease'
                      }}
                    >
                      {/* Faculty Info */}
                      <TableCell sx={{ py: 1.8 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Avatar sx={{ width: 34, height: 34, bgcolor: alpha(brandTeal, 0.15), color: brandTeal, fontWeight: 700, fontSize: '0.82rem' }}>
                            {l.facultyName.charAt(0)}
                          </Avatar>
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                              {l.facultyName}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.2 }}>
                              <Chip
                                label={l.facultyDept}
                                size="small"
                                sx={{ height: 18, fontSize: '0.66rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.08), color: brandTeal }}
                              />
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                                {l.facultyId}
                              </Typography>
                            </Box>
                          </Box>
                        </Box>
                      </TableCell>

                      {/* Leave Type */}
                      <TableCell sx={{ py: 1.8 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                          {l.type}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          Code: {l.typeCode}
                        </Typography>
                      </TableCell>

                      {/* Duration & Dates */}
                      <TableCell sx={{ py: 1.8 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                          {l.dates}
                        </Typography>
                        <Chip
                          label={`${l.days} Day${l.days > 1 ? 's' : ''}`}
                          size="small"
                          sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, mt: 0.4, bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9' }}
                        />
                      </TableCell>

                      {/* Reason & Substitute */}
                      <TableCell sx={{ py: 1.8, maxWidth: 260 }}>
                        <Typography variant="body2" sx={{ fontSize: '0.8rem', color: 'text.primary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {l.reason}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.4 }}>
                          <UserCheck size={13} style={{ opacity: 0.6 }} />
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                            Sub: {l.substitute}
                          </Typography>
                        </Box>
                      </TableCell>

                      {/* Status */}
                      <TableCell sx={{ py: 1.8 }}>
                        <Chip
                          label={l.status}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            bgcolor: statusStyling.bg,
                            color: statusStyling.text,
                            border: '1px solid',
                            borderColor: statusStyling.border
                          }}
                        />
                        {l.approvedBy && (
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.68rem', mt: 0.4 }}>
                            By {l.approvedBy}
                          </Typography>
                        )}
                      </TableCell>

                      {/* Action Buttons */}
                      <TableCell align="right" sx={{ py: 1.8, pr: 3 }}>
                        {l.status === 'Pending' ? (
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              onClick={() => handleOpenAction(l, 'approve')}
                              startIcon={<Check size={14} />}
                              sx={{
                                height: 30,
                                fontSize: '0.74rem',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                textTransform: 'none',
                                bgcolor: '#10b981',
                                '&:hover': { bgcolor: '#059669' }
                              }}
                            >
                              Approve
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              onClick={() => handleOpenAction(l, 'reject')}
                              startIcon={<X size={14} />}
                              sx={{
                                height: 30,
                                fontSize: '0.74rem',
                                fontWeight: 600,
                                borderRadius: 1.5,
                                textTransform: 'none',
                                borderColor: alpha('#ef4444', 0.4),
                                color: '#ef4444',
                                '&:hover': { bgcolor: alpha('#ef4444', 0.08), borderColor: '#ef4444' }
                              }}
                            >
                              Reject
                            </Button>
                          </Box>
                        ) : (
                          <Button
                            size="small"
                            variant="text"
                            onClick={() => handleOpenAction(l, l.status === 'Approved' ? 'reject' : 'approve')}
                            sx={{
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              textTransform: 'none',
                              color: brandTeal
                            }}
                          >
                            {l.status === 'Approved' ? 'Revoke Approval' : 'Re-Approve'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* ── Decision Confirmation Dialog ─────────────────────────────── */}
      <Dialog
        open={actionDialog.open}
        onClose={() => setActionDialog({ open: false, item: null, type: 'approve', remarks: '' })}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2.5,
            p: 0.5,
            bgcolor: isDark ? '#121212' : '#ffffff'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1.05rem', pb: 1, pt: 2, px: 3 }}>
          {actionDialog.type === 'approve' ? 'Sanction Leave Request' : 'Decline Leave Request'}
        </DialogTitle>
        <DialogContent sx={{ px: 3 }}>
          {actionDialog.item && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.88rem' }}>
                {actionDialog.item.facultyName} ({actionDialog.item.facultyDept})
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                {actionDialog.item.type} • {actionDialog.item.dates} ({actionDialog.item.days} Day{actionDialog.item.days > 1 ? 's' : ''})
              </Typography>

              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, mb: 2 }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600, mb: 0.3 }}>
                  Reason:
                </Typography>
                <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
                  {actionDialog.item.reason}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Nominated Substitute: <strong>{actionDialog.item.substitute}</strong>
                </Typography>
              </Box>

              <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 0.5 }}>
                Admin / HOD Remarks
              </Typography>
              <TextField
                fullWidth
                size="small"
                value={actionDialog.remarks}
                onChange={(e) => setActionDialog(d => ({ ...d, remarks: e.target.value }))}
                placeholder="Optional remarks or notes..."
                multiline
                rows={2}
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, px: 3 }}>
          <Button
            onClick={() => setActionDialog({ open: false, item: null, type: 'approve', remarks: '' })}
            color="inherit"
            sx={{ fontWeight: 500, fontSize: '0.8rem' }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirmAction}
            variant="contained"
            color={actionDialog.type === 'approve' ? 'success' : 'error'}
            sx={{
              borderRadius: 2,
              px: 2.5,
              fontWeight: 600,
              fontSize: '0.8rem',
              bgcolor: actionDialog.type === 'approve' ? '#10b981' : '#ef4444',
              '&:hover': { bgcolor: actionDialog.type === 'approve' ? '#059669' : '#dc2626' }
            }}
          >
            {actionDialog.type === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Snackbar Notifications ───────────────────────────────────── */}
      <Snackbar
        open={!!snack}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={snack?.severity || 'info'}
          onClose={() => setSnack(null)}
          sx={{ borderRadius: 2, fontSize: '0.82rem' }}
        >
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default LeaveApprovals
