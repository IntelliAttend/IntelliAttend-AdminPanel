import React, { useMemo, useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField,
  MenuItem, Stack, Alert, CircularProgress, Typography, Box, IconButton,
  Stepper, Step, StepLabel, Chip, Divider, useTheme, alpha,
} from '@mui/material';
import { Copy, Check, Eye, EyeOff, MapPin, Building2 } from 'lucide-react';
import { useRooms, useCreateSmartBoard, useCheckRoomSlots, useRoomSections, type RoomRecord, type SmartBoardProvisionResponse } from '../../../hooks/useApi';

interface AddSmartBoardDialogProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = ['Room', 'Section', 'Review'];

const YEAR_OPTIONS = [
  { value: 2026, label: '4th Year (2026 Batch)' },
  { value: 2028, label: '3rd Year (2028 Batch)' },
  { value: 2029, label: '2nd Year (2029 Batch)' },
];

const SECTIONS = ['A', 'B', 'C', 'D', 'E'];

const AddSmartBoardDialog: React.FC<AddSmartBoardDialogProps> = ({ open, onClose }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { data: rooms, isLoading: roomsLoading } = useRooms();
  const createSmartBoard = useCreateSmartBoard();
  const checkSlots = useCheckRoomSlots();

  const [activeStep, setActiveStep] = useState(0);
  const [roomId, setRoomId] = useState('');
  const [department, setDepartment] = useState('CSE-AIML');
  const [year, setYear] = useState<number | ''>('');
  const [section, setSection] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<SmartBoardProvisionResponse | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [slotCount, setSlotCount] = useState<number | null>(null);

  const { data: occupiedSections = [] } = useRoomSections(roomId || null);

  const selectedRoom = useMemo(() => {
    if (!roomId || !rooms) return null;
    return rooms.find((r: RoomRecord) => r.id === roomId) ?? null;
  }, [roomId, rooms]);

  const autoDeviceName = useMemo(() => {
    if (!selectedRoom) return '';
    return `SmartBoard-${selectedRoom.room_number}`;
  }, [selectedRoom]);

  const sectionId = useMemo(() => {
    if (!department || !section || !year) return '';
    return `${department}-${section}_${year}`;
  }, [department, section, year]);

  const isStepValid = useMemo(() => {
    if (activeStep === 0) return !!roomId;
    if (activeStep === 1) return !!department && !!year && !!section;
    return true;
  }, [activeStep, roomId, department, year, section]);

  // Check slot count when section changes
  useEffect(() => {
    if (activeStep !== 1 || !roomId || !sectionId) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkSlots.mutate(
        { roomId, sectionId },
        {
          onSuccess: (data) => {
            if (!cancelled) setSlotCount(data.count);
          },
          onError: () => {
            if (!cancelled) setSlotCount(0);
          },
        },
      );
    }, 50);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [activeStep, roomId, sectionId]);

  const handleClose = () => {
    setActiveStep(0);
    setRoomId('');
    setDepartment('CSE-AIML');
    setYear('');
    setSection('');
    setDeviceName('');
    setError(null);
    setCredentials(null);
    setShowPassword(false);
    setCopied(false);
    setSlotCount(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!roomId || !department || !year || !section) return;
    setError(null);
    try {
      const result = await createSmartBoard.mutateAsync({
        room_id: roomId,
        device_name: deviceName || autoDeviceName,
        department,
        year: Number(year),
        section,
      });
      setCredentials(result);
      setActiveStep(3);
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
      `Section: ${credentials.section_id || 'N/A'}`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const activeRooms = rooms?.filter((r: RoomRecord) => r.status === 'active') || [];

  return (
    <Dialog aria-labelledby="dialog-title-1" open={open} onClose={handleClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4, boxShadow: '0 8px 32px rgba(0,0,0,0.08)' } }}>
      <DialogTitle id="dialog-title-1" sx={{ fontWeight: 800, fontSize: '1.25rem', pb: 1, pt: 3, px: 4 }}>
        {activeStep === 3 ? 'SmartBoard Provisioned' : 'Add SmartBoard'}
      </DialogTitle>

      {activeStep < 3 && (
        <Box sx={{ px: 4, pb: 3 }}>
          <Stepper activeStep={activeStep} alternativeLabel sx={{ '& .MuiStepLabel-label': { fontWeight: 600, mt: 1 } }}>
            {STEPS.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </Box>
      )}

      <DialogContent sx={{ px: 4 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5 }}>
            {error}
          </Alert>
        )}

        {/* Step 1: Room Selection */}
        {activeStep === 0 && (
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              select
              label="Classroom / Room *"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              required
              fullWidth
              disabled={roomsLoading}
              helperText="Select the room where this SmartBoard will be installed"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              {activeRooms.map((room: RoomRecord) => (
                <MenuItem key={room.id} value={room.id}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                    <Building2 size={14} color="#999" />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {room.building ? `${room.building} - ` : ''}Room {room.room_number}
                    </Typography>
                    {room.floor && (
                      <Typography variant="caption" color="text.secondary">
                        (Floor {room.floor})
                      </Typography>
                    )}
                  </Box>
                </MenuItem>
              ))}
            </TextField>

            {selectedRoom && (
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#F8FAFC', border: '1px solid', borderColor: isDark ? alpha('#fff', 0.08) : '#E5E5E5' }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <MapPin size={14} color="#666" />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {selectedRoom.room_number} — {selectedRoom.building || 'N/A'}
                    </Typography>
                  </Stack>
                  {selectedRoom.floor && (
                    <Typography variant="caption" color="text.secondary">
                      Floor: {selectedRoom.floor}
                    </Typography>
                  )}
                </Stack>
              </Box>
            )}

            <TextField
              label="Device Name (optional)"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              fullWidth
              placeholder={autoDeviceName}
              helperText="Auto-generated from room number if left empty"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
          </Stack>
        )}

        {/* Step 2: Section Assignment */}
        {activeStep === 1 && (
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Alert severity="info" sx={{ borderRadius: 1.5 }}>
              Assign this SmartBoard to a specific section. The board will display the timetable and roster for this section.
            </Alert>

            <TextField
              select
              label="Department *"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="CSE-AIML">CSE-AIML</MenuItem>
            </TextField>

            <TextField
              select
              label="Year / Batch *"
              value={year}
              onChange={(e) => setYear(e.target.value ? Number(e.target.value) : '')}
              fullWidth
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              {YEAR_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              select
              label="Section *"
              value={section}
              onChange={(e) => setSection(e.target.value)}
              fullWidth
              helperText={
                occupiedSections.length > 0
                  ? `${occupiedSections.length} section(s) already assigned in this room`
                  : undefined
              }
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              {SECTIONS.map((sec) => {
                const sectionId = `${department}-${sec}_${year}`;
                const occupied = occupiedSections.find((o) => o.section_id === sectionId);
                return (
                  <MenuItem key={sec} value={sec} disabled={!!occupied}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <Typography>Section {sec}</Typography>
                      {occupied && (
                        <Typography variant="caption" color="text.secondary" sx={{ ml: 2 }}>
                          Assigned to {occupied.device_name}
                        </Typography>
                      )}
                    </Box>
                  </MenuItem>
                );
              })}
            </TextField>

            {sectionId && (
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E5E5E5' }}>
                <Stack spacing={1}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Section ID
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                    {sectionId}
                  </Typography>
                  {slotCount !== null && (
                    <Stack direction="row" spacing={1} alignItems="center">
                      {slotCount > 0 ? (
                        <Chip size="small" label={`${slotCount} timetable slots`} color="success" sx={{ fontWeight: 600 }} />
                      ) : (
                        <Chip size="small" label="No timetable yet" color="default" sx={{ fontWeight: 600 }} />
                      )}
                      <Typography variant="caption" color="text.secondary">
                        {slotCount > 0 ? 'Timetable available' : 'Can be added later from Timetable page'}
                      </Typography>
                    </Stack>
                  )}
                </Stack>
              </Box>
            )}
          </Stack>
        )}

        {/* Step 3: Review */}
        {activeStep === 2 && (
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity="info" sx={{ borderRadius: 1.5 }}>
              Review the details before creating the SmartBoard.
            </Alert>

            <Box sx={{ p: 2, borderRadius: 2, bgcolor: '#F8FAFC', border: '1px solid #E5E5E5' }}>
              <Stack spacing={1.5}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>ROOM</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {selectedRoom?.room_number} ({selectedRoom?.building})
                  </Typography>
                </Box>
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>DEPARTMENT</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{department}</Typography>
                </Box>
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>YEAR</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {YEAR_OPTIONS.find((y) => y.value === year)?.label || year}
                  </Typography>
                </Box>
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>SECTION</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>Section {section}</Typography>
                </Box>
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>TIMETABLE</Typography>
                  <Chip size="small" label={slotCount !== null && slotCount > 0 ? `${slotCount} slots` : 'Not yet scheduled'} color={slotCount !== null && slotCount > 0 ? 'success' : 'default'} sx={{ fontWeight: 600 }} />
                </Box>
                <Divider />
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>DEVICE NAME</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {deviceName || autoDeviceName}
                  </Typography>
                </Box>
              </Stack>
            </Box>
          </Stack>
        )}

        {/* Credentials Display */}
        {activeStep === 3 && credentials && (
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

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Section
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {credentials.section_id || 'N/A'}
                  </Typography>
                </Box>
              </Stack>
            </Box>

            <Typography variant="caption" color="warning.main" sx={{ fontWeight: 600, textAlign: 'center' }}>
              Save these — the password won't be shown again.
            </Typography>
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ p: 3, px: 4, flexWrap: 'wrap', gap: 1 }}>
        {activeStep < 3 ? (
          <>
            <Button onClick={activeStep === 0 ? handleClose : () => setActiveStep(activeStep - 1)} variant="text" color="inherit" sx={{ fontWeight: 600, borderRadius: 2 }}>
              {activeStep === 0 ? 'Cancel' : 'Back'}
            </Button>
            <Button
              onClick={activeStep === 2 ? handleSubmit : () => setActiveStep(activeStep + 1)}
              variant="contained"
              color="primary"
              disabled={!isStepValid || createSmartBoard.isPending}
              startIcon={createSmartBoard.isPending ? <CircularProgress size={16} /> : undefined}
              sx={{ fontWeight: 700, borderRadius: 2, px: 3, boxShadow: 'none' }}
            >
              {activeStep === 2
                ? (createSmartBoard.isPending ? 'Creating...' : 'Create SmartBoard')
                : 'Next'}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={handleClose} variant="text" color="inherit" sx={{ fontWeight: 600, borderRadius: 2 }}>
              Close
            </Button>
            <Button
              onClick={handleCopyAll}
              variant="outlined"
              startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
              color={copied ? 'success' : undefined}
              sx={{ fontWeight: 700, borderRadius: 2 }}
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
