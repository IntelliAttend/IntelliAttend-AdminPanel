import { Box, Typography, Card, Avatar, Chip } from '@mui/material'
import { useAuthStore } from '@features/auth/store/authStore'

const Profile = () => {
  const { user, role } = useAuthStore()
  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>My Profile</Typography>
      <Card sx={{ p: 4, maxWidth: 600 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, mb: 3 }}>
          <Avatar sx={{ width: 64, height: 64, bgcolor: 'primary.main', fontSize: 28 }}>
            {user?.email?.[0]?.toUpperCase()}
          </Avatar>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>{user?.displayName || 'User'}</Typography>
            <Typography variant="body2" color="text.secondary">{user?.email}</Typography>
            {role && <Chip label={role} size="small" color="primary" variant="outlined" sx={{ mt: 1 }} />}
          </Box>
        </Box>
      </Card>
    </Box>
  )
}

export default Profile
