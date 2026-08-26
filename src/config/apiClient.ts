/**
 * IntelliAttend Admin Panel - Axios API Client
 *
 * Single Axios instance that:
 *  - Points to the FastAPI backend (VITE_API_BASE_URL)
 *  - Injects the admin JWT on every request via an interceptor
 *  - Signals session expiry via the auth store (no hard page redirects)
 *
 * WHY no window.location.href redirects:
 *   Hard navigation destroys in-memory Zustand store state. When claims are
 *   wiped, ProtectedRoute re-evaluates with an empty axis and immediately
 *   navigates back to /403 — creating an infinite loop. All navigation is
 *   now handled by React Router or store-driven guard components.
 */
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { auth } from './firebase';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

console.log('[ENV] VITE_API_BASE_URL =', JSON.stringify(import.meta.env.VITE_API_BASE_URL), '→ resolved:', BASE_URL);

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach JWT ────────────────────────────────────────
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor: handle errors globally ───────────────────────────
apiClient.interceptors.response.use(
  (response) => {
    const fullUrl = `${response.config.baseURL ?? ''}${response.config.url ?? ''}`;
    console.log(`[API] ${response.config.method?.toUpperCase()} ${fullUrl} → ${response.status}`, Array.isArray(response.data) ? `array(${response.data.length})` : typeof response.data, response.headers['content-type'] || '');
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';

    // 401 — session expired or token invalid
    // Don't act on auth-check endpoints (they intentionally return 401 for
    // invalid tokens) and don't act if we've already signalled expiry.
    const isAuthCheck = url.includes('/auth/status') || url.includes('/auth/verify');
    if (status === 401 && !isAuthCheck) {
      const store = useAuthStore.getState();
      if (!store.sessionExpired) {
        // Signal expiry via store flag — SessionExpiredGuard reacts to this
        // and shows a modal asking the user to sign in again. We do NOT call
        // window.location.href here, which would destroy React state and cause
        // the 403-loop bug.
        store.setSessionExpired(true);
        store.logout();
        auth.signOut().catch(() => {});
      }
    }

    // 403 — permission denied for THIS specific API call.
    // We intentionally do NOT redirect to /403 globally here. Hard redirects
    // blow away React state and create infinite loops. Instead, 403 errors
    // propagate to React Query's error handling where each component can show
    // a contextual "access denied" message inline.

    return Promise.reject(error);
  },
);

export default apiClient;
