import React from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Box,
  Chip,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from '@mui/material'
import { useAuthStore } from '@store/authStore'
import EntityManager, { type ColumnDef, type FieldDef } from '../components/EntityManager'
import HostelPlans from './HostelPlans'
import {
  useBlocks,
  useCategories,
  useFloors,
  useHostels,
  useRooms,
  useSeats,
} from '../hooks/useHostel'
import type { Block, Category, Floor, Room, Seat } from '../types'

const activeChip = (active: boolean) => (
  <Chip size="small" color={active ? 'success' : 'default'} label={active ? 'Active' : 'Inactive'} />
)

const statusChip = (status: string) => (
  <Chip
    size="small"
    label={status}
    color={status === 'AVAILABLE' ? 'success' : status === 'OCCUPIED' ? 'warning' : status === 'RESERVED' ? 'secondary' : 'error'}
  />
)

const asOptions = (rows: { id: string; name: string }[] | undefined) =>
  (rows || []).map((row) => ({ value: row.id, label: row.name }))

const PLANS_TAB = 6

const HostelMasters: React.FC = () => {
  const [searchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [tab, setTab] = React.useState(tabParam === 'plans' ? PLANS_TAB : 0)
  const hostelId = useAuthStore((state) => state.hostelId)

  React.useEffect(() => {
    if (tabParam === 'plans') setTab(PLANS_TAB)
  }, [tabParam])

  const hostels = useHostels()
  const blocks = useBlocks()
  const floors = useFloors()
  const categories = useCategories()
  const rooms = useRooms()
  const seats = useSeats()

  const hostelOptions = asOptions(hostels.data)
  const defaultHostel = hostels.data?.[0]?.id || hostelId || ''
  const hostelDefaults = { hostel_id: defaultHostel }

  const hostelName = (id: string) => hostels.data?.find((item) => item.id === id)?.name || id
  const blockName = (id: string) => blocks.data?.find((item) => item.id === id)?.name || id
  const floorLabel = (id: string) => {
    const floor = floors.data?.find((item) => item.id === id)
    return floor ? `Floor ${floor.floor_number}${floor.label ? ` · ${floor.label}` : ''}` : id
  }
  const categoryName = (id: string) => categories.data?.find((item) => item.id === id)?.name || id
  const roomNumber = (id: string) => rooms.data?.find((item) => item.id === id)?.room_number || id

  const blockFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions, createOnly: true, required: true },
    { name: 'name', label: 'Block name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'number_of_floors', label: 'Number of floors', type: 'number', helper: 'Optional planning metadata' },
    { name: 'is_active', label: 'Active', type: 'checkbox', editOnly: true },
  ]
  const blockColumns: ColumnDef<Block>[] = [
    { key: 'name', label: 'Block' },
    { key: 'code', label: 'Code' },
    { key: 'hostel_id', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'number_of_floors', label: 'Floors', render: (row) => row.number_of_floors ?? '—' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]

  const floorFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions, createOnly: true, required: true },
    { name: 'block_id', label: 'Block', type: 'select', options: (blocks.data || []).map((b) => ({ value: b.id, label: b.name })), required: true },
    { name: 'floor_number', label: 'Floor number', type: 'number', required: true },
    { name: 'label', label: 'Label' },
    { name: 'is_active', label: 'Active', type: 'checkbox', editOnly: true },
  ]
  const floorColumns: ColumnDef<Floor>[] = [
    { key: 'floor_number', label: 'Floor', render: (row) => floorLabel(row.id) },
    { key: 'block_id', label: 'Block', render: (row) => blockName(row.block_id) },
    { key: 'hostel_id', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]

  const categoryFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions, createOnly: true, required: true },
    { name: 'name', label: 'Category name', required: true },
    { name: 'code', label: 'Code', required: true },
    { name: 'capacity_per_room', label: 'Capacity per room', type: 'number' },
    { name: 'description', label: 'Description' },
    { name: 'is_active', label: 'Active', type: 'checkbox', editOnly: true },
  ]
  const categoryColumns: ColumnDef<Category>[] = [
    { key: 'name', label: 'Category' },
    { key: 'code', label: 'Code' },
    { key: 'capacity_per_room', label: 'Capacity / room', render: (row) => row.capacity_per_room ?? '—' },
    { key: 'description', label: 'Description', render: (row) => row.description || '—' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]

  const roomFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions, createOnly: true, required: true },
    { name: 'block_id', label: 'Block', type: 'select', options: (blocks.data || []).map((b) => ({ value: b.id, label: b.name })), required: true },
    { name: 'floor_id', label: 'Floor', type: 'select', options: (floors.data || []).map((f) => ({ value: f.id, label: `Floor ${f.floor_number}${f.label ? ` · ${f.label}` : ''}` })), required: true },
    { name: 'category_id', label: 'Category', type: 'select', options: asOptions(categories.data), required: true },
    { name: 'room_number', label: 'Room number', required: true },
    { name: 'capacity', label: 'Capacity', type: 'number', required: true },
    { name: 'is_active', label: 'Active', type: 'checkbox', editOnly: true },
  ]
  const roomColumns: ColumnDef<Room>[] = [
    { key: 'room_number', label: 'Room' },
    { key: 'block_id', label: 'Block', render: (row) => blockName(row.block_id) },
    { key: 'floor_id', label: 'Floor', render: (row) => floorLabel(row.floor_id) },
    { key: 'category_id', label: 'Category', render: (row) => categoryName(row.category_id) },
    { key: 'capacity', label: 'Capacity' },
    { key: 'is_active', label: 'Status', render: (row) => activeChip(row.is_active) },
  ]

  const seatFields: FieldDef[] = [
    { name: 'hostel_id', label: 'Hostel', type: 'select', options: hostelOptions, createOnly: true, required: true },
    { name: 'room_id', label: 'Room', type: 'select', options: (rooms.data || []).map((r) => ({ value: r.id, label: r.room_number })), required: true },
    { name: 'seat_code', label: 'Seat code', required: true },
    { name: 'seat_number', label: 'Seat number', type: 'number', required: true },
    { name: 'status', label: 'Status', type: 'select', options: [
      { value: 'AVAILABLE', label: 'Available' },
      { value: 'RESERVED', label: 'Reserved' },
      { value: 'BLOCKED', label: 'Blocked' },
    ], editOnly: true },
    { name: 'is_active', label: 'Active', type: 'checkbox', editOnly: true },
  ]
  const seatColumns: ColumnDef<Seat>[] = [
    { key: 'seat_code', label: 'Seat', render: (row) => `${roomNumber(row.room_id)} / ${row.seat_code}` },
    { key: 'seat_number', label: 'Number' },
    { key: 'hostel_id', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'status', label: 'Status', render: (row) => statusChip(row.status) },
    { key: 'is_active', label: 'Active', render: (row) => activeChip(row.is_active) },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Hostel masters</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Blocks, floors, categories, rooms, seats and joining plans. Every write is scoped to your assigned hostel.
      </Typography>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3 }}>
        <Tab label="Hostels" />
        <Tab label="Blocks" />
        <Tab label="Floors" />
        <Tab label="Categories" />
        <Tab label="Rooms" />
        <Tab label="Seats" />
        <Tab label="Joining Plans" />
      </Tabs>

      {tab === 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Code</TableCell>
                <TableCell>Hostel ID</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(hostels.data || []).map((hostel) => (
                <TableRow key={hostel.id}>
                  <TableCell>{hostel.name}</TableCell>
                  <TableCell>{hostel.code}</TableCell>
                  <TableCell>{hostel.id}</TableCell>
                </TableRow>
              ))}
              {!hostels.isLoading && (hostels.data || []).length === 0 && (
                <TableRow><TableCell colSpan={3} align="center">No hostels in scope.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {tab === 1 && (
        <EntityManager
          title="Blocks"
          rows={blocks.data || []}
          loading={blocks.isLoading}
          error={blocks.error}
          columns={blockColumns}
          fields={blockFields}
          defaults={hostelDefaults}
          path="/blocks"
          onRefresh={() => blocks.refetch()}
        />
      )}
      {tab === 2 && (
        <EntityManager
          title="Floors"
          rows={floors.data || []}
          loading={floors.isLoading}
          error={floors.error}
          columns={floorColumns}
          fields={floorFields}
          defaults={hostelDefaults}
          path="/floors"
          onRefresh={() => floors.refetch()}
        />
      )}
      {tab === 3 && (
        <EntityManager
          title="Room categories"
          rows={categories.data || []}
          loading={categories.isLoading}
          error={categories.error}
          columns={categoryColumns}
          fields={categoryFields}
          defaults={hostelDefaults}
          path="/categories"
          onRefresh={() => categories.refetch()}
        />
      )}
      {tab === 4 && (
        <EntityManager
          title="Rooms"
          rows={rooms.data || []}
          loading={rooms.isLoading}
          error={rooms.error}
          columns={roomColumns}
          fields={roomFields}
          defaults={hostelDefaults}
          path="/rooms"
          onRefresh={() => rooms.refetch()}
        />
      )}
      {tab === 5 && (
        <EntityManager
          title="Seats"
          rows={seats.data || []}
          loading={seats.isLoading}
          error={seats.error}
          columns={seatColumns}
          fields={seatFields}
          defaults={hostelDefaults}
          path="/seats"
          onRefresh={() => seats.refetch()}
        />
      )}
      {tab === PLANS_TAB && <HostelPlans embedded />}
    </Box>
  )
}

export default HostelMasters
