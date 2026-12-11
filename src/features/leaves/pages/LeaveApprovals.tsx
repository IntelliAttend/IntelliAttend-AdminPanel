import React, { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Snackbar, Alert, alpha, useTheme, Chip, Tabs, Tab,
  Avatar, Select, CircularProgress
} from '@mui/material'
import {
  CalendarClock, CheckCircle2, Clock, XCircle, Search, UserCheck, Check, X,
  FileText,
} from 'lucide-react'
import { useAdminLeaves, useReviewLeave } from '../hooks/useLeaves'
import { Reveal } from '@shared/components/Reveal'
import SubstitutionDialog from '@features/timetable/components/SubstitutionDialog'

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

const TYPE_LABELS: Record<string, string> = {
  CL: 'Casual Leave',
  SL: 'Sick Leave',
  EL: 'Earned Leave',
  OD: 'On Duty',
}

const fmtDate = (iso: string) => {
  const d = new Date(iso + 'T00:00:00')
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const LeaveApprovals: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  // ── Real API data ─────────────────────────────────────────────────
  const { data: apiLeaves = [], isLoading } = useAdminLeaves()
  const reviewLeave = useReviewLeave()

  // Adapt API rows to the display shape used by this page
  const leaves: LeaveItem[] = useMemo(
    () =>
      apiLeaves.map((r) => ({
        id: r.id,
        facultyName: r.faculty_name || r.faculty_id,
        facultyId: r.faculty_id,
        facultyEmail: '',
        facultyDept: '',
        facultyDesignation: '',
        type: TYPE_LABELS[r.leave_type] || r.leave_type,
        typeCode: r.leave_type as LeaveItem['typeCode'],
        dates: `${fmtDate(r.from_date)} – ${fmtDate(r.to_date)}`,
        days: r.days,
        status:
          r.status === 'approved'
            ? 'Approved'
            : r.status === 'rejected' || r.status === 'cancelled'
              ? 'Rejected'
              : 'Pending',
        reason: r.reason,
        substitute: r.substitute_name || r.substitute_faculty_id || 'None',
        appliedOn: r.created_at ? fmtDate(r.created_at.slice(0, 10)) : '',
        approvedBy: r.reviewer_name || undefined,
        remarks: r.review_comment || undefined,
      })),
    [apiLeaves]
  )

  const [tabFilter, setTabFilter] = useState<'all' | 'Pending' | 'Approved' | 'Rejected'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterDept, setFilterDept] = useState('All')
  const [filterType, setFilterType] = useState('All')
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' | 'info' } | null>(null)
  const [substitutionFor, setSubstitutionFor] = useState<string | null>(null)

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
    reviewLeave.mutate(
      { requestId: actionDialog.item.id, action: actionDialog.type as 'approve' | 'reject' },
      {
        onSuccess: () => {
          setActionDialog({ open: false, item: null, type: 'approve', remarks: '' })
          setSnack({
            msg: `Leave request ${actionDialog.type === 'approve' ? 'Approved' : 'Rejected'} successfully.`,
            severity: actionDialog.type === 'approve' ? 'success' : 'info'
          })
        },
        onError: (err: any) => {
          setSnack({
            msg: err?.response?.data?.detail || `Failed to ${actionDialog.type} leave request.`,
            severity: 'error'
          })
        }
      }
    )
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
      <Reveal as="div" delay={0.05} y={9}>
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
      </Reveal>

      {/* ── KPI Summary Cards ────────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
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
      </Reveal>

      {/* ── Navigation Tabs (Flush With Bottom Border) ───────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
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
      </Reveal>

      {/* ── Filters Toolbar Card ─────────────────────────────────────── */}
      <Reveal as="div" delay={0.26} y={9}>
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
      </Reveal>

      {/* ── Main Leave Requests Table ────────────────────────────────── */}
      <Reveal as="div" delay={0.33} y={9}>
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
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={26} />
                  </TableCell>
                </TableRow>
              ) : filteredLeaves.length === 0 ? (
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
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                            {l.status === 'Approved' && (
                              <Button
                                size="small"
                                variant="outlined"
                                onClick={() => setSubstitutionFor(l.id)}
                                sx={{
                                  height: 30,
                                  fontSize: '0.74rem',
                                  fontWeight: 600,
                                  textTransform: 'none',
                                  color: brandTeal,
                                  borderColor: alpha(brandTeal, 0.4),
                                }}
                              >
                                Assign Substitute
                              </Button>
                            )}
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
                          </Box>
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
      </Reveal>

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

      <SubstitutionDialog
        open={Boolean(substitutionFor)}
        leaveRequestId={substitutionFor}
        onClose={() => setSubstitutionFor(null)}
        onDone={(message) => setSnack({ msg: message, severity: 'success' })}
      />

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
