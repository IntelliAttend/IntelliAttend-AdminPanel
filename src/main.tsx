import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
// import './config/mockApi'  // disabled — using real API

import { BrowserRouter } from 'react-router-dom'

(window as Window & { __INTELLIATTEND_SHA__?: string }).__INTELLIATTEND_SHA__ =
  import.meta.env.VITE_GIT_SHA || 'unknown'

// Optional GlitchTip / Sentry error tracking — strictly lazy, no-op when DSN is empty.
const errorTrackingDsn = import.meta.env.VITE_GLITCHTIP_DSN || import.meta.env.VITE_SENTRY_DSN
if (errorTrackingDsn) {
  import('@sentry/react').then((Sentry) => {
    // @sentry/react v11 has default PII collection disabled.
    Sentry.init({ dsn: errorTrackingDsn, tracesSampleRate: 0.05 })
  })
}

// Clear stale mock token — forces real Firebase login
if (localStorage.getItem('ia_admin_token') === 'mock-token') {
  localStorage.removeItem('ia_admin_user')
  localStorage.removeItem('ia_admin_role')
  localStorage.removeItem('ia_admin_token')
  localStorage.removeItem('ia_admin_avatar')
  localStorage.removeItem('ia_admin_permissions')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
