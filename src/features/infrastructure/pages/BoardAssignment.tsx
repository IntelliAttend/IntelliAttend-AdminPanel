import React, { useEffect, useMemo, useState } from 'react';
import {
  Box, Typography, Card, Alert, CircularProgress, MenuItem,
  Stack, Button, Chip, Avatar, Tooltip, Paper, IconButton, Select,
} from '@mui/material';
import { Monitor, RefreshCw, ArrowRightLeft } from 'lucide-react';
import { Reveal } from '@shared/components/Reveal';
import { useSmartBoards, type SmartBoardRecord } from '../../../hooks/useApi';
import ReassignBoardDialog from '../components/ReassignBoardDialog';

const BoardAssignment: React.FC = () => {
  const { data: boards, isLoading, isFetching, error, refetch } = useSmartBoards();
  const [filterBuilding, setFilterBuilding] = useState<string>('All');
  const [reassignBoard, setReassignBoard] = useState<SmartBoardRecord | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    boards?.forEach((b) => { if (b.building) set.add(b.building); });
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const boardsByBuilding = useMemo(() => {
    const filtered = (boards || []).filter((b) => {
      if (filterBuilding !== 'All' && b.building !== filterBuilding) return false;
      return true;
    });

    const grouped: Record<string, SmartBoardRecord[]> = {};
    filtered.forEach((b) => {
      const key = b.building || 'Unassigned';
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(b);
    });

    return Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0]));
  }, [boards, filterBuilding]);

  const isOnline = (b: SmartBoardRecord) => {
    const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
    const heartbeatFresh = hb > 0 && now - hb < 30 * 60 * 1000;
    if (b.live !== undefined) return b.live || heartbeatFresh;
    return heartbeatFresh;
  };

  const getRelativeTime = (timestamp: string | null) => {
    if (!timestamp) return 'Never';
    const diff = now - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Board Assignment
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            {boards?.length || 0} boards across {boardsByBuilding.length} buildings
          </Typography>
        </Box>
        <Button
          variant="text"
          size="small"
          startIcon={<RefreshCw size={14} className={isFetching ? 'spin' : ''} />}
          onClick={() => refetch()}
          disabled={isFetching}
          sx={{ color: 'text.secondary' }}
        >
          {isFetching ? 'Refreshing...' : 'Refresh'}
        </Button>
      </Box>
      </Reveal>

      {error && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
          Failed to load boards. {error?.message || 'Check your connection.'}
        </Alert>
        </Reveal>
      )}

      <Reveal as="div" delay={0.19} y={9}>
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
        </Stack>
      </Paper>
      </Reveal>

      <Reveal as="div" delay={0.26} y={9}>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : boardsByBuilding.length === 0 ? (
        <Box sx={{ py: 8, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">No boards found</Typography>
        </Box>
      ) : (
        <Stack spacing={3}>
          {boardsByBuilding.map(([buildingName, buildingBoards]) => (
            <Card key={buildingName} variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
              <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#F8FAFC', borderBottom: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: buildingBoards.some(isOnline) ? '#16A34A' : '#A8A29E' }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{buildingName}</Typography>
                <Chip label={`${buildingBoards.length} boards`} size="small" sx={{ ml: 1, fontWeight: 600, fontSize: '0.7rem' }} />
              </Box>
              <Box sx={{ p: 1 }}>
                {buildingBoards.map((board) => {
                  const online = isOnline(board);
                  return (
                    <Box
                      key={board.board_id}
                      sx={{
                        display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 1.5,
                        '&:hover': { bgcolor: '#F8FAFC' },
                      }}
                    >
                      <Avatar sx={{ width: 32, height: 32, bgcolor: online ? '#DCFCE7' : '#F5F5F4', color: online ? '#16A34A' : '#A8A29E', flexShrink: 0 }}>
                        <Monitor size={16} />
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>
                          {board.device_name || board.board_id}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          Room {board.room_number || 'N/A'} &bull; {getRelativeTime(board.last_heartbeat_at)}
                        </Typography>
                      </Box>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: online ? '#16A34A' : '#A8A29E', flexShrink: 0 }} />
                      <Tooltip title="Reassign to different room">
                        <IconButton aria-label="Reassign to different room" size="small" onClick={() => setReassignBoard(board)} sx={{ color: 'primary.main' }}>
                          <ArrowRightLeft size={14} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  );
                })}
              </Box>
            </Card>
          ))}
        </Stack>
      )}
      </Reveal>

      <ReassignBoardDialog open={!!reassignBoard} onClose={() => setReassignBoard(null)} board={reassignBoard} />
    </Box>
  );
};

export default BoardAssignment;
