import { Box, CircularProgress, Typography } from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import AuditLogTab from '../components/AuditLogTab'

export default function AccessAuditPage() {
  const { data: me, isLoading } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''
  if (isLoading) return <Box p={3}><CircularProgress size={24} /></Box>
  return (
    <Box p={3}>
      <Typography variant="h5" gutterBottom>Audit Log</Typography>
      <AuditLogTab institutionId={institutionId} />
    </Box>
  )
}
