import React, { useState, useMemo, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, Button, Stack, TextField,
  CircularProgress, Alert, Chip, Checkbox, FormControlLabel,
  Divider, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Radio, RadioGroup, FormControl, FormLabel,
  Stepper, Step, StepLabel, Paper,
} from '@mui/material';
import {
  Download, ChevronRight, ChevronLeft, Eye, BarChart3,
  CheckCircle2, UserX, TrendingUp, TrendingDown,
} from 'lucide-react';
import { useSections, type SectionRecord } from '../../../hooks/useApi';
import apiClient from '../../../config/apiClient';

interface DailySummary {
  date: string;
  student_filter: string;
  total_students: number;
  total_present: number;
  total_absent: number;
  overall_percentage: number;
  sections: {
    section_id: string;
    section_name: string;
    total_students: number;
    present: number;
    absent: number;
    percentage: number;
    sessions_count: number;
  }[];
}

interface StudentDetail {
  roll: string;
  name: string;
  present_days: number;
  total_days: number;
  percentage: number;
  daily: Record<string, string>;
}

interface StudentDetailsResponse {
  section_id: string;
  start_date: string;
  end_date: string;
  student_filter: string;
  dates: string[];
  students: StudentDetail[];
}

const YEAR_MAP: Record<string, string> = { '2': 'II Year', '3': 'III Year', '4': 'IV Year' };

const getYearLabel = (name: string) => {
  const m = name.match(/(\d)[A-E]$/);
  return m ? (YEAR_MAP[m[1]] || 'Other') : 'Other';
};

const getShortName = (name: string) => {
  const m = name.match(/CSE_AIML_(\d[A-E])$/);
  return m ? `Year${m[1]}` : name;
};

const getPctColor = (pct: number) => {
  if (pct >= 75) return '#16A34A';
  if (pct >= 50) return '#D97706';
  return '#DC2626';
};

const steps = ['Select Date', 'Select Sections', 'Preview & Download'];

const Reports: React.FC = () => {
  const { data: sections } = useSections();
  const [activeStep, setActiveStep] = useState(0);

  // Step 1: Date
  const [dateMode, setDateMode] = useState<'today' | 'yesterday' | 'custom'>('yesterday');
  const [customDate, setCustomDate] = useState(new Date(Date.now() - 86400000).toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('2026-07-08');
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Step 2: Sections + Filter
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [studentFilter, setStudentFilter] = useState<'active' | 'detained' | 'all'>('active');

  // Step 3: Preview
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null);
  const [studentDetails, setStudentDetails] = useState<StudentDetailsResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [previewSection, setPreviewSection] = useState<string>('');

  const yearGroups = useMemo(() => {
    const groups: Record<string, SectionRecord[]> = {};
    (sections || []).forEach((s) => {
      const label = getYearLabel(s.name);
      groups[label] = groups[label] || [];
      groups[label].push(s);
    });
    return groups;
  }, [sections]);

  const sortedYears = useMemo(() => {
    return Object.keys(yearGroups).sort((a, b) => {
      const order = ['II Year', 'III Year', 'IV Year', 'Other'];
      return order.indexOf(a) - order.indexOf(b);
    });
  }, [yearGroups]);

  const targetDate = useMemo(() => {
    if (dateMode === 'today') return new Date().toISOString().split('T')[0];
    if (dateMode === 'yesterday') return new Date(Date.now() - 86400000).toISOString().split('T')[0];
    return customDate;
  }, [dateMode, customDate]);

  const toggleSection = (id: string) => {
    setSelectedSections((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]);
  };

  const toggleYear = (yr: string) => {
    const ids = (yearGroups[yr] || []).map((s) => s.id);
    const allSelected = ids.every((id) => selectedSections.includes(id));
    setSelectedSections((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    );
  };

  const loadPreview = useCallback(async () => {
    if (selectedSections.length === 0) { setError('Select at least one section'); return; }
    setLoadingPreview(true);
    setError('');
    try {
      const summaryRes = await apiClient.get('/api/v2/admin/reports/daily-summary', {
        params: { target_date: targetDate, student_filter: studentFilter },
      });
      setDailySummary(summaryRes.data);

      const firstSection = selectedSections[0];
      setPreviewSection(firstSection);
      const detailsRes = await apiClient.get('/api/v2/admin/reports/student-details', {
        params: {
          section_id: firstSection,
          start_date: startDate,
          end_date: endDate,
          student_filter: studentFilter,
        },
      });
      setStudentDetails(detailsRes.data);
      setActiveStep(2);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load data');
    } finally {
      setLoadingPreview(false);
    }
  }, [selectedSections, targetDate, studentFilter, startDate, endDate]);

  const loadStudentDetails = async (sectionId: string) => {
    setPreviewSection(sectionId);
    try {
      const res = await apiClient.get('/api/v2/admin/reports/student-details', {
        params: { section_id: sectionId, start_date: startDate, end_date: endDate, student_filter: studentFilter },
      });
      setStudentDetails(res.data);
    } catch {}
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await apiClient.get('/api/v2/admin/reports/attendance-export', {
        params: {
          section_ids: selectedSections.join(','),
          start_date: startDate,
          end_date: endDate,
          student_filter: studentFilter,
        },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = selectedSections.length === 1
        ? `attendance_${selectedSections[0]}_${startDate}_${endDate}.xlsx`
        : `attendance_${selectedSections.length}_sections_${startDate}_${endDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  const formatDate = (d: string) => {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <BarChart3 size={28} color="#4472C4" />
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>Attendance Reports</Typography>
          <Typography variant="caption" color="text.secondary">
            View, analyze, and export attendance data
          </Typography>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* Stepper */}
      <Stepper activeStep={activeStep} sx={{ mb: 3 }}>
        {steps.map((label) => (
          <Step key={label}><StepLabel>{label}</StepLabel></Step>
        ))}
      </Stepper>

      {/* Step 1: Select Date */}
      {activeStep === 0 && (
        <Card sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Select Date Range</Typography>

            <FormControl component="fieldset" sx={{ mb: 2 }}>
              <RadioGroup row value={dateMode} onChange={(e) => setDateMode(e.target.value as any)}>
                <FormControlLabel value="today" control={<Radio />} label="Today" />
                <FormControlLabel value="yesterday" control={<Radio />} label="Yesterday" />
                <FormControlLabel value="custom" control={<Radio />} label="Custom Date" />
              </RadioGroup>
            </FormControl>

            {dateMode === 'custom' && (
              <TextField
                label="Date"
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                size="small"
                sx={{ mb: 2, maxWidth: 200 }}
                InputLabelProps={{ shrink: true }}
              />
            )}

            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>Excel Export Range</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1.5, display: 'block' }}>
              The Excel will include attendance data from start date to end date
            </Typography>
            <Stack direction="row" spacing={1.5}>
              <TextField
                label="From"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                size="small"
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                label="To"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                size="small"
                InputLabelProps={{ shrink: true }}
              />
            </Stack>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
              <Button
                variant="contained"
                endIcon={<ChevronRight />}
                onClick={() => setActiveStep(1)}
                sx={{ bgcolor: '#4472C4', '&:hover': { bgcolor: '#3461B3' }, fontWeight: 700, textTransform: 'none' }}
              >
                Next: Select Sections
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Select Sections */}
      {activeStep === 1 && (
        <Card sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          <CardContent sx={{ p: 3 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Select Sections</Typography>

            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <Chip
                label="All Sections"
                onClick={() => setSelectedSections((sections || []).map((s) => s.id))}
                color={selectedSections.length === (sections || []).length ? 'primary' : 'default'}
                variant={selectedSections.length === (sections || []).length ? 'filled' : 'outlined'}
                size="small"
                sx={{ fontWeight: 600 }}
              />
              <Chip
                label="Clear"
                onClick={() => setSelectedSections([])}
                variant="outlined"
                size="small"
                sx={{ fontWeight: 600 }}
              />
            </Stack>

            {sortedYears.map((yr) => {
              const secs = yearGroups[yr] || [];
              const allSelected = secs.every((s) => selectedSections.includes(s.id));
              return (
                <Box key={yr} sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: '#57534E', fontSize: '0.72rem' }}>{yr}</Typography>
                    <Button size="small" onClick={() => toggleYear(yr)} sx={{ minWidth: 0, fontSize: '0.6rem', textTransform: 'none', color: '#A8A29E' }}>
                      {allSelected ? 'Clear' : 'All'}
                    </Button>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 0.5, ml: 1.5 }}>
                    {secs.map((s) => (
                      <FormControlLabel
                        key={s.id}
                        control={<Checkbox checked={selectedSections.includes(s.id)} onChange={() => toggleSection(s.id)} size="small" sx={{ p: 0.5 }} />}
                        label={<Typography variant="caption" sx={{ fontSize: '0.7rem' }}>{s.name} <span style={{ color: '#A8A29E' }}>({s.student_count})</span></Typography>}
                        sx={{ m: 0 }}
                      />
                    ))}
                  </Box>
                </Box>
              );
            })}

            <Divider sx={{ my: 2 }} />

            <FormControl component="fieldset">
              <FormLabel sx={{ fontSize: '0.8rem', fontWeight: 600 }}>Student Filter</FormLabel>
              <RadioGroup row value={studentFilter} onChange={(e) => setStudentFilter(e.target.value as any)}>
                <FormControlLabel value="active" control={<Radio />} label={<Typography variant="caption">Active Students</Typography>} />
                <FormControlLabel value="detained" control={<Radio />} label={<Typography variant="caption">Detained Only</Typography>} />
                <FormControlLabel value="all" control={<Radio />} label={<Typography variant="caption">All Students</Typography>} />
              </RadioGroup>
            </FormControl>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3 }}>
              <Button startIcon={<ChevronLeft />} onClick={() => setActiveStep(0)} sx={{ textTransform: 'none' }}>Back</Button>
              <Button
                variant="contained"
                endIcon={<Eye />}
                onClick={loadPreview}
                disabled={selectedSections.length === 0 || loadingPreview}
                startIcon={loadingPreview ? <CircularProgress size={16} color="inherit" /> : undefined}
                sx={{ bgcolor: '#4472C4', '&:hover': { bgcolor: '#3461B3' }, fontWeight: 700, textTransform: 'none' }}
              >
                {loadingPreview ? 'Loading...' : 'Preview Data'}
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Preview & Download */}
      {activeStep === 2 && dailySummary && (
        <Box>
          {/* Classroom-Style Summary */}
          <Paper sx={{ p: 3, mb: 2, borderRadius: 2, border: '1px solid #E7E5E4' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.3 }}>
                  {studentFilter === 'active' ? 'Active' : studentFilter === 'detained' ? 'Detained' : 'All'} Students Attendance
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
                  Date: {formatDate(dailySummary.date)}
                </Typography>
              </Box>
              <Chip
                icon={dailySummary.overall_percentage >= 75 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                label={`${dailySummary.overall_percentage}%`}
                sx={{
                  fontWeight: 800,
                  fontSize: '1.1rem',
                  height: 40,
                  bgcolor: dailySummary.overall_percentage >= 75 ? 'rgba(22,163,74,0.1)' : dailySummary.overall_percentage >= 50 ? 'rgba(217,119,6,0.1)' : 'rgba(220,38,38,0.1)',
                  color: getPctColor(dailySummary.overall_percentage),
                  border: `1px solid ${getPctColor(dailySummary.overall_percentage)}30`,
                }}
              />
            </Box>

            {/* Section Lines */}
            <Box sx={{ mb: 2 }}>
              {dailySummary.sections.map((sec) => {
                const isSelected = previewSection === sec.section_id;
                return (
                  <Box
                    key={sec.section_id}
                    onClick={() => loadStudentDetails(sec.section_id)}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      py: 0.75,
                      px: 1.5,
                      mx: -1.5,
                      cursor: 'pointer',
                      borderRadius: 1,
                      bgcolor: isSelected ? 'rgba(68,114,196,0.06)' : 'transparent',
                      borderLeft: isSelected ? '3px solid #4472C4' : '3px solid transparent',
                      '&:hover': { bgcolor: 'rgba(68,114,196,0.04)' },
                      transition: 'all 0.12s',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#1C1917', minWidth: 100 }}>
                        {getShortName(sec.section_name)}
                      </Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600, color: getPctColor(sec.percentage), fontSize: '0.85rem' }}>
                        {sec.present}/{sec.total_students}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 60, height: 4, bgcolor: '#E7E5E4', borderRadius: 2, overflow: 'hidden' }}>
                        <Box sx={{ width: `${sec.percentage}%`, height: '100%', bgcolor: getPctColor(sec.percentage), borderRadius: 2 }} />
                      </Box>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: getPctColor(sec.percentage), minWidth: 40, textAlign: 'right' }}>
                        {sec.percentage}%
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>

            {/* Overall Total */}
            <Divider sx={{ my: 1.5 }} />
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Typography variant="body2" sx={{ fontWeight: 800, color: '#1C1917' }}>
                Total Count
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 800, color: getPctColor(dailySummary.overall_percentage) }}>
                {dailySummary.total_present}/{dailySummary.total_students} ({dailySummary.overall_percentage}%)
              </Typography>
            </Box>
          </Paper>

          {/* Student Details Table */}
          {studentDetails && (
            <Card sx={{ borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', mb: 2 }}>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    {studentDetails.students.length} Students — {previewSection}
                  </Typography>
                  <Chip label={`${studentDetails.dates.length} days`} size="small" variant="outlined" />
                </Box>

                <TableContainer sx={{ maxHeight: 500, border: '1px solid #E7E5E4', borderRadius: 1 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: '#F5F5F4', width: 40 }}>#</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: '#F5F5F4' }}>Roll No</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: '#F5F5F4' }}>Name</TableCell>
                        {studentDetails.dates.map((d) => (
                          <TableCell key={d} sx={{ fontWeight: 700, fontSize: '0.6rem', bgcolor: '#F5F5F4', textAlign: 'center', p: 0.5, minWidth: 32 }}>
                            {new Date(d + 'T00:00:00').getDate()}/{new Date(d + 'T00:00:00').getMonth() + 1}
                          </TableCell>
                        ))}
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: '#F5F5F4', textAlign: 'center' }}>Present</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: '#F5F5F4', textAlign: 'center' }}>%</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {studentDetails.students.map((s, idx) => (
                        <TableRow key={s.roll} hover>
                          <TableCell sx={{ fontSize: '0.65rem', color: '#A8A29E' }}>{idx + 1}</TableCell>
                          <TableCell sx={{ fontSize: '0.7rem', fontWeight: 600 }}>{s.roll}</TableCell>
                          <TableCell sx={{ fontSize: '0.7rem' }}>{s.name}</TableCell>
                          {studentDetails.dates.map((d) => {
                            const status = s.daily[d];
                            return (
                              <TableCell key={d} sx={{ textAlign: 'center', p: 0.5 }}>
                                {status === 'present' ? (
                                  <CheckCircle2 size={14} color="#16A34A" />
                                ) : status === 'absent' ? (
                                  <UserX size={14} color="#DC2626" />
                                ) : (
                                  <Typography variant="caption" color="text.secondary">-</Typography>
                                )}
                              </TableCell>
                            );
                          })}
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', textAlign: 'center' }}>{s.present_days}</TableCell>
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', textAlign: 'center', color: getPctColor(s.percentage) }}>{s.percentage}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Button startIcon={<ChevronLeft />} onClick={() => setActiveStep(1)} sx={{ textTransform: 'none' }}>Back</Button>
            <Button
              variant="contained"
              startIcon={downloading ? <CircularProgress size={16} color="inherit" /> : <Download size={16} />}
              onClick={handleDownload}
              disabled={downloading}
              sx={{ bgcolor: '#4472C4', '&:hover': { bgcolor: '#3461B3' }, fontWeight: 700, textTransform: 'none', px: 4 }}
            >
              {downloading ? 'Generating...' : 'Download Excel'}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default Reports;
