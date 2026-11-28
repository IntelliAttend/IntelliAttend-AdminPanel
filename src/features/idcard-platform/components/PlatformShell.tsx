import { AppBar, Box, Button, Container, Tab, Tabs, Toolbar, Typography, alpha, useTheme } from '@mui/material'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'

const PLATFORM_TABS = [
  { value: 'dashboard', label: 'Dashboard', path: '/platform/id-cards' },
  { value: 'templates', label: 'Templates', path: '/platform/id-cards/templates' },
  { value: 'features', label: 'Features', path: '/platform/id-cards/features' },
  { value: 'qr', label: 'QR Standards', path: '/platform/id-cards/qr' },
  { value: 'workflows', label: 'Workflows', path: '/platform/id-cards/workflows' },
  { value: 'admins', label: 'Platform Admins', path: '/platform/id-cards/admins' },
  { value: 'user-access', label: 'User Access', path: '/platform/id-cards/user-access' },
  { value: 'operations', label: 'Operations', path: '/platform/operations' },
] as const

export default function PlatformShell() {
  const theme = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const path = location.pathname
  const brandTeal = '#0d9488'

  const section = path.endsWith('/user-access')
    ? 'user-access'
    : path.endsWith('/admins')
      ? 'admins'
    : path.endsWith('/templates')
      ? 'templates'
      : path.endsWith('/features')
        ? 'features'
        : path.endsWith('/qr')
          ? 'qr'
          : path.endsWith('/workflows')
            ? 'workflows'
            : 'dashboard'
  const value = path.startsWith('/platform/operations') ? 'operations' : section

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          bgcolor: alpha(theme.palette.background.paper, 0.88),
          backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 3 }, gap: 2, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexShrink: 0 }}>
            <Box sx={{
              width: 32, height: 32, borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center',
              bgcolor: alpha(brandTeal, 0.12), color: brandTeal,
            }}>
              <ShieldCheck size={18} />
            </Box>
            <Typography noWrap sx={{ color: 'text.primary', fontWeight: 700, fontSize: { xs: '0.9rem', sm: '1rem' } }}>
              ID Card Platform Governance
            </Typography>
          </Box>

          <Tabs
            value={value}
            onChange={(_event, next: string) => {
              const tab = PLATFORM_TABS.find((item) => item.value === next)
              if (tab) navigate(tab.path)
            }}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 40,
              '& .MuiTab-root': {
                textTransform: 'none', fontWeight: 500, fontSize: '0.82rem', minHeight: 40,
                py: 0.5, color: 'text.secondary',
                '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 },
              },
              '& .MuiTabs-indicator': { height: 2, bgcolor: brandTeal },
            }}
          >
            {PLATFORM_TABS.map((item) => <Tab key={item.value} value={item.value} label={item.label} />)}
          </Tabs>

          <Box sx={{ flexGrow: 1 }} />
          <Button
            size="small"
            onClick={() => navigate('/')}
            sx={{ textTransform: 'none', borderRadius: 2, color: 'text.secondary', flexShrink: 0 }}
          >
            Back to console
          </Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="xl" sx={{ py: 4, px: { xs: 2, sm: 3 } }}>
        <Outlet />
      </Container>
      <Box sx={{ py: 2, textAlign: 'center', color: 'text.secondary', fontSize: '0.72rem' }}>
        Platform governance never shows institution card, student or RFID records.
      </Box>
    </Box>
  )
}
