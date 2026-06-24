import { Box, Typography } from '@mui/material'

const Placeholder = ({ title }: { title: string }) => (
  <Box>
    <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>{title}</Typography>
    <Typography variant="body1" color="text.secondary">This feature is under development.</Typography>
  </Box>
)

export const Rankings = () => <Placeholder title="Department Rankings" />
export const ThreatLogs = () => <Placeholder title="Security Threat Logs" />
export const Audits = () => <Placeholder title="Compliance Audits" />
export const Metrics = () => <Placeholder title="Server Metrics" />
export const PoisonPill = () => <Placeholder title="Poison Pill Feed" />
export const Anomalies = () => <Placeholder title="Anomaly Logs" />
export const Quarantine = () => <Placeholder title="Audit Quarantine" />
export const SyncLogs = () => <Placeholder title="Sync Logs" />
