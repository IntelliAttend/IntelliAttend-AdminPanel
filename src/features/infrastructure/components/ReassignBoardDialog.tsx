import React, { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  Stack, Alert, CircularProgress, Typography, Box, MenuItem,
} from '@mui/material';
import { useRooms, useReassignBoard, type SmartBoardRecord, type RoomRecord } from '../../../hooks/useApi';

interface ReassignBoardDialogProps {
  open: boolean;
  onClose: () => void;
  board: SmartBoardRecord | null;
}

const ReassignBoardDialog: React.FC<ReassignBoardDialogProps> = ({ open, onClose, board }) => {
  const { data: rooms, isLoading: roomsLoading } = useRooms();
  const reassignBoard = useReassignBoard();

  const [newRoomId, setNewRoomId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    setNewRoomId('');
    setError(null);
    handleClose();
  };

  const activeRooms = rooms?.filter((r: RoomRecord) => r.status === 'active') || [];
  const currentRoom = rooms?.find((r: RoomRecord) => r.id === board?.room_id);

  const handleSubmit = async () => {
    if (!board || !newRoomId) return;
    setError(null);
    try {
      await reassignBoard.mutateAsync({ boardId: board.board_id, roomId: newRoomId });
      handleClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to reassign board');
    }
  };

  return (
    <Dialog aria-labelledby="dialog-title-1" open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-1" sx={{ fontWeight: 700 }}>Reassign Board</DialogTitle>
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5 }}>{error}</Alert>
        )}
        {board && (
          <Box sx={{ mb: 2, p: 1.5, bgcolor: '#F8FAFC', borderRadius: 1.5, border: '1px solid', borderColor: '#E5E5E5' }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textTransform: 'uppercase', fontSize: '0.65rem' }}>
              Current Assignment
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {board.device_name || board.board_id}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {currentRoom ? `${currentRoom.building} - Room ${currentRoom.room_number}` : 'No room assigned'}
            </Typography>
          </Box>
        )}
        <Stack spacing={2.5}>
          <TextField
            select
            label="New Room"
            value={newRoomId}
            onChange={(e) => setNewRoomId(e.target.value)}
            required
            fullWidth
            disabled={roomsLoading}
          >
            {activeRooms.map((room: RoomRecord) => (
              <MenuItem key={room.id} value={room.id}>
                {room.building ? `${room.building} - ` : ''}Room {room.room_number}
                {room.floor ? ` (Floor ${room.floor})` : ''}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2, pt: 0 }}>
        <Button onClick={onClose} variant="text" color="inherit">Cancel</Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          color="primary"
          disabled={!newRoomId || reassignBoard.isPending}
          startIcon={reassignBoard.isPending ? <CircularProgress size={16} /> : undefined}
        >
          {reassignBoard.isPending ? 'Reassigning...' : 'Reassign Board'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ReassignBoardDialog;
