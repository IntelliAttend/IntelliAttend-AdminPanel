import { Box, Button, Stack, Typography } from '@mui/material'
import { useNavigate } from 'react-router-dom'

export default function AccessHub() {
  const navigate = useNavigate()
  const items = [
    { label: 'Roles', path: '/dashboard/access/roles' },
    { label: 'Users & Assignments', path: '/dashboard/access/users' },
    { label: 'Effective Access', path: '/dashboard/access/effective' },
    { label: 'Audit Log', path: '/dashboard/access/audit' },
  ]
  return (
    <Box p={3}>
      <Typography variant="h5" gutterBottom>Access Console</Typography>
      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
        {items.map((it) => (
          <Button key={it.path} variant="contained" onClick={() => navigate(it.path)}>
            {it.label}
          </Button>
        ))}
      </Stack>
    </Box>
  )
}
