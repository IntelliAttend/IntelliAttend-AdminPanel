import React, { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Snackbar,
  Tab,
  Tabs,
  TextField,
} from '@mui/material'
import { CalendarPlus, Plus } from 'lucide-react'
import KitchenEntityManager from '../components/KitchenEntityManager'
import type { FieldDef } from '../components/KitchenEntityManager'
import { KitchenTable, NumberCell, PageHeader, StatusChip } from '../components/KitchenUi'
import { todayIso } from '../utils/format'
import type { KitchenColumn } from '../components/KitchenUi'
import {
  useHostelOptions,
  useKitchenCapabilities,
  useKitchenWrite,
  useMealCounts,
  useMembers,
  useRoomOptions,
} from '../hooks/useKitchen'
import { MEAL_TYPES, MEMBER_TYPES, mealLabel } from '../types'
import type { MealCountRecord, MealType, MemberRecord } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

interface MealCountFormState {
  hostel_id: string
  count_date: string
  meal_type: MealType
  expected_count: string
  confirmed_count: string
  status: 'DRAFT' | 'CONFIRMED'
  notes: string
}

const initialMealCountForm = (hostelId: string): MealCountFormState => ({
  hostel_id: hostelId,
  count_date: todayIso(),
  meal_type: 'BREAKFAST',
  expected_count: '',
  confirmed_count: '',
  status: 'DRAFT',
  notes: '',
})

const flagChip = (label: string, enabled: boolean) => (
  <Chip
    size="small"
    label={label}
    color={enabled ? 'success' : 'default'}
    variant={enabled ? 'filled' : 'outlined'}
  />
)

const KitchenMembers: React.FC = () => {
  const [tab, setTab] = useState(0)
  const [hostelId, setHostelId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [activeOnly, setActiveOnly] = useState(true)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [countHostelId, setCountHostelId] = useState('')
  const [generateDate, setGenerateDate] = useState(todayIso())
  const [generateHostel, setGenerateHostel] = useState('')
  const [generateOpen, setGenerateOpen] = useState(false)
  const [recordOpen, setRecordOpen] = useState(false)
  const [countForm, setCountForm] = useState<MealCountFormState>(() => initialMealCountForm(''))
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { canManageMembers } = useKitchenCapabilities()
  const write = useKitchenWrite()
  const hostels = useHostelOptions()
  const rooms = useRoomOptions(hostelId || undefined)
  const members = useMembers({
    hostelId: hostelId || undefined,
    search: search || undefined,
    activeOnly,
  })
  const mealCounts = useMealCounts({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    hostelId: countHostelId || undefined,
  })

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const hostelOptions = (hostels.data ?? []).map((hostel) => ({
    value: hostel.id,
    label: hostel.code ? `${hostel.name} (${hostel.code})` : hostel.name,
  }))
  const roomOptions = (rooms.data ?? []).map((room) => ({
    value: room.id,
    label: room.room_number,
  }))

  const memberFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions },
    { name: 'full_name', label: 'Full name', required: true },
    { name: 'member_code', label: 'Member code', required: true },
    {
      name: 'member_type',
      label: 'Member type',
      type: 'select',
      options: MEMBER_TYPES.map((type) => ({ value: type, label: type })),
    },
    { name: 'room_id', label: 'Room', type: 'select', options: roomOptions },
    { name: 'seat_id', label: 'Seat' },
    { name: 'joined_on', label: 'Joined on', type: 'date', required: true },
    { name: 'left_on', label: 'Left on', type: 'date' },
    { name: 'breakfast_enabled', label: 'Breakfast enabled', type: 'checkbox' },
    { name: 'morning_snack_enabled', label: 'Morning snacks enabled', type: 'checkbox' },
    { name: 'lunch_enabled', label: 'Lunch enabled', type: 'checkbox' },
    { name: 'evening_snack_enabled', label: 'Evening snacks enabled', type: 'checkbox' },
    { name: 'dinner_enabled', label: 'Dinner enabled', type: 'checkbox' },
    { name: 'special_snack_enabled', label: 'Special snacks enabled', type: 'checkbox' },
    { name: 'is_active', label: 'Active', type: 'checkbox' },
    { name: 'notes', label: 'Notes' },
  ]
  const memberDefaults: Record<string, unknown> = {
    hostel_id: hostelId,
    member_type: 'STUDENT',
    joined_on: todayIso(),
    breakfast_enabled: true,
    morning_snack_enabled: true,
    lunch_enabled: true,
    evening_snack_enabled: true,
    dinner_enabled: true,
    special_snack_enabled: true,
    is_active: true,
  }
  const memberColumns: KitchenColumn<MemberRecord>[] = [
    { key: 'hostel_name', label: 'Hostel', render: (row) => row.hostel_name || '—' },
    { key: 'member_code', label: 'Code' },
    { key: 'full_name', label: 'Name' },
    {
      key: 'member_type',
      label: 'Type',
      render: (row) => (
        <Chip
          size="small"
          label={row.member_type}
          color={row.member_type === 'STUDENT' ? 'primary' : row.member_type === 'STAFF' ? 'info' : 'secondary'}
        />
      ),
    },
    { key: 'room_number', label: 'Room', render: (row) => row.room_number || '—' },
    { key: 'joined_on', label: 'Joined' },
    { key: 'breakfast_enabled', label: 'Breakfast', render: (row) => flagChip('B', row.breakfast_enabled) },
    { key: 'morning_snack_enabled', label: 'Morning snacks', render: (row) => flagChip('MS', row.morning_snack_enabled) },
    { key: 'lunch_enabled', label: 'Lunch', render: (row) => flagChip('L', row.lunch_enabled) },
    { key: 'evening_snack_enabled', label: 'Evening snacks', render: (row) => flagChip('ES', row.evening_snack_enabled) },
    { key: 'dinner_enabled', label: 'Dinner', render: (row) => flagChip('D', row.dinner_enabled) },
    { key: 'special_snack_enabled', label: 'Special snacks', render: (row) => flagChip('SS', row.special_snack_enabled) },
    { key: 'is_active', label: 'Status', render: (row) => <StatusChip status={row.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
  ]

  const confirmCount = async (row: MealCountRecord) => {
    if (!window.confirm(`Confirm the ${row.meal_type} count for ${row.count_date}?`)) return
    setBusy(true)
    try {
      await write('post', `/meal-counts/${row.id}/confirm`)
      setSnack({ message: 'Meal count confirmed', severity: 'success' })
    } catch (err) {
      setSnack({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const mealCountColumns: KitchenColumn<MealCountRecord>[] = [
    { key: 'count_date', label: 'Date' },
    { key: 'meal_type', label: 'Session', render: (row) => <Chip size="small" variant="outlined" label={mealLabel(row.meal_type)} /> },
    { key: 'expected_count', label: 'Expected', align: 'right', render: (row) => <NumberCell value={row.expected_count} /> },
    { key: 'confirmed_count', label: 'Confirmed', align: 'right', render: (row) => <NumberCell value={row.confirmed_count} /> },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'notes', label: 'Notes', render: (row) => row.notes || '—' },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Button
          size="small"
          disabled={row.status === 'CONFIRMED' || !canManageMembers || busy}
          onClick={() => { void confirmCount(row) }}
        >
          Confirm
        </Button>
      ),
    },
  ]

  const submitGenerate = async () => {
    if (!generateDate) {
      setSnack({ message: 'Choose a date to generate counts for', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/meal-counts/generate', {
        count_date: generateDate,
        hostel_id: generateHostel || null,
      })
      setGenerateOpen(false)
      setSnack({ message: 'Meal counts generated from active members', severity: 'success' })
    } catch (err) {
      setSnack({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const submitCount = async () => {
    if (!countForm.count_date || countForm.expected_count === '') {
      setSnack({ message: 'Date and expected count are required', severity: 'error' })
      return
    }
    const expected = Number(countForm.expected_count)
    const confirmed = countForm.confirmed_count === '' ? null : Number(countForm.confirmed_count)
    if (
      !Number.isFinite(expected) || expected < 0 ||
      (confirmed !== null && (!Number.isFinite(confirmed) || confirmed < 0))
    ) {
      setSnack({ message: 'Counts must be non-negative numbers', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/meal-counts', {
        hostel_id: countForm.hostel_id || null,
        count_date: countForm.count_date,
        meal_type: countForm.meal_type,
        expected_count: expected,
        confirmed_count: confirmed,
        status: countForm.status,
        notes: countForm.notes || null,
      })
      setRecordOpen(false)
      setSnack({ message: 'Meal count saved', severity: 'success' })
    } catch (err) {
      setSnack({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const hostelMenuItems = (
    <>
      <MenuItem value="">All hostels</MenuItem>
      {hostels.data?.map((hostel) => (
        <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>
      ))}
    </>
  )

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen members & meal counts"
        subtitle="Manage meal-eligible members and the daily counts that drive kitchen planning."
        actions={canManageMembers ? undefined : <Chip size="small" variant="outlined" label="Read only" />}
      />

      <Tabs
        value={tab}
        onChange={(_, value: number) => setTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 3 }}
      >
        <Tab label="Members" />
        <Tab label="Meal counts" />
      </Tabs>

      {tab === 0 && (
        <>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                alignItems: 'center',
              }}
            >
              <TextField
                select
                fullWidth
                size="small"
                label="Hostel"
                value={hostelId}
                onChange={(event) => setHostelId(event.target.value)}
              >
                {hostelMenuItems}
              </TextField>
              <TextField
                fullWidth
                size="small"
                label="Search members"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={activeOnly}
                    onChange={(event) => setActiveOnly(event.target.checked)}
                  />
                }
                label="Active only"
              />
            </Box>
          </Paper>

          <KitchenEntityManager
            title="Members"
            rows={members.data ?? []}
            loading={members.isLoading}
            error={members.error}
            columns={memberColumns}
            fields={memberFields}
            defaults={memberDefaults}
            path="/members"
            canWrite={canManageMembers}
            canEdit={canManageMembers}
            canDelete={canManageMembers}
            onRefresh={() => { void members.refetch() }}
            emptyText="No members match these filters."
          />
        </>
      )}

      {tab === 1 && (
        <>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
              }}
            >
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Date from"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Date to"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                InputLabelProps={{ shrink: true }}
              />
              <TextField
                select
                fullWidth
                size="small"
                label="Hostel"
                value={countHostelId}
                onChange={(event) => setCountHostelId(event.target.value)}
              >
                {hostelMenuItems}
              </TextField>
            </Box>
          </Paper>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
            <Button
              size="small"
              variant="contained"
              startIcon={<Plus size={14} />}
              disabled={!canManageMembers}
              onClick={() => {
                setCountForm(initialMealCountForm(countHostelId))
                setRecordOpen(true)
              }}
            >
              Record count
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<CalendarPlus size={14} />}
              disabled={!canManageMembers}
              onClick={() => {
                setGenerateDate(todayIso())
                setGenerateHostel(countHostelId)
                setGenerateOpen(true)
              }}
            >
              Generate for date
            </Button>
          </Box>

          <KitchenTable
            rows={mealCounts.data ?? []}
            columns={mealCountColumns}
            rowKey={(row) => row.id}
            loading={mealCounts.isLoading}
            error={mealCounts.error}
            emptyText="No meal counts for the selected range."
          />
        </>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={generateOpen} onClose={() => setGenerateOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-1">Generate meal counts</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="Date"
            value={generateDate}
            onChange={(event) => setGenerateDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            select
            fullWidth
            size="small"
            label="Hostel"
            value={generateHostel}
            onChange={(event) => setGenerateHostel(event.target.value)}
          >
            {hostelMenuItems}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGenerateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { void submitGenerate() }} disabled={busy}>
            Generate
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={recordOpen} onClose={() => setRecordOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">Record meal count</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField
            select
            fullWidth
            size="small"
            label="Hostel"
            value={countForm.hostel_id}
            onChange={(event) => setCountForm({ ...countForm, hostel_id: event.target.value })}
          >
            {hostelMenuItems}
          </TextField>
          <TextField
            fullWidth
            size="small"
            type="date"
            label="Count date"
            value={countForm.count_date}
            onChange={(event) => setCountForm({ ...countForm, count_date: event.target.value })}
            InputLabelProps={{ shrink: true }}
          />
          <TextField
            select
            fullWidth
            size="small"
            label="Meal type"
            value={countForm.meal_type}
            onChange={(event) => setCountForm({ ...countForm, meal_type: event.target.value as MealType })}
          >
            {MEAL_TYPES.map((mealType) => (
              <MenuItem key={mealType} value={mealType}>{mealLabel(mealType)}</MenuItem>
            ))}
          </TextField>
          <TextField
            fullWidth
            size="small"
            type="number"
            label="Expected count"
            value={countForm.expected_count}
            onChange={(event) => setCountForm({ ...countForm, expected_count: event.target.value })}
          />
          <TextField
            fullWidth
            size="small"
            type="number"
            label="Confirmed count"
            value={countForm.confirmed_count}
            onChange={(event) => setCountForm({ ...countForm, confirmed_count: event.target.value })}
          />
          <TextField
            select
            fullWidth
            size="small"
            label="Status"
            value={countForm.status}
            onChange={(event) =>
              setCountForm({ ...countForm, status: event.target.value as 'DRAFT' | 'CONFIRMED' })
            }
          >
            <MenuItem value="DRAFT">DRAFT</MenuItem>
            <MenuItem value="CONFIRMED">CONFIRMED</MenuItem>
          </TextField>
          <TextField
            fullWidth
            size="small"
            label="Notes"
            value={countForm.notes}
            onChange={(event) => setCountForm({ ...countForm, notes: event.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecordOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { void submitCount() }} disabled={busy}>
            Save
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.message}</Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}

export default KitchenMembers
