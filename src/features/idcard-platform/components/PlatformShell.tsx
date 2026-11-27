import { AppBar, Box, Button, Container, Toolbar, Typography } from '@mui/material'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

export default function PlatformShell() {
  const navigate = useNavigate()
  const location = useLocation()
  const path = location.pathname
  const section = path.endsWith('/admins')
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

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="static" color="default" elevation={1}>
        <Toolbar sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mr: 2 }}>
            ID Card Platform Governance
          </Typography>
          <Button
            size="small"
            variant={section === 'dashboard' ? 'contained' : 'text'}
            onClick={() => navigate('/platform/id-cards')}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            Dashboard
          </Button>
          <Button
            size="small"
            variant={section === 'templates' ? 'contained' : 'text'}
            onClick={() => navigate('/platform/id-cards/templates')}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            Templates
          </Button>
          <Button
            size="small"
            variant={section === 'features' ? 'contained' : 'text'}
            onClick={() => navigate('/platform/id-cards/features')}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            Features
          </Button>
          <Button
            size="small"
            variant={section === 'qr' ? 'contained' : 'text'}
            onClick={() => navigate('/platform/id-cards/qr')}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            QR Standards
          </Button>
          <Button
            size="small"
            variant={section === 'workflows' ? 'contained' : 'text'}
            onClick={() => navigate('/platform/id-cards/workflows')}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            Workflows
          </Button>
          <Button
            size="small"
            variant={section === 'admins' ? 'contained' : 'text'}
            onClick={() => navigate('/platform/id-cards/admins')}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            Platform Admins
          </Button>
          <Box sx={{ flexGrow: 1 }} />
          <Button
            size="small"
            onClick={() => navigate('/')}
            sx={{ textTransform: 'none', borderRadius: 2, color: 'text.secondary' }}
          >
            Back to console
          </Button>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Outlet />
      </Container>
      <Box sx={{ py: 2, textAlign: 'center', color: 'text.secondary', fontSize: '0.72rem' }}>
        Platform governance never shows institution card, student or RFID records.
      </Box>
    </Box>
  )
}
