import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import './config/mockApi'

import { BrowserRouter } from 'react-router-dom'

if (!localStorage.getItem('ia_admin_user')) {
  localStorage.setItem('ia_admin_user', JSON.stringify({ uid: 'mock-user', email: 'admin@test.com' }));
  localStorage.setItem('ia_admin_role', 'admin');
  localStorage.setItem('ia_admin_token', 'mock-token');
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
