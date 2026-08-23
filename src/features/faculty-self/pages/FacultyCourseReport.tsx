import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box, Typography, Card, Chip, Grid, Table, TableBody, TableCell,
  TableHead, TableRow, Stack, alpha, useTheme, IconButton, Button,
  LinearProgress, CircularProgress
} from '@mui/material';
import { ArrowLeft, Users, CheckCircle2, AlertTriangle, FileText, Download } from 'lucide-react';
import { motion } from 'framer-motion';
import { useFacultyCourseReport } from '../hooks/useFaculty';

const FacultyCourseReport = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { courseId, sectionId } = useParams<{ courseId: string; sectionId: string }>();

  const { data: reportData, isLoading } = useFacultyCourseReport(courseId || '')

  const DUMMY_REPORT = (reportData?.students || reportData?.data || []).map((s: any, i: number) => ({
    id: s.student_id || s.id || `stu-${i}`,
    name: s.student_name || s.name || `Student ${i + 1}`,
    roll: s.roll_number || s.roll || `22XYZ1A${String(i + 1).padStart(4, '0')}`,
    attendancePct: s.attendance_pct || s.pct || 0,
    classesAttended: s.classes_attended || s.attended || 0,
    totalClasses: s.total_classes || s.total || 42
  })).sort((a: any, b: any) => b.attendancePct - a.attendancePct)

  const avgAttendance = DUMMY_REPORT.length ? (DUMMY_REPORT.reduce((a: any, c: any) => a + c.attendancePct, 0) / DUMMY_REPORT.length).toFixed(1) : '0.0'
  const atRiskCount = DUMMY_REPORT.filter((s: any) => s.attendancePct < 75).length

  if (isLoading) {
    return (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={28} />
      </Box>
    )
  }

  return (
    <Box component={motion.div} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} sx={{ pb: 6 }}>
      
      {/* Back button and Header */}
      <Box sx={{ mb: 4, display: 'flex', flexWrap: 'wrap', gap: 3, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Button 
            startIcon={<ArrowLeft size={18} />} 
            onClick={() => navigate('/dashboard/faculty/attendance')}
            sx={{ mb: 2, color: 'text.secondary', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
          >
            Back to Overview
          </Button>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em', color: 'text.primary', display: 'flex', alignItems: 'center', gap: 2 }}>
            <FileText size={32} /> {courseId} Report
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ fontWeight: 500 }}>
            Detailed attendance analysis for Section <Chip label={sectionId} size="small" sx={{ fontWeight: 700 }} />
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Download size={18} />} sx={{ borderRadius: 2, fontWeight: 700 }}>
          Export PDF
        </Button>
      </Box>

      {/* KPI Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 3, borderRadius: 4, boxShadow: '0 4px 24px rgba(0,0,0,0.03)', border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' }}>
                <Users size={28} />
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>Total Students</Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary' }}>{DUMMY_REPORT.length}</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 3, borderRadius: 4, boxShadow: '0 4px 24px rgba(0,0,0,0.03)', border: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: alpha('#F59E0B', 0.1), color: '#F59E0B' }}>
                <CheckCircle2 size={28} />
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>Class Average</Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary' }}>{avgAttendance}%</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 3, borderRadius: 4, boxShadow: '0 4px 24px rgba(0,0,0,0.03)', border: '1px solid', borderColor: 'error.light', bgcolor: alpha(theme.palette.error.main, 0.02) }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: alpha(theme.palette.error.main, 0.1), color: 'error.main' }}>
                <AlertTriangle size={28} />
              </Box>
              <Box>
                <Typography variant="body2" color="error.main" sx={{ fontWeight: 600 }}>Defaulters (&lt; 75%)</Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: 'error.main' }}>{atRiskCount}</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
      </Grid>

      {/* Student List */}
      <Card sx={{ borderRadius: 4, boxShadow: '0 4px 24px rgba(0,0,0,0.03)', overflow: 'hidden' }}>
        <Table>
          <TableHead sx={{ bgcolor: alpha(theme.palette.text.primary, 0.02) }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 800, color: 'text.secondary', borderBottom: 'none' }}>Roll Number</TableCell>
              <TableCell sx={{ fontWeight: 800, color: 'text.secondary', borderBottom: 'none' }}>Student Name</TableCell>
              <TableCell sx={{ fontWeight: 800, color: 'text.secondary', borderBottom: 'none' }}>Classes Attended</TableCell>
              <TableCell sx={{ fontWeight: 800, color: 'text.secondary', borderBottom: 'none' }}>Overall Percentage</TableCell>
              <TableCell align="right" sx={{ fontWeight: 800, color: 'text.secondary', borderBottom: 'none' }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {DUMMY_REPORT.map((s, index) => {
              const color = s.attendancePct >= 80 ? '#10B981' : s.attendancePct >= 75 ? '#F59E0B' : '#EF4444';
              const statusText = s.attendancePct >= 75 ? 'Safe' : 'Critical';
              return (
                <TableRow 
                  component={motion.tr}
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.5) }}
                  key={s.id} hover
                  sx={{ '&:last-child td': { border: 0 } }}
                >
                  <TableCell>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{s.roll}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.name}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {s.classesAttended} <Typography component="span" variant="caption" color="text.secondary">/ {s.totalClasses}</Typography>
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, maxWidth: 200 }}>
                      <Box sx={{ flexGrow: 1, height: 6, bgcolor: alpha(theme.palette.text.primary, 0.05), borderRadius: 3, overflow: 'hidden' }}>
                        <Box sx={{ height: '100%', width: `${s.attendancePct}%`, bgcolor: color, borderRadius: 3 }} />
                      </Box>
                      <Typography variant="body2" sx={{ fontWeight: 800, color, minWidth: 45 }}>
                        {s.attendancePct.toFixed(1)}%
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="right">
                    <Chip label={statusText} size="small" sx={{ fontWeight: 700, borderRadius: 1.5, bgcolor: alpha(color, 0.1), color: color }} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>

    </Box>
  );
};

export default FacultyCourseReport;
