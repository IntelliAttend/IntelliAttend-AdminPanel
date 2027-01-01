import { Box, CircularProgress, Typography } from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import EffectiveAccessTab from '../components/EffectiveAccessTab'

export default function AccessEffectivePage() {
  const { data: me, isLoading } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''
  if (isLoading) return <Box p={3}><CircularProgress size={24} /></Box>
  return (
    <Box p={3}>
      <Typography variant="h5" gutterBottom>Effective Access</Typography>
      <EffectiveAccessTab institutionId={institutionId} />
    </Box>
  )
}
