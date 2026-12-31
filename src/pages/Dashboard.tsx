/** Phase 1 composable dashboard — permission-driven, single shared renderer. */
import { useEffect, useState } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { motion } from 'framer-motion'
import { useAuthStore } from '../store/authStore'
import IntelligentDashboard from '@features/dashboard/components/IntelligentDashboard'
import { useAnalyticsTokens } from '@features/dashboard/components/analytics/tokens'

const getGreeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const Dashboard: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const tokens = useAnalyticsTokens()
  const [clock, setClock] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])

  return (
    <Box component={motion.div} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }} sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3, bgcolor: tokens.canvas, minHeight: '100%' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={1}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            {getGreeting()}, {user?.displayName || user?.email?.split('@')[0] || 'Admin'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {clock.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </Typography>
        </Box>
        <Typography sx={{ fontSize: { xs: '1.75rem', sm: '2.5rem' }, fontWeight: 700, color: 'primary.main', letterSpacing: '-0.03em' }}>
          {clock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
        </Typography>
      </Stack>
      <IntelligentDashboard />
    </Box>
  )
}

export default Dashboard
