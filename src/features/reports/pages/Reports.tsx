import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, CardContent, Button, Stack, TextField,
  CircularProgress, Alert, Paper, Chip, Checkbox, FormControlLabel,
  Avatar, Divider,
} from '@mui/material';
import { FileSpreadsheet, Download, Users, Layers, School } from 'lucide-react';
import { useSections, type SectionRecord } from '../../../hooks/useApi';
import apiClient from '../../../config/apiClient';

const YEAR_MAP: Record<string, string> = {
  '2': 'II Year', '3': 'III Year', '4': 'IV Year',
};

const YEAR_COLORS: Record<string, { color: string; bg: string }> = {
  'II Year':  { color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.12)' },
  'III Year': { color: '#2563EB', bg: 'rgba(37, 99, 235, 0.12)' },
  'IV Year':  { color: '#059669', bg: 'rgba(5, 150, 105, 0.12)' },
  'Other':    { color: '#78716C', bg: '#F5F5F4' },
};

const getYearLabel = (name: string): string => {
  const m = name.match(/(\d)[A-E]$/);
  return m ? (YEAR_MAP[m[1]] || 'Other') : 'Other';
};

const Reports: React.FC = () => {
  const { data: sections, isLoading } = useSections();
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('2026-07-08');
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'year' | 'custom'>('year');
  const [selectedYear, setSelectedYear] = useState('all');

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

  // Auto-select based on mode/year
  React.useEffect(() => {
    if (mode === 'year') {
      if (selectedYear === 'all') {
        setSelectedSections((sections || []).map((s) => s.id));
      } else {
        setSelectedSections((yearGroups[selectedYear] || []).map((s) => s.id));
      }
    }
  }, [mode, selectedYear, sections, yearGroups]);

  const toggleSection = (id: string) => {
    setSelectedSections((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const toggleYear = (yearLabel: string) => {
    const ids = (yearGroups[yearLabel] || []).map((s) => s.id);
    const allSelected = ids.every((id) => selectedSections.includes(id));
    setSelectedSections((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    );
  };

  const handleDownload = async () => {
    if (selectedSections.length === 0) { setError('Select at least one section'); return; }
    setDownloading(true);
    setError('');
    try {
      const res = await apiClient.get('/api/v2/admin/reports/attendance-export', {
        params: { section_ids: selectedSections.join(','), start_date: startDate, end_date: endDate },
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
      if (err.response?.data instanceof Blob) {
        const text = await err.response.data.text();
        try { setError(JSON.parse(text).detail || 'Failed'); } catch { setError('Failed to generate report'); }
      } else {
        setError(err.message || 'Failed to generate report');
      }
    } finally {
      setDownloading(false);
    }
  };

  const totalStudents = selectedSections.reduce((sum, id) => {
    const s = (sections || []).find((sec) => sec.id === id);
    return sum + (s?.student_count || 0);
  }, 0);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
        <FileSpreadsheet size={28} color="#4472C4" />
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>Attendance Reports</Typography>
          <Typography variant="caption" color="text.secondary">
            Generate attendance Excel in the college's standard format
          </Typography>
        </Box>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' } }}>
        {/* Left: Section Selection */}
        <Card sx={{ flex: 1, borderRadius: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
          <CardContent sx={{ p: 2.5 }}>
            {/* Mode Toggle */}
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
              <Chip
                icon={<School size={14} />}
                label="By Year"
                onClick={() => setMode('year')}
                color={mode === 'year' ? 'primary' : 'default'}
                variant={mode === 'year' ? 'filled' : 'outlined'}
                size="small"
                sx={{ fontWeight: 600 }}
              />
              <Chip
                icon={<Layers size={14} />}
                label="Custom"
                onClick={() => setMode('custom')}
                color={mode === 'custom' ? 'primary' : 'default'}
                variant={mode === 'custom' ? 'filled' : 'outlined'}
                size="small"
                sx={{ fontWeight: 600 }}
              />
            </Box>

            {/* Year Mode */}
            {mode === 'year' && (
              <Stack spacing={1}>
                <Chip
                  label={`All Sections (${(sections || []).length})`}
                  onClick={() => setSelectedYear('all')}
                  color={selectedYear === 'all' ? 'primary' : 'default'}
                  variant={selectedYear === 'all' ? 'filled' : 'outlined'}
                  sx={{ fontWeight: 600, justifyContent: 'flex-start' }}
                />
                <Divider sx={{ my: 0.5 }} />
                {sortedYears.map((yr) => (
                    <Chip
                      key={yr}
                      label={`${yr} (${yearGroups[yr].length} sections)`}
                      onClick={() => setSelectedYear(yr)}
                      color={selectedYear === yr ? 'primary' : 'default'}
                      variant={selectedYear === yr ? 'filled' : 'outlined'}
                      sx={{ fontWeight: 600, justifyContent: 'flex-start' }}
                  />
                ))}
              </Stack>
            )}

            {/* Custom Mode */}
            {mode === 'custom' && (
              <Box sx={{ maxHeight: 400, overflow: 'auto' }}>
                {isLoading && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress size={24} />
                  </Box>
                )}
                {sortedYears.map((yr) => {
                  const secs = yearGroups[yr] || [];
                  const allSelected = secs.every((s) => selectedSections.includes(s.id));
                  const yc = YEAR_COLORS[yr] || YEAR_COLORS['Other'];
                  return (
                    <Box key={yr} sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Avatar sx={{ width: 22, height: 22, bgcolor: yc.bg, color: yc.color, fontSize: '0.55rem', fontWeight: 700 }}>
                          {yr.charAt(0)}
                        </Avatar>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#57534E', fontSize: '0.72rem' }}>
                          {yr}
                        </Typography>
                        <Box sx={{ flex: 1 }} />
                        <Button
                          size="small"
                          onClick={() => toggleYear(yr)}
                          sx={{ minWidth: 0, fontSize: '0.6rem', textTransform: 'none', color: '#A8A29E' }}
                        >
                          {allSelected ? 'Clear' : 'All'}
                        </Button>
                      </Box>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 0.5, ml: 3.5 }}>
                        {secs.map((s) => (
                          <FormControlLabel
                            key={s.id}
                            control={
                              <Checkbox
                                checked={selectedSections.includes(s.id)}
                                onChange={() => toggleSection(s.id)}
                                size="small"
                                sx={{ p: 0.5 }}
                              />
                            }
                            label={
                              <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>
                                {s.name} <span style={{ color: '#A8A29E' }}>({s.student_count})</span>
                              </Typography>
                            }
                            sx={{ m: 0 }}
                          />
                        ))}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Right: Date Range + Download */}
        <Box sx={{ width: { xs: '100%', md: 300 }, flexShrink: 0 }}>
          <Card sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', mb: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: '#57534E', mb: 1.5, display: 'block' }}>
                Date Range
              </Typography>
              <Stack spacing={1.5}>
                <TextField
                  label="From"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  label="To"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  size="small"
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ borderRadius: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', mb: 2 }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <Users size={16} color="#A8A29E" />
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {selectedSections.length} section{selectedSections.length !== 1 ? 's' : ''}
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary">
                {totalStudents} student{totalStudents !== 1 ? 's' : ''} total
              </Typography>
            </CardContent>
          </Card>

          <Button
            variant="contained"
            fullWidth
            size="large"
            onClick={handleDownload}
            disabled={downloading || selectedSections.length === 0}
            startIcon={downloading ? <CircularProgress size={18} color="inherit" /> : <Download size={18} />}
            sx={{
              bgcolor: '#4472C4',
              '&:hover': { bgcolor: '#3461B3' },
              fontWeight: 700,
              textTransform: 'none',
              borderRadius: 2,
              py: 1.2,
              boxShadow: '0 2px 8px rgba(68,114,196,0.3)',
            }}
          >
            {downloading ? 'Generating...' : 'Download Excel'}
          </Button>

          <Paper sx={{ mt: 2, p: 1.5, bgcolor: '#FAFAF9', borderRadius: 2, border: '1px solid #E7E5E4' }}>
            <Typography variant="caption" sx={{ fontWeight: 600, color: '#78716C', display: 'block', mb: 0.5 }}>
              Notes
            </Typography>
            {[
              'One sheet per section in the Excel',
              'Any present period = full day present',
              'Sundays & holidays excluded',
              'Monthly + overall totals included',
            ].map((note, i) => (
              <Typography key={i} variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.65rem', lineHeight: 1.6 }}>
                {note}
              </Typography>
            ))}
          </Paper>
        </Box>
      </Box>
    </Box>
  );
};

export default Reports;
