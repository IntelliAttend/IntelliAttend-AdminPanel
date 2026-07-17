import React, { useEffect, useMemo, useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  MenuItem, Stack, Alert, CircularProgress, Typography, Box, IconButton,
} from '@mui/material';
import { Copy, Check, Eye, EyeOff } from 'lucide-react';
import { useRooms, useCreateSmartBoard, type RoomRecord, type SmartBoardProvisionResponse } from '../../../hooks/useApi';

interface AddSmartBoardDialogProps {
  open: boolean;
  onClose: () => void;
}

type Step = 'form' | 'credentials';

const AddSmartBoardDialog: React.FC<AddSmartBoardDialogProps> = ({ open, onClose }) => {
  const { data: rooms, isLoading: roomsLoading } = useRooms();
  const createSmartBoard = useCreateSmartBoard();

  const [step, setStep] = useState<Step>('form');
  const [roomId, setRoomId] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<SmartBoardProvisionResponse | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);

  const selectedRoom = useMemo(() => {
    if (!roomId || !rooms) return null;
    return rooms.find((r: RoomRecord) => r.id === roomId) ?? null;
  }, [roomId, rooms]);

  const autoDeviceName = useMemo(() => {
    if (!selectedRoom) return '';
    return `SmartBoard-${selectedRoom.room_number}`;
  }, [selectedRoom]);

  useEffect(() => {
    if (!open) {
      setStep('form');
      setRoomId('');
      setDeviceName('');
      setError(null);
      setCredentials(null);
      setShowPassword(false);
      setCopied(false);
    }
  }, [open]);

  useEffect(() => {
    if (!deviceName && autoDeviceName) {
      setDeviceName(autoDeviceName);
    }
  }, [autoDeviceName, deviceName, setDeviceName]);

  const handleSubmit = async () => {
    if (!roomId) return;
    setError(null);
    try {
      const result = await createSmartBoard.mutateAsync({
        room_id: roomId,
        device_name: deviceName || autoDeviceName,
      });
      setCredentials(result);
      setStep('credentials');
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to provision SmartBoard');
    }
  };

  const handleCopyAll = async () => {
    if (!credentials) return;
    const text = [
      `Board ID: ${credentials.board_id}`,
      `Password: ${credentials.temporary_password}`,
      `Room: ${credentials.room_number || 'N/A'} (${credentials.building || 'N/A'})`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeRooms = rooms?.filter((r: RoomRecord) => r.status === 'active') || [];

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>
        {step === 'form' ? 'Add SmartBoard' : 'SmartBoard Provisioned'}
      </DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5 }}>
            {error}
          </Alert>
        )}

        {step === 'form' ? (
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              select
              label="Classroom / Room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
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

            <TextField
              label="Device Name (optional)"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              fullWidth
              placeholder={autoDeviceName}
            />
          </Stack>
        ) : credentials ? (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="success" sx={{ borderRadius: 1.5 }}>
              SmartBoard provisioned. Use Board ID + Password in the SmartBoard app.
            </Alert>

            <Box sx={{ bgcolor: '#F8FAFC', borderRadius: 2, p: 2, border: '1px solid', borderColor: '#E5E5E5' }}>
              <Stack spacing={1.5}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Board ID
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '1rem' }}>
                    {credentials.board_id}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Temporary Password
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                      {showPassword ? credentials.temporary_password : '••••••••••••'}
                    </Typography>
                    <IconButton size="small" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </IconButton>
                  </Box>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Assigned Room
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {credentials.room_number || 'N/A'}{credentials.building ? ` (${credentials.building})` : ''}
                  </Typography>
                </Box>
              </Stack>
            </Box>

            <Typography variant="caption" color="warning.main" sx={{ fontWeight: 600, textAlign: 'center' }}>
              Save these — the password won't be shown again.
            </Typography>
          </Stack>
        ) : null}
      </DialogContent>

      <DialogActions sx={{ p: 2, pt: 0 }}>
        {step === 'form' ? (
          <>
            <Button onClick={onClose} variant="text" color="inherit">
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              variant="contained"
              color="primary"
              disabled={!roomId || createSmartBoard.isPending}
              startIcon={createSmartBoard.isPending ? <CircularProgress size={16} /> : undefined}
            >
              {createSmartBoard.isPending ? 'Provisioning...' : 'Add SmartBoard'}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} variant="text" color="inherit">
              Close
            </Button>
            <Button
              onClick={handleCopyAll}
              variant="outlined"
              startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
              color={copied ? 'success' : undefined}
            >
              {copied ? 'Copied!' : 'Copy All'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AddSmartBoardDialog;
