import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Chip, IconButton, Tooltip, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, Tabs, Tab, Select
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Plus, Pencil, Trash2, RefreshCw, Layers, Building2 } from 'lucide-react';
import { Reveal } from '@shared/components/Reveal';
import { useSearchParams } from 'react-router-dom';
import {
  useRooms, useDeleteRoom, type RoomRecord,
  useDepartments, useCreateDepartment, useUpdateDepartment, useDeleteDepartment, type DepartmentRecord
} from '../../../hooks/useApi';
import AddRoomDialog from '../components/AddRoomDialog';
import EditRoomDialog from '../components/EditRoomDialog';
import { useTheme } from '@mui/material/styles';
import { useMeContext } from '@hooks/useMeContext';

const RoomManagement: React.FC = () => {
  // QE-007: caller's real institution slug from server context (was hard-coded 'mrcet').
  const { data: meContext } = useMeContext();
  const institutionSlug = meContext?.institution?.slug;
  const theme = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab = tabParam === 'departments' ? 1 : 0;
  const setActiveTab = (val: number) => {
    setSearchParams({ tab: val === 1 ? 'departments' : 'rooms' });
  };

  // Rooms Hooks & States
  const { data: rooms, isLoading: roomsLoading, isFetching: roomsFetching, error: roomsError, refetch: refetchRooms } = useRooms();
  const deleteRoom = useDeleteRoom();
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [editRoom, setEditRoom] = useState<RoomRecord | null>(null);
  const [filterBuilding, setFilterBuilding] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [confirmDeleteRoom, setConfirmDeleteRoom] = useState<string | null>(null);

  // Departments Hooks & States
  const { data: departments, isLoading: deptsLoading, isFetching: deptsFetching, error: deptsError, refetch: refetchDepts } = useDepartments();
  const createDept = useCreateDepartment();
  const updateDept = useUpdateDepartment();
  const deleteDept = useDeleteDepartment();
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [editDept, setEditDept] = useState<DepartmentRecord | null>(null);
  const [confirmDeleteDept, setConfirmDeleteDept] = useState<string | null>(null);
  const [deptFormError, setDeptFormError] = useState<string | null>(null);

  // Department Forms
  const [deptForm, setDeptForm] = useState({
    id: '',
    name: '',
    code: '',
  });

  const buildings = useMemo(() => {
    const set = new Set<string>();
    rooms?.forEach((r) => { if (r.building) set.add(r.building); });
    return ['All', ...Array.from(set).sort()];
  }, [rooms]);

  const roomRows = useMemo(() => {
    return (rooms || [])
      .filter((r) => {
        if (filterBuilding !== 'All' && r.building !== filterBuilding) return false;
        if (filterStatus !== 'All' && r.status !== filterStatus) return false;
        return true;
      })
      .map((r) => ({ ...r }));
  }, [rooms, filterBuilding, filterStatus]);

  const handleDeleteRoom = async (roomId: string) => {
    try {
      await deleteRoom.mutateAsync(roomId);
      setConfirmDeleteRoom(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to archive room';
      alert(message);
    }
  };

  const handleAddDept = async () => {
    if (!deptForm.id || !deptForm.name || !deptForm.code) {
      setDeptFormError('Please fill in all fields.');
      return;
    }
    if (!institutionSlug) {
      setDeptFormError('Institution context is still loading — please retry in a moment.');
      return;
    }
    try {
      setDeptFormError(null);
      await createDept.mutateAsync({
        id: deptForm.id.trim(),
        name: deptForm.name.trim(),
        code: deptForm.code.trim().toUpperCase(),
        institution_id: institutionSlug,
      });
      setAddDeptOpen(false);
      setDeptForm({ id: '', name: '', code: '' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create department.';
      setDeptFormError(message);
    }
  };

  const handleUpdateDept = async () => {
    if (!editDept?.name || !editDept?.code) {
      setDeptFormError('Please fill in all fields.');
      return;
    }
    try {
      setDeptFormError(null);
      await updateDept.mutateAsync({
        id: editDept.id,
        name: editDept.name.trim(),
        code: editDept.code.trim().toUpperCase(),
      });
      setEditDept(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update department.';
      setDeptFormError(message);
    }
  };

  const handleDeleteDept = async (deptId: string) => {
    try {
      await deleteDept.mutateAsync(deptId);
      setConfirmDeleteDept(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete department.';
      alert(message);
    }
  };

  // Rooms Grid Columns
  const roomColumns: GridColDef[] = [
    { field: 'room_number', headerName: 'Room', width: 120 },
    { field: 'building', headerName: 'Building', width: 180 },
    { field: 'floor', headerName: 'Floor', width: 100 },
    {
      field: 'status',
      headerName: 'Status',
      width: 110,
      renderCell: (params) => (
        <Chip
          label={params.value}
          size="small"
          color={params.value === 'active' ? 'success' : 'default'}
          variant="outlined"
          sx={{ textTransform: 'capitalize', fontWeight: 600, fontSize: '0.7rem' }}
        />
      ),
    },
    { field: 'geofence_radius', headerName: 'Geofence', width: 100, renderCell: (params) => `${params.value}m` },
    {
      field: 'actions',
      headerName: '',
      width: 100,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit">
            <IconButton aria-label="Edit" size="small" onClick={() => setEditRoom(params.row as RoomRecord)}>
              <Pencil size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Archive">
            <IconButton aria-label="Archive" size="small" onClick={() => setConfirmDeleteRoom(params.row.id as string)} sx={{ color: theme.palette.error.main }}>
              <Trash2 size={14} />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  // Departments Grid Columns
  const deptColumns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 180 },
    { field: 'code', headerName: 'Code', width: 120, renderCell: (params) => <Chip label={params.value} size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} /> },
    { field: 'name', headerName: 'Department Name', width: 350 },
    {
      field: 'actions',
      headerName: '',
      width: 100,
      sortable: false,
      filterable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="Edit">
            <IconButton aria-label="Edit" size="small" onClick={() => setEditDept(params.row as DepartmentRecord)}>
              <Pencil size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton aria-label="Delete" size="small" onClick={() => setConfirmDeleteDept(params.row.id as string)} sx={{ color: theme.palette.error.main }}>
              <Trash2 size={14} />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ];

  return (
    <Box>
      {/* Page Header */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Infrastructure & Departments
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            Configure and manage institutional departments and classrooms.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="text"
            size="small"
            startIcon={<RefreshCw size={14} className={roomsFetching || deptsFetching ? 'spin' : ''} />}
            onClick={() => {
              if (activeTab === 0) refetchRooms();
              else refetchDepts();
            }}
            disabled={roomsFetching || deptsFetching}
            sx={{ color: 'text.secondary' }}
          >
            Refresh
          </Button>
          {activeTab === 0 ? (
            <Button
              variant="contained"
              color="primary"
              onClick={() => setAddRoomOpen(true)}
              startIcon={<Plus size={16} />}
              sx={{ fontWeight: 700 }}
            >
              Add Room
            </Button>
          ) : (
            <Button
              variant="contained"
              color="primary"
              onClick={() => setAddDeptOpen(true)}
              startIcon={<Plus size={16} />}
              sx={{ fontWeight: 700 }}
            >
              Add Department
            </Button>
          )}
        </Stack>
      </Box>
      </Reveal>

      {/* Tabs */}
      <Reveal as="div" delay={0.12} y={9}>
      <Tabs
        value={activeTab}
        onChange={(_, val) => setActiveTab(val)}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          mb: 3,
          '& .MuiTab-root': { fontWeight: 700 }
        }}
      >
        <Tab icon={<Building2 size={18} />} iconPosition="start" label="Rooms" />
        <Tab icon={<Layers size={18} />} iconPosition="start" label="Departments" />
      </Tabs>
      </Reveal>

      {/* Tab Panel: Rooms */}
      <Reveal as="div" delay={0.19} y={9}>
      {activeTab === 0 && (
        <Box>
          {roomsError && (
            <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
              Failed to load rooms. {roomsError?.message || 'Check your connection.'}
            </Alert>
          )}

          <Paper variant="outlined" sx={{ mb: 2, p: 1.5, borderRadius: 2 }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <Select
                size="small"
                value={filterBuilding}
                onChange={(e) => setFilterBuilding(e.target.value)}
                displayEmpty
                sx={{
                  minWidth: 160,
                  height: 36,
                  borderRadius: 2,
                  fontSize: '0.8rem',
                  '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
                }}
              >
                {buildings.map((d) => (
                  <MenuItem key={d} value={d}>
                    {d === 'All' ? 'All Buildings' : `Building: ${d}`}
                  </MenuItem>
                ))}
              </Select>

              <Select
                size="small"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                displayEmpty
                sx={{
                  minWidth: 130,
                  height: 36,
                  borderRadius: 2,
                  fontSize: '0.8rem',
                  '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
                }}
              >
                <MenuItem value="All">All Status</MenuItem>
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="archived">Archived</MenuItem>
              </Select>
            </Stack>
          </Paper>

          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {roomsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: 'rgba(255,255,255,0.7)' }}>
                <CircularProgress color="primary" />
              </Box>
            )}
            <DataGrid
              rows={roomRows}
              columns={roomColumns}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 25 } } }}
              pageSizeOptions={[10, 25, 50]}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}
      </Reveal>

      {/* Tab Panel: Departments */}
      <Reveal as="div" delay={0.26} y={9}>
      {activeTab === 1 && (
        <Box>
          {deptsError && (
            <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
              Failed to load departments. {deptsError?.message || 'Check your connection.'}
            </Alert>
          )}

          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {deptsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: 'rgba(255,255,255,0.7)' }}>
                <CircularProgress color="primary" />
              </Box>
            )}
            <DataGrid
              rows={departments || []}
              columns={deptColumns}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 25 } } }}
              pageSizeOptions={[10, 25, 50]}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}
      </Reveal>

      {/* Dialogs: Rooms */}
      <AddRoomDialog open={addRoomOpen} onClose={() => setAddRoomOpen(false)} />
      <EditRoomDialog open={!!editRoom} onClose={() => setEditRoom(null)} room={editRoom} />

      {confirmDeleteRoom && (
        <Dialog aria-labelledby="dialog-title-1" open onClose={() => setConfirmDeleteRoom(null)} maxWidth="xs">
          <DialogTitle id="dialog-title-1" sx={{ fontWeight: 700 }}>Archive Room?</DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              This will soft-delete the room. It won't appear in active lists but data is preserved.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setConfirmDeleteRoom(null)}>Cancel</Button>
            <Button
              onClick={() => handleDeleteRoom(confirmDeleteRoom)}
              variant="contained"
              color="error"
              disabled={deleteRoom.isPending}
            >
              {deleteRoom.isPending ? 'Archiving...' : 'Archive'}
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* Dialogs: Departments */}
      <Dialog aria-labelledby="dialog-title-2" open={addDeptOpen} onClose={() => setAddDeptOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-2" sx={{ fontWeight: 800 }}>Add New Department</DialogTitle>
        <DialogContent dividers>
          {deptFormError && <Alert severity="error" sx={{ mb: 2 }}>{deptFormError}</Alert>}
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Department ID"
              placeholder="e.g. dept_ci_001"
              required
              fullWidth
              value={deptForm.id}
              onChange={(e) => setDeptForm((f) => ({ ...f, id: e.target.value }))}
            />
            <TextField
              label="Code"
              placeholder="e.g. AIML"
              required
              fullWidth
              value={deptForm.code}
              onChange={(e) => setDeptForm((f) => ({ ...f, code: e.target.value }))}
            />
            <TextField
              label="Name"
              placeholder="e.g. Artificial Intelligence"
              required
              fullWidth
              value={deptForm.name}
              onChange={(e) => setDeptForm((f) => ({ ...f, name: e.target.value }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setAddDeptOpen(false)}>Cancel</Button>
          <Button variant="contained" color="primary" onClick={handleAddDept} disabled={createDept.isPending}>
            {createDept.isPending ? 'Saving...' : 'Add Department'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={!!editDept} onClose={() => setEditDept(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-3" sx={{ fontWeight: 800 }}>Edit Department</DialogTitle>
        <DialogContent dividers>
          {deptFormError && <Alert severity="error" sx={{ mb: 2 }}>{deptFormError}</Alert>}
          {editDept && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label="Department ID"
                value={editDept.id}
                disabled
                fullWidth
              />
              <TextField
                label="Code"
                placeholder="e.g. AIML"
                required
                fullWidth
                value={editDept.code}
                onChange={(e) => setEditDept((f) => f ? ({ ...f, code: e.target.value }) : null)}
              />
              <TextField
                label="Name"
                placeholder="e.g. Artificial Intelligence"
                required
                fullWidth
                value={editDept.name}
                onChange={(e) => setEditDept((f) => f ? ({ ...f, name: e.target.value }) : null)}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setEditDept(null)}>Cancel</Button>
          <Button variant="contained" color="primary" onClick={handleUpdateDept} disabled={updateDept.isPending}>
            {updateDept.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {confirmDeleteDept && (
        <Dialog aria-labelledby="dialog-title-4" open onClose={() => setConfirmDeleteDept(null)} maxWidth="xs">
          <DialogTitle id="dialog-title-4" sx={{ fontWeight: 700 }}>Delete Department?</DialogTitle>
          <DialogContent>
            <Typography variant="body2">
              Are you sure you want to permanently delete this department? This action cannot be undone.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setConfirmDeleteDept(null)}>Cancel</Button>
            <Button
              onClick={() => handleDeleteDept(confirmDeleteDept)}
              variant="contained"
              color="error"
              disabled={deleteDept.isPending}
            >
              {deleteDept.isPending ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
};

export default RoomManagement;
