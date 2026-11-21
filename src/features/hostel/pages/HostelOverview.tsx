import React from 'react'
import { Box, Chip, Paper, Typography } from '@mui/material'
import { useAuthStore } from '@store/authStore'

const HostelOverview: React.FC = () => {
  const hostelId = useAuthStore((state) => state.hostelId)
  const persona = useAuthStore((state) => state.persona)

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Hostel seat inventory</Typography>
        <Chip size="small" label={persona || 'warden'} color="primary" />
      </Box>
      <Paper sx={{ p: 3, maxWidth: 720 }}>
        <Typography variant="body1" sx={{ mb: 1.5 }}>
          You are scoped to hostel <strong>{hostelId || 'not yet assigned'}</strong>.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Seat masters, availability, allocation and reports are being built in Phase 1. Only your
          assigned hostel will be visible.
        </Typography>
      </Paper>
    </Box>
  )
}

export default HostelOverview
