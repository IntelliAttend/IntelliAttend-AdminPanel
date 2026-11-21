import React from 'react'
import { Box, Chip, Paper, Typography } from '@mui/material'
import { useAuthStore } from '@store/authStore'

const StoreOverview: React.FC = () => {
  const stockLocationId = useAuthStore((state) => state.stockLocationId)
  const persona = useAuthStore((state) => state.persona)

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Store / inventory</Typography>
        <Chip size="small" label={persona || 'store_keeper'} color="primary" />
      </Box>
      <Paper sx={{ p: 3, maxWidth: 720 }}>
        <Typography variant="body1" sx={{ mb: 1.5 }}>
          You are scoped to stock location <strong>{stockLocationId || 'not yet assigned'}</strong>.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Item masters, stock movements, indents and planning are coming after the hostel module.
          Only your assigned location will be visible.
        </Typography>
      </Paper>
    </Box>
  )
}

export default StoreOverview
