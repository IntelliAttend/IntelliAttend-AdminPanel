import React, { useMemo, useState, useEffect } from 'react';
import {
  Box, Typography, Card, Paper, Stack, Button,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Building2, DoorOpen, Monitor, Wifi as WifiIcon, ArrowUpRight } from 'lucide-react';
import { useRooms, useSmartBoards } from '../../../hooks/useApi';
import { Reveal } from '@shared/components/Reveal';

import { useTheme } from '@mui/material/styles';

const InfrastructureDashboard: React.FC = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const { data: rooms } = useRooms();
  const { data: boards } = useSmartBoards();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const METRIC_CARDS = [
    { label: 'Buildings', key: 'buildings', icon: <Building2 size={20} />, color: theme.palette.primary.main, bg: theme.palette.primary.light },
    { label: 'Rooms', key: 'rooms', icon: <DoorOpen size={20} />, color: theme.palette.secondary.main, bg: theme.palette.secondary.light },
    { label: 'Boards', key: 'boards', icon: <Monitor size={20} />, color: theme.palette.success.main, bg: theme.palette.primary.light },
    { label: 'Online', key: 'online', icon: <WifiIcon size={20} />, color: theme.palette.warning.main, bg: '#FFFBEB' },
  ];

  const stats = useMemo(() => {
    const buildingSet = new Set<string>();
    rooms?.forEach((r) => { if (r.building) buildingSet.add(r.building); });

    const onlineBoards = boards?.filter((b) => {
      const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
      return hb > 0 && now - hb < 20 * 60 * 1000;
    }) || [];

    return {
      buildings: buildingSet.size,
      rooms: rooms?.length || 0,
      boards: boards?.length || 0,
      online: onlineBoards.length,
    };
  }, [rooms, boards, now]);

  const buildingStats = useMemo(() => {
    if (!rooms || !boards) return [];
    const stats: Record<string, { rooms: number; boards: number; online: number }> = {};
    rooms.forEach((r) => {
      const b = r.building || 'Unknown';
      if (!stats[b]) stats[b] = { rooms: 0, boards: 0, online: 0 };
      stats[b].rooms++;
    });
    boards.forEach((brd) => {
      const b = brd.building || 'Unknown';
      if (!stats[b]) stats[b] = { rooms: 0, boards: 0, online: 0 };
      stats[b].boards++;
      const hb = brd.last_heartbeat_at ? new Date(brd.last_heartbeat_at).getTime() : 0;
      if (hb > 0 && now - hb < 20 * 60 * 1000) stats[b].online++;
    });
    return Object.entries(stats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.rooms - a.rooms);
  }, [rooms, boards, now]);

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          Infrastructure Overview
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          Manage rooms, buildings, and board assignments
        </Typography>
      </Box>
      </Reveal>

      {/* Metric Cards */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap' }}>
        {METRIC_CARDS.map((m) => (
          <Paper
            key={m.key}
            variant="outlined"
            sx={{
              display: 'flex', alignItems: 'center', gap: 1.5,
              px: 2, py: 1.5, borderRadius: 2,
              minWidth: 150, flex: { xs: '1 1 calc(50% - 8px)', sm: '0 1 auto' },
            }}
          >
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: m.bg, color: m.color, display: 'flex' }}>
              {m.icon}
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                {stats[m.key as keyof typeof stats]}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>
                {m.label}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>
      </Reveal>

      {/* Quick Actions */}
      <Reveal as="div" delay={0.19} y={9}>
      <Stack direction="row" spacing={1.5} sx={{ mb: 3 }}>
        <Button
          variant="contained"
          color="primary"
          onClick={() => navigate('rooms')}
          startIcon={<DoorOpen size={16} />}
          sx={{ borderRadius: 2, fontWeight: 700, boxShadow: 'none' }}
        >
          Manage Rooms
        </Button>
        <Button
          variant="contained"
          color="secondary"
          onClick={() => navigate('boards')}
          startIcon={<Monitor size={16} />}
          sx={{ borderRadius: 2, fontWeight: 700, boxShadow: 'none' }}
        >
          Board Assignment
        </Button>
        <Button
          variant="outlined"
          onClick={() => navigate('../smartboards')}
          endIcon={<ArrowUpRight size={14} />}
          sx={{ borderRadius: 2, fontWeight: 600 }}
        >
          SmartBoards
        </Button>
      </Stack>
      </Reveal>

      {/* Building Overview */}
      <Reveal as="div" delay={0.26} y={9}>
      {buildingStats.length > 0 && (
        <Card variant="outlined" sx={{ borderRadius: 2 }}>
          <Box sx={{ px: 2.5, py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <Building2 size={15} color="#78716C" />
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Buildings Overview
              </Typography>
            </Box>
            <Box sx={{ border: '1px solid', borderColor: '#E5E5E5', borderRadius: 1.5, overflow: 'hidden' }}>
              {buildingStats.map((building, idx) => (
                <Box
                  key={building.name}
                  onClick={() => navigate('rooms')}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 2, cursor: 'pointer', px: 2, py: 1.25,
                    borderBottom: idx < buildingStats.length - 1 ? '1px solid #F0F0F0' : 'none',
                    transition: 'all 0.1s',
                    '&:hover': { bgcolor: '#F8FAFC' },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1 }}>
                    <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: building.online > 0 ? '#16A34A' : '#A8A29E', flexShrink: 0 }} />
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                      {building.name}
                    </Typography>
                  </Box>
                  <Typography variant="caption" sx={{ fontWeight: 500, color: '#78716C', whiteSpace: 'nowrap' }}>
                    {building.rooms} rooms
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 500, color: '#78716C', whiteSpace: 'nowrap' }}>
                    {building.boards} boards
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: building.online === building.boards ? '#16A34A' : '#F59E0B', whiteSpace: 'nowrap' }}>
                    {building.online}/{building.boards} online
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>
        </Card>
      )}
      </Reveal>
    </Box>
  );
};

export default InfrastructureDashboard;
