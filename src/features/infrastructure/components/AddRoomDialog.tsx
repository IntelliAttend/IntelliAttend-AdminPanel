import React, { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Stack, Alert, CircularProgress,
} from '@mui/material';
import { useCreateRoom } from '../../../hooks/useApi';

interface AddRoomDialogProps {
  open: boolean;
  onClose: () => void;
}

const AddRoomDialog: React.FC<AddRoomDialogProps> = ({ open, onClose }) => {
  const createRoom = useCreateRoom();
  const [error, setError] = useState<string | null>(null);

  const [roomNumber, setRoomNumber] = useState('');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('');
  const [geofenceRadius, setGeofenceRadius] = useState(200);

  const handleClose = () => {
    setRoomNumber('');
    setBuilding('');
    setFloor('');
    setGeofenceRadius(200);
    setError(null);
    // UI-001: call the parent close prop. Recursing into this function here
    // overflowed the stack on every successful create/save.
    onClose();
  };

  const handleSubmit = async () => {
    if (!roomNumber.trim() || !building.trim()) return;
    setError(null);
    try {
      await createRoom.mutateAsync({
        room_number: roomNumber.trim(),
        building: building.trim(),
        floor: floor.trim() || undefined,
        geofence_radius: geofenceRadius,
      });
      handleClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to create room');
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Add Room</DialogTitle>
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
            placeholder="e.g. 101, A-201"
          />
          <TextField
            label="Building"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            required
            fullWidth
            placeholder="e.g. Main Block"
          />
          <TextField
            label="Floor (optional)"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            fullWidth
            placeholder="e.g. 1, Ground, Basement"
          />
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
          disabled={!roomNumber.trim() || !building.trim() || createRoom.isPending}
          startIcon={createRoom.isPending ? <CircularProgress size={16} /> : undefined}
        >
          {createRoom.isPending ? 'Creating...' : 'Add Room'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddRoomDialog;
