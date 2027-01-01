import { Box, CircularProgress, Typography } from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import UsersTab from '../components/UsersTab'

export default function AccessUsersPage() {
  const { data: me, isLoading } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''
  if (isLoading) return <Box p={3}><CircularProgress size={24} /></Box>
  return (
    <Box p={3}>
      <Typography variant="h5" gutterBottom>Users & Assignments</Typography>
      <UsersTab institutionId={institutionId} />
    </Box>
  )
}
