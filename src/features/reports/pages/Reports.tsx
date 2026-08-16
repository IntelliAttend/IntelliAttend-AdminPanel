import React, { useState, useMemo, useCallback } from 'react';
import {
  Box, Typography, Card, CardContent, Button, Stack, TextField,
  CircularProgress, Alert, Chip, Divider, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Radio, RadioGroup, FormControl,
  FormLabel, FormControlLabel, Stepper, Step, StepLabel, Paper, Avatar,
  IconButton, Tooltip, useMediaQuery, useTheme,
} from '@mui/material';
import {
  Download, ChevronRight, ChevronLeft, Eye, BarChart3, CheckCircle2,
  UserX, Copy, Check, Calendar, CalendarRange,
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

const YEAR_CONFIG: Record<string, { label: string; short: string; color: string; bg: string }> = {
  '2': { label: 'II Year', short: '2nd Year', color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.12)' },
  '3': { label: 'III Year', short: '3rd Year', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.12)' },
  '4': { label: 'Final Year', short: 'Final Year', color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
};

const getYearConfig = (name: string) => {
  const m = name.match(/(\d)[A-E]$/);
  return m ? YEAR_CONFIG[m[1]] || { label: 'Other', short: 'Other', color: '#78716C', bg: '#F5F5F4' } : { label: 'Other', short: 'Other', color: '#78716C', bg: '#F5F5F4' };
};

const getShortSectionName = (name: string) => {
  const m = name.match(/CSE_AIML_(\d)([A-E])$/);
  if (!m) return name;
  const yearMap: Record<string, string> = { '2': 'II', '3': 'III', '4': 'IV' };
  return `${yearMap[m[1]] || m[1]} ${m[2]}`;
};

const getPctColor = (pct: number) => {
  if (pct >= 75) return '#16A34A';
  if (pct >= 50) return '#D97706';
  return '#DC2626';
};

const toLocalDate = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const today = () => toLocalDate(new Date());
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return toLocalDate(d); };

const steps = ['Select Date', 'Select Sections', 'Preview & Download'];

const Reports: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { data: sections } = useSections();
  const [activeStep, setActiveStep] = useState(0);

  // Unified date state
  const [dateMode, setDateMode] = useState<'single' | 'range'>('single');
  const [selectedDate, setSelectedDate] = useState(yesterday());
  const [rangeStart, setRangeStart] = useState('2026-07-08');
  const [rangeEnd, setRangeEnd] = useState(today());

  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [studentFilter, setStudentFilter] = useState<'active' | 'detained' | 'all'>('active');

  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null);
  const [studentDetails, setStudentDetails] = useState<StudentDetailsResponse | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [previewSection, setPreviewSection] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Derived dates for API calls
  const summaryDate = dateMode === 'single' ? selectedDate : rangeStart;
  const exportStart = dateMode === 'single' ? selectedDate : rangeStart;
  const exportEnd = dateMode === 'single' ? selectedDate : rangeEnd;

  const yearGroups = useMemo(() => {
    const groups: Record<string, SectionRecord[]> = {};
    (sections || []).forEach((s) => {
      const yc = getYearConfig(s.name);
      groups[yc.label] = groups[yc.label] || [];
      groups[yc.label].push(s);
    });
    return groups;
  }, [sections]);

  const sortedYears = useMemo(() => {
    return Object.keys(yearGroups).sort((a, b) => {
      const order = ['II Year', 'III Year', 'Final Year', 'Other'];
      return order.indexOf(a) - order.indexOf(b);
    });
  }, [yearGroups]);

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

  const setQuickDate = (mode: 'today' | 'yesterday' | 'semester') => {
    setDateMode('single');
    if (mode === 'today') setSelectedDate(today());
    else if (mode === 'yesterday') setSelectedDate(yesterday());
    else { setDateMode('range'); setRangeStart('2026-07-08'); setRangeEnd(today()); }
  };

  const loadStudentDetailsFor = async (sectionId: string) => {
    setPreviewSection(sectionId);
    setLoadingDetails(true);
    try {
      const res = await apiClient.get('/api/v2/admin/reports/student-details', {
        params: { section_id: sectionId, start_date: exportStart, end_date: exportEnd, student_filter: studentFilter },
      });
      setStudentDetails(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load student details');
    } finally {
      setLoadingDetails(false);
    }
  };

  const loadPreview = useCallback(async () => {
    if (selectedSections.length === 0) { setError('Select at least one section'); return; }
    setLoadingPreview(true);
    setError('');
    try {
      const summaryRes = await apiClient.get('/api/v2/admin/reports/daily-summary', {
        params: { target_date: summaryDate, student_filter: studentFilter },
      });
      setDailySummary(summaryRes.data);
      setActiveStep(2);
      loadStudentDetailsFor(selectedSections[0]);
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load data');
    } finally {
      setLoadingPreview(false);
    }
  }, [selectedSections, summaryDate, exportStart, exportEnd, studentFilter]);

  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    try {
      const res = await apiClient.get('/api/v2/admin/reports/attendance-export', {
        params: { section_ids: selectedSections.join(','), start_date: exportStart, end_date: exportEnd, student_filter: studentFilter },
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = selectedSections.length === 1
        ? `attendance_${selectedSections[0]}_${exportStart}_${exportEnd}.xlsx`
        : `attendance_${selectedSections.length}_sections_${exportStart}_${exportEnd}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      if (err.response?.data instanceof Blob) {
        try { const t = await err.response.data.text(); setError(JSON.parse(t).detail || 'Download failed'); }
        catch { setError('Download failed'); }
      } else { setError(err.response?.data?.detail || err.message || 'Download failed'); }
    } finally { setDownloading(false); }
  };

  const getCopyText = () => {
    if (!dailySummary) return '';
    const filtered = dailySummary.sections.filter((s) => selectedSections.includes(s.section_id));
    if (filtered.length === 0) return '';
    const years = new Set(filtered.map((s) => getYearConfig(s.section_name).label));
    const title = years.size === 1 ? `${Array.from(years)[0]} Attendance` : 'Attendance Summary';
    const dateStr = new Date(dailySummary.date + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const lines = filtered.map((s) => `${getShortSectionName(s.section_name)} - ${s.present}/${s.total_students}`);
    const tp = filtered.reduce((s, x) => s + x.present, 0);
    const ts = filtered.reduce((s, x) => s + x.total_students, 0);
    const pct = ts > 0 ? ((tp / ts) * 100).toFixed(1) : '0';
    return `${title}\n\n*Date: ${dateStr}*\n\n${lines.join('\n')}\n\n*Total Count : ${tp}/${ts} (${pct})*`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getCopyText()).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }).catch(() => setError('Failed to copy'));
  };

  const filteredSections = useMemo(() => {
    if (!dailySummary) return [];
    return dailySummary.sections.filter((s) => selectedSections.includes(s.section_id));
  }, [dailySummary, selectedSections]);

  const filteredTotal = useMemo(() => {
    const present = filteredSections.reduce((s, x) => s + x.present, 0);
    const total = filteredSections.reduce((s, x) => s + x.total_students, 0);
    return { present, total, pct: total > 0 ? ((present / total) * 100).toFixed(1) : '0' };
  }, [filteredSections]);

  const formatDateDisplay = (d: string) => {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  };

  const dateRangeLabel = dateMode === 'single'
    ? formatDateDisplay(selectedDate)
    : `${formatDateDisplay(rangeStart)} — ${formatDateDisplay(rangeEnd)}`;

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2, md: 3 }, maxWidth: 1200, mx: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, md: 1.5 }, mb: { xs: 2, md: 3 } }}>
        <BarChart3 size={isMobile ? 22 : 28} color="#4472C4" />
        <Box>
          <Typography variant={isMobile ? 'h6' : 'h5'} sx={{ fontWeight: 800 }}>Attendance Reports</Typography>
          {!isMobile && <Typography variant="caption" color="text.secondary">View, analyze, and export attendance data</Typography>}
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Stepper activeStep={activeStep} sx={{ mb: { xs: 2, md: 3 } }} alternativeLabel={isMobile}>
        {steps.map((label) => (<Step key={label}><StepLabel>{label}</StepLabel></Step>))}
      </Stepper>

      {/* Step 1: Select Date */}
      {activeStep === 0 && (
        <Card sx={{ borderRadius: { xs: 2, md: 3 }, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          <CardContent sx={{ p: { xs: 2, md: 3 } }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Select Date</Typography>

            {/* Quick options */}
            <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', gap: 0.5 }}>
              <Chip label="Today" size="small" onClick={() => setQuickDate('today')}
                color={dateMode === 'single' && selectedDate === today() ? 'primary' : 'default'}
                variant={dateMode === 'single' && selectedDate === today() ? 'filled' : 'outlined'}
                sx={{ fontWeight: 600 }} />
              <Chip label="Yesterday" size="small" onClick={() => setQuickDate('yesterday')}
                color={dateMode === 'single' && selectedDate === yesterday() ? 'primary' : 'default'}
                variant={dateMode === 'single' && selectedDate === yesterday() ? 'filled' : 'outlined'}
                sx={{ fontWeight: 600 }} />
              <Chip label="Full Semester" size="small" onClick={() => setQuickDate('semester')}
                color={dateMode === 'range' && rangeStart === '2026-07-08' ? 'primary' : 'default'}
                variant={dateMode === 'range' && rangeStart === '2026-07-08' ? 'filled' : 'outlined'}
                sx={{ fontWeight: 600 }} />
            </Stack>

            <Divider sx={{ my: 2 }} />

            {/* Mode toggle */}
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <Chip
                icon={<Calendar size={14} />}
                label="Single Day"
                size="small"
                onClick={() => setDateMode('single')}
                color={dateMode === 'single' ? 'primary' : 'default'}
                variant={dateMode === 'single' ? 'filled' : 'outlined'}
                sx={{ fontWeight: 600 }}
              />
              <Chip
                icon={<CalendarRange size={14} />}
                label="Date Range"
                size="small"
                onClick={() => setDateMode('range')}
                color={dateMode === 'range' ? 'primary' : 'default'}
                variant={dateMode === 'range' ? 'filled' : 'outlined'}
                sx={{ fontWeight: 600 }}
              />
            </Stack>

            {/* Date inputs */}
            {dateMode === 'single' ? (
              <TextField
                label="Date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                size="small"
                fullWidth
                InputLabelProps={{ shrink: true }}
                sx={{ maxWidth: 280 }}
              />
            ) : (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  label="From"
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  label="To"
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Stack>
            )}

            {/* Selected date display */}
            <Paper sx={{ mt: 2, p: 1.5, bgcolor: '#F8F9FA', borderRadius: 1.5, border: '1px solid #E7E5E4' }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {dateMode === 'single' ? 'Preview date & Excel export:' : 'Excel export range:'}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, mt: 0.25 }}>
                {dateRangeLabel}
              </Typography>
            </Paper>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 3 }}>
              <Button variant="contained" endIcon={<ChevronRight />} onClick={() => setActiveStep(1)} fullWidth={isMobile}
                sx={{ bgcolor: '#4472C4', '&:hover': { bgcolor: '#3461B3' }, fontWeight: 700, textTransform: 'none' }}>
                Next: Select Sections
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Select Sections */}
      {activeStep === 1 && (
        <Card sx={{ borderRadius: { xs: 2, md: 3 }, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          <CardContent sx={{ p: { xs: 2, md: 3 } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Select Sections</Typography>
              <Stack direction="row" spacing={1}>
                <Chip label="All" size="small" onClick={() => setSelectedSections((sections || []).map((s) => s.id))}
                  color={selectedSections.length === (sections || []).length ? 'primary' : 'default'}
                  variant={selectedSections.length === (sections || []).length ? 'filled' : 'outlined'} sx={{ fontWeight: 600 }} />
                <Chip label="Clear" size="small" onClick={() => setSelectedSections([])} variant="outlined" sx={{ fontWeight: 600 }} />
              </Stack>
            </Box>
            {sortedYears.map((yr) => {
              const secs = yearGroups[yr] || [];
              const yc = secs[0] ? getYearConfig(secs[0].name) : { label: yr, short: yr, color: '#78716C', bg: '#F5F5F4' };
              const allSelected = secs.every((s) => selectedSections.includes(s.id));
              return (
                <Box key={yr} sx={{ mb: 2.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: yc.color, fontSize: { xs: '0.8rem', md: '0.875rem' } }}>{yr}</Typography>
                    <Button size="small" onClick={() => toggleYear(yr)} sx={{ minWidth: 0, fontSize: '0.65rem', textTransform: 'none', color: '#A8A29E' }}>
                      {allSelected ? 'Clear' : 'Select All'}
                    </Button>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(auto-fill, minmax(140px, 1fr))', sm: 'repeat(auto-fill, minmax(160px, 1fr))', md: 'repeat(auto-fill, minmax(180px, 1fr))' }, gap: { xs: 1, md: 1.5 } }}>
                    {secs.map((s) => {
                      const isSelected = selectedSections.includes(s.id);
                      return (
                        <Card key={s.id} variant="outlined" onClick={() => toggleSection(s.id)} sx={{
                          borderRadius: 2, cursor: 'pointer',
                          borderColor: isSelected ? yc.color : 'divider',
                          bgcolor: isSelected ? yc.bg : 'transparent',
                          transition: 'all 0.12s',
                          '&:hover': { borderColor: yc.color, boxShadow: `0 2px 8px ${yc.color}20` },
                        }}>
                          <CardContent sx={{ p: { xs: 1, md: 1.5 }, '&:last-child': { pb: { xs: 1, md: 1.5 } } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Avatar sx={{ width: { xs: 28, md: 32 }, height: { xs: 28, md: 32 }, bgcolor: isSelected ? yc.color : yc.bg, color: isSelected ? '#fff' : yc.color, fontSize: '0.6rem', fontWeight: 700 }}>
                                {s.name.slice(-2)}
                              </Avatar>
                              <Box sx={{ minWidth: 0 }}>
                                <Typography variant="body2" sx={{ fontWeight: 700, fontSize: { xs: '0.7rem', md: '0.8rem' }, lineHeight: 1.2 }}>{s.name}</Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.6rem' }}>{s.student_count} students</Typography>
                              </Box>
                            </Box>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </Box>
                </Box>
              );
            })}
            <Divider sx={{ my: 2 }} />
            <FormControl component="fieldset">
              <FormLabel sx={{ fontSize: '0.8rem', fontWeight: 600 }}>Student Filter</FormLabel>
              <RadioGroup row={!isMobile} value={studentFilter} onChange={(e) => setStudentFilter(e.target.value as any)}>
                <FormControlLabel value="active" control={<Radio size="small" />} label={<Typography variant="caption">Active</Typography>} />
                <FormControlLabel value="detained" control={<Radio size="small" />} label={<Typography variant="caption">Detained</Typography>} />
                <FormControlLabel value="all" control={<Radio size="small" />} label={<Typography variant="caption">All</Typography>} />
              </RadioGroup>
            </FormControl>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3, gap: 1 }}>
              <Button startIcon={<ChevronLeft />} onClick={() => setActiveStep(0)} sx={{ textTransform: 'none' }}>Back</Button>
              <Button variant="contained" endIcon={<Eye />} onClick={loadPreview} fullWidth={isMobile}
                disabled={selectedSections.length === 0 || loadingPreview}
                startIcon={loadingPreview ? <CircularProgress size={16} color="inherit" /> : undefined}
                sx={{ bgcolor: '#4472C4', '&:hover': { bgcolor: '#3461B3' }, fontWeight: 700, textTransform: 'none' }}>
                {loadingPreview ? 'Loading...' : `Preview (${selectedSections.length})`}
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Preview & Download */}
      {activeStep === 2 && dailySummary && (
        <Box>
          <Paper sx={{ p: { xs: 2, md: 3 }, mb: 2, borderRadius: 2, border: '1px solid #E7E5E4', position: 'relative' }}>
            <Tooltip title={copied ? 'Copied!' : 'Copy as text'}>
              <IconButton onClick={handleCopy} size="small" sx={{ position: 'absolute', top: { xs: 8, md: 12 }, right: { xs: 8, md: 12 } }}>
                {copied ? <Check size={18} color="#16A34A" /> : <Copy size={18} color="#A8A29E" />}
              </IconButton>
            </Tooltip>
            <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5, pr: 4 }}>
              {[...new Set(filteredSections.map((s) => getYearConfig(s.section_name).label))].join(' & ')} Attendance
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              *Date: {new Date(dailySummary.date + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
              {dateMode === 'range' && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                  (Export: {formatDateDisplay(rangeStart)} — {formatDateDisplay(rangeEnd)})
                </Typography>
              )}
            </Typography>

            {filteredSections.length === 0 ? (
              <Alert severity="info" sx={{ mb: 1 }}>No attendance data found for this date. Sessions may not have been conducted yet.</Alert>
            ) : (
              <>
                {filteredSections.map((sec) => (
                  <Box key={sec.section_id} onClick={() => loadStudentDetailsFor(sec.section_id)}
                    sx={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      py: 0.5, px: 1, mx: -1, cursor: 'pointer', borderRadius: 1,
                      bgcolor: previewSection === sec.section_id ? 'rgba(68,114,196,0.06)' : 'transparent',
                      borderLeft: previewSection === sec.section_id ? '3px solid #4472C4' : '3px solid transparent',
                      '&:hover': { bgcolor: 'rgba(68,114,196,0.04)' },
                    }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: { xs: '0.8rem', md: '0.9rem' } }}>
                      {getShortSectionName(sec.section_name)} - {sec.present}/{sec.total_students}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: getPctColor(sec.percentage), fontSize: { xs: '0.75rem', md: '0.85rem' } }}>
                      {sec.percentage}%
                    </Typography>
                  </Box>
                ))}
                <Divider sx={{ my: 1.5 }} />
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="body2" sx={{ fontWeight: 800 }}>*Total Count</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 800, color: getPctColor(parseFloat(filteredTotal.pct)) }}>
                    {filteredTotal.present}/{filteredTotal.total} ({filteredTotal.pct}%)
                  </Typography>
                </Box>
              </>
            )}
          </Paper>

          {filteredSections.length > 1 && (
            <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', gap: 0.5 }}>
              {filteredSections.map((sec) => {
                const yc = getYearConfig(sec.section_name);
                const isActive = previewSection === sec.section_id;
                return (
                  <Chip key={sec.section_id} label={getShortSectionName(sec.section_name)} size="small"
                    onClick={() => loadStudentDetailsFor(sec.section_id)}
                    sx={{
                      fontWeight: 600, fontSize: '0.7rem',
                      bgcolor: isActive ? yc.color : 'transparent',
                      color: isActive ? '#fff' : yc.color,
                      border: `1px solid ${yc.color}`,
                      '&:hover': { bgcolor: isActive ? yc.color : yc.bg },
                    }} />
                );
              })}
            </Stack>
          )}

          {loadingDetails && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress size={28} />
            </Box>
          )}

          {!loadingDetails && studentDetails && (
            <Card sx={{ borderRadius: 2, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', mb: 2 }}>
              <CardContent sx={{ p: { xs: 1.5, md: 2.5 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: { xs: '0.75rem', md: '0.875rem' } }}>
                    {studentDetails.students.length} Students — {getShortSectionName(previewSection)}
                  </Typography>
                  <Chip label={dateMode === 'single' ? formatDateDisplay(selectedDate) : `${studentDetails.dates.length} days`} size="small" variant="outlined" />
                </Box>
                <TableContainer sx={{ maxHeight: { xs: 350, md: 500 }, border: '1px solid #E7E5E4', borderRadius: 1 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: '#F5F5F4', width: 32, p: 0.5 }}>#</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: '#F5F5F4', p: 0.75 }}>Roll No</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: '#F5F5F4', p: 0.75, display: { xs: 'none', sm: 'table-cell' } }}>Name</TableCell>
                        {studentDetails.dates.map((d) => (
                          <TableCell key={d} sx={{ fontWeight: 700, fontSize: '0.55rem', bgcolor: '#F5F5F4', textAlign: 'center', p: 0.25, minWidth: 28 }}>
                            {new Date(d + 'T00:00:00').getDate()}/{new Date(d + 'T00:00:00').getMonth() + 1}
                          </TableCell>
                        ))}
                        <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: '#F5F5F4', textAlign: 'center', p: 0.5 }}>Present</TableCell>
                        {dateMode === 'range' && (
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: '#F5F5F4', textAlign: 'center', p: 0.5 }}>%</TableCell>
                        )}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {studentDetails.students.map((s, idx) => (
                        <TableRow key={s.roll} hover>
                          <TableCell sx={{ fontSize: '0.6rem', color: '#A8A29E', p: 0.5 }}>{idx + 1}</TableCell>
                          <TableCell sx={{ fontSize: '0.65rem', fontWeight: 600, p: 0.75 }}>{s.roll}</TableCell>
                          <TableCell sx={{ fontSize: '0.65rem', p: 0.75, display: { xs: 'none', sm: 'table-cell' } }}>{s.name}</TableCell>
                          {studentDetails.dates.map((d) => (
                            <TableCell key={d} sx={{ textAlign: 'center', p: 0.25 }}>
                              {s.daily[d] === 'present' ? <CheckCircle2 size={12} color="#16A34A" />
                                : s.daily[d] === 'absent' ? <UserX size={12} color="#DC2626" />
                                : <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.5rem' }}>-</Typography>}
                            </TableCell>
                          ))}
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', textAlign: 'center', p: 0.5 }}>{s.present_days}</TableCell>
                          {dateMode === 'range' && (
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', textAlign: 'center', p: 0.5, color: getPctColor(s.percentage) }}>{s.percentage}%</TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          )}

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
            <Button startIcon={<ChevronLeft />} onClick={() => setActiveStep(1)} sx={{ textTransform: 'none' }}>Back</Button>
            <Button variant="contained"
              startIcon={downloading ? <CircularProgress size={16} color="inherit" /> : <Download size={16} />}
              onClick={handleDownload} disabled={downloading} fullWidth={isMobile}
              sx={{ bgcolor: '#4472C4', '&:hover': { bgcolor: '#3461B3' }, fontWeight: 700, textTransform: 'none', px: { xs: 2, md: 4 } }}>
              {downloading ? 'Generating...' : `Download Excel (${exportStart} to ${exportEnd})`}
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default Reports;
