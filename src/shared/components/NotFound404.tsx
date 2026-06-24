import { Box, Typography, Button } from '@mui/material'
import { FileSearch } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export const NotFound404 = () => {
  const navigate = useNavigate()
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 2 }}>
      <FileSearch size={64} strokeWidth={1.5} />
      <Typography variant="h4" sx={{ fontWeight: 700 }}>404 - Page Not Found</Typography>
      <Typography variant="body1" color="text.secondary">
        The page you're looking for doesn't exist.
      </Typography>
      <Button variant="contained" onClick={() => navigate('/')}>Go Home</Button>
    </Box>
  )
}
