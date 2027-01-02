import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
// import './config/mockApi'  // disabled — using real API

import { BrowserRouter } from 'react-router-dom'
import * as Sentry from '@sentry/react'

(window as Window & { __INTELLIATTEND_SHA__?: string }).__INTELLIATTEND_SHA__ =
  import.meta.env.VITE_GIT_SHA || 'unknown'

// Optional GlitchTip / Sentry error tracking — no-op when DSN is empty.
// Initialised synchronously before render so boot/render errors are captured.
const errorTrackingDsn = import.meta.env.VITE_GLITCHTIP_DSN || import.meta.env.VITE_SENTRY_DSN
if (errorTrackingDsn) {
  // @sentry/react v11 has default PII collection disabled.
  Sentry.init({ dsn: errorTrackingDsn, tracesSampleRate: 0.05 })
}

// Clear stale mock token — forces real Firebase login
if (localStorage.getItem('ia_admin_token') === 'mock-token') {
  localStorage.removeItem('ia_admin_user')
  localStorage.removeItem('ia_admin_role')
  localStorage.removeItem('ia_admin_token')
  localStorage.removeItem('ia_admin_avatar')
  localStorage.removeItem('ia_admin_permissions')
}

// After a Pages deploy an open tab can hold an old entry bundle referencing a
// replaced lazy chunk; reload once from fresh HTML instead of failing to boot.
window.addEventListener('error', (event) => {
  if (!String(event?.message || '').includes('Failed to fetch dynamically imported module')) return
  const key = 'ia.chunkReloadAt'
  const last = Number(sessionStorage.getItem(key) || 0)
  if (Date.now() - last < 10000) return
  sessionStorage.setItem(key, String(Date.now()))
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
