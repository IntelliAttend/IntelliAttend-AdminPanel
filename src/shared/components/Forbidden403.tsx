import { Box, Typography, Button } from '@mui/material'
import { ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export const Forbidden403 = () => {
  const navigate = useNavigate()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 2 }}>
      <ShieldAlert size={64} strokeWidth={1.5} />
      <Typography variant="h4" sx={{ fontWeight: 700 }}>403 - Forbidden</Typography>
      <Typography variant="body1" color="text.secondary">
        You don't have permission to access this page.
      </Typography>
      <Button variant="contained" onClick={() => navigate('/')}>Go Home</Button>
    </Box>
  )
}
