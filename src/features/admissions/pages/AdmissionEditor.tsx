/**
 * Edit admission picker — choose an individual, then open the full admission
 * screen in edit mode where every field and tab is editable.
 */
import { useState } from 'react'
import {
  alpha,
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  InputAdornment,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material'
import { ArrowLeft, Search, SlidersHorizontal } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@features/platform/ui'
import { Reveal } from '@shared/components/Reveal'
import { useSections } from '@hooks/useApi'
import ReorderableTable, { type ReorderableTableColumn } from '@shared/components/ReorderableTable'
import { useCampuses, usePrograms } from '../../structure/api/useStructure'
import { STATE_COLORS } from '../constants'
import { useAdmissions, type AdmissionRow } from '../hooks/useAdmissions'

const STATE_LABELS: Record<string, string> = {
  draft: 'Draft',
  registered: 'Registered',
  fee_agreed: 'Fee agreed',
  fee_selected: 'Fee selected',
  approved: 'Approved',
  student: 'Enrolled student',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]!.toUpperCase()).join('') || '?'

const fmtDate = (value?: string | null): string => {
  if (!value) return '—'
  const d = new Date(value.length <= 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const capFirstValue = (value?: string | null): string =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '—'

function FieldText({ value, mono = false }: { value?: string | number | null; mono?: boolean }) {
  const text = value === null || value === undefined || value === '' ? '—' : String(value)
  return (
    <Typography
      variant="body2"
      noWrap
      title={text}
      sx={{
        fontSize: '0.8rem',
        fontFamily: mono ? 'monospace' : undefined,
        color: text === '—' ? 'text.disabled' : 'text.primary',
      }}
    >
      {text}
    </Typography>
  )
}

export default function AdmissionEditor() {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const [search, setSearch] = useState('')
  const { data, isLoading, isFetching } = useAdmissions({
    search: search.trim() || undefined,
    limit: 100,
    sort: 'newest',
  })
  const { data: sections = [] } = useSections()
  const { data: campuses = [] } = useCampuses()
  const { data: programs = [] } = usePrograms()
  const rows = data?.items ?? []

  const sectionName = (id: string | null | undefined) =>
    sections.find((s) => s.id === id)?.name ?? (id || '—')
  const campusName = (id: string | null | undefined) =>
    id ? campuses.find((c) => c.id === id)?.name ?? id : '—'
  const programmeName = (id: string | null | undefined) => {
    if (!id) return '—'
    const found = programs.find((p) => p.id === id)
    return found?.name ?? found?.code ?? id
  }
  const sectionChipSx = {
    height: 24, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5,
    bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
    color: 'text.secondary', border: `1px solid ${border}`, maxWidth: 150,
    '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
  } as const

  const columns: ReorderableTableColumn<AdmissionRow>[] = [
    {
      id: 'admission_no', label: 'Admission', width: 120,
      render: (row) => row.admission_no ? (
        <Box sx={{
          display: 'inline-flex', alignItems: 'center', fontFamily: 'monospace',
          fontWeight: 600, fontSize: '0.78rem', color: 'text.primary',
          bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
          px: 1.1, py: 0.45, borderRadius: 1.5, border: '1px solid', borderColor: border,
        }}>
          {row.admission_no}
        </Box>
      ) : <FieldText value={null} />,
    },
    { id: 'application_no', label: 'Application', width: 125, render: (row) => <FieldText value={row.application_no} mono /> },
    {
      id: 'name', label: 'Name', width: 200,
      render: (row) => (
        <>
          <Typography variant="body2" noWrap title={row.full_name || row.student_name} sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary' }}>
            {row.full_name || row.student_name}
          </Typography>
          {row.house_name && (
            <Typography variant="caption" noWrap title={row.house_name} sx={{ color: 'text.secondary', fontSize: '0.72rem', display: 'block' }}>
              {row.house_name}
            </Typography>
          )}
        </>
      ),
    },
    { id: 'gender', label: 'Gender', width: 85, render: (row) => <FieldText value={capFirstValue(row.gender)} /> },
    { id: 'dob', label: 'DOB', width: 110, render: (row) => <FieldText value={fmtDate(row.dob)} /> },
    { id: 'class_level', label: 'Class', width: 110, render: (row) => <FieldText value={row.class_level} /> },
    {
      id: 'section', label: 'Section', width: 140,
      render: (row) => <Chip label={sectionName(row.section_id)} size="small" sx={sectionChipSx} />,
    },
    { id: 'academic_year', label: 'Academic year', width: 125, render: (row) => <FieldText value={row.academic_year} /> },
    { id: 'admission_type', label: 'Admission type', width: 155, render: (row) => <FieldText value={row.admission_type} /> },
    { id: 'category_quota', label: 'Category / quota', width: 145, render: (row) => <FieldText value={[row.category, row.quota].filter(Boolean).join(' / ')} /> },
    { id: 'roll_number', label: 'Roll no', width: 100, render: (row) => <FieldText value={row.roll_number} mono /> },
    { id: 'programme', label: 'Course / programme', width: 160, render: (row) => <FieldText value={programmeName(row.programme_id)} /> },
    { id: 'campus', label: 'Campus', width: 120, render: (row) => <FieldText value={campusName(row.campus_id)} /> },
    {
      id: 'guardian', label: 'Guardian', width: 190,
      render: (row) => (
        <>
          <FieldText value={row.guardian_name} />
          {row.guardian_relation && (
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
              {row.guardian_relation}
            </Typography>
          )}
        </>
      ),
    },
    { id: 'guardian_phone', label: 'Guardian phone', width: 140, render: (row) => <FieldText value={row.guardian_phone} /> },
    {
      id: 'state', label: 'State', width: 120,
      render: (row) => (
        <Chip
          size="small"
          label={STATE_LABELS[row.state] ?? row.state}
          color={STATE_COLORS[row.state] ?? 'default'}
        />
      ),
    },
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title="Edit admission"
          subtitle="Select a student to edit their admission number, course, class, year, hostel / transport and every record tab."
          breadcrumb="Academic / Admissions / Edit admission"
          actions={(
            <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/academic/admissions')}>
              Back to Admissions
            </Button>
          )}
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
            <TextField
              size="small"
              placeholder="Search by student name, admission number, application number or guardian..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 280 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={15} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  sx: { borderRadius: 2, fontSize: '0.85rem' },
                },
              }}
            />
            <Chip
              size="small"
              label={isFetching ? 'Searching…' : `${data?.total ?? rows.length} student${(data?.total ?? rows.length) === 1 ? '' : 's'}`}
              sx={{ fontWeight: 600 }}
            />
          </Stack>
        </Card>
      </Reveal>

      <Reveal delay={0.08} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <ReorderableTable<AdmissionRow>
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          storageKey="ia_admission_edit_table_column_order"
          hint="Drag column headings to reorder · Swipe or scroll left / right for every detail"
          loading={isLoading}
          loadingRows={5}
          onRowClick={(row) => navigate(`/dashboard/academic/admissions/edit/${row.id}`)}
          leading={{
            width: 60,
            header: 'Profile',
            render: (row) => (
              <Avatar sx={{
                width: 36, height: 36, fontSize: '0.78rem', fontWeight: 700,
                bgcolor: alpha('#0d9488', isDark ? 0.2 : 0.1), color: '#0d9488',
                border: `1px solid ${alpha('#0d9488', isDark ? 0.35 : 0.22)}`,
              }}>
                {initials(row.full_name || row.student_name)}
              </Avatar>
            ),
          }}
          trailing={{
            width: 165,
            header: 'Edit',
            render: (row) => (
              <Button
                size="small"
                variant="outlined"
                startIcon={<SlidersHorizontal size={13} />}
                onClick={(event) => {
                  event.stopPropagation()
                  navigate(`/dashboard/academic/admissions/edit/${row.id}`)
                }}
                sx={{
                  borderRadius: 2, textTransform: 'none', fontWeight: 600,
                  fontSize: '0.74rem', whiteSpace: 'nowrap', px: 1,
                }}
              >
                Edit admission
              </Button>
            ),
          }}
          empty={(
            <Stack alignItems="center" spacing={1.5} sx={{ py: 4 }}>
              <Typography variant="body2" color="text.secondary">
                {search.trim() ? 'No students match that search.' : 'No students found yet.'}
              </Typography>
            </Stack>
          )}
        />
      </Reveal>
    </Box>
  )
}
