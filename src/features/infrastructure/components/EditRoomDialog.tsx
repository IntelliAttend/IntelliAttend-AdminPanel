import React, { useEffect, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Stack, Alert, CircularProgress, MenuItem,
} from '@mui/material';
import { useUpdateRoom, type RoomRecord } from '../../../hooks/useApi';

interface EditRoomDialogProps {
  open: boolean;
  onClose: () => void;
  room: RoomRecord | null;
}

const EditRoomDialog: React.FC<EditRoomDialogProps> = ({ open, onClose, room }) => {
  const updateRoom = useUpdateRoom();

  const [roomNumber, setRoomNumber] = useState('');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('');
  const [status, setStatus] = useState('active');
  const [geofenceRadius, setGeofenceRadius] = useState(200);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (room && open) {
      setRoomNumber(room.room_number || '');
      setBuilding(room.building || '');
      setFloor(room.floor || '');
      setStatus(room.status || 'active');
      setGeofenceRadius(room.geofence_radius || 200);
      setError(null);
    }
  }, [room, open]);

  const handleSubmit = async () => {
    if (!room || !roomNumber.trim() || !building.trim()) return;
    setError(null);
    try {
      await updateRoom.mutateAsync({
        id: room.id,
        room_number: roomNumber.trim(),
        building: building.trim(),
        floor: floor.trim() || undefined,
        status,
        geofence_radius: geofenceRadius,
      });
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to update room');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Edit Room</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5 }}>{error}</Alert>
        )}
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <TextField
            label="Room Number"
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Building"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Floor (optional)"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            fullWidth
          />
          <TextField
            select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            fullWidth
          >
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="archived">Archived</MenuItem>
          </TextField>
          <TextField
            label="Geofence Radius (meters)"
            type="number"
            value={geofenceRadius}
            onChange={(e) => setGeofenceRadius(Number(e.target.value))}
            fullWidth
            inputProps={{ min: 10, max: 5000 }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2, pt: 0 }}>
        <Button onClick={onClose} variant="text" color="inherit">Cancel</Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={!roomNumber.trim() || !building.trim() || updateRoom.isPending}
          startIcon={updateRoom.isPending ? <CircularProgress size={16} /> : undefined}
        >
          {updateRoom.isPending ? 'Saving...' : 'Save Changes'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default EditRoomDialog;
