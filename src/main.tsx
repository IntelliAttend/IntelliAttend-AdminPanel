import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
// import './config/mockApi'  // disabled — using real API

import { BrowserRouter } from 'react-router-dom'

// QE-001 migration: bearer tokens are memory-only now — purge any legacy
// persisted token (including the old mock-token) on every boot.
localStorage.removeItem('ia_admin_token')

// Clear stale mock session — forces real Firebase login
if (localStorage.getItem('ia_admin_user')?.includes('mock')) {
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
