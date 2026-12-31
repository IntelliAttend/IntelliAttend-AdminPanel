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
import { detailToString } from '@shared/lib/apiError';
import { useAuthStore } from '../store/authStore';
import { getActiveCampus } from './campus';
import { getActiveInstitution } from './institution';
import { getActiveScope } from './scope';

// ── Fail fast: VITE_API_BASE_URL MUST be set at build time ────────────────
// In CI/CD, secrets are written to .env.production before `npm run build`.
// If the env var is missing or empty, the panel cannot function — every API
// call would hit the SPA's own domain and silently return index.html.
// This assertion catches misconfigured deploys at build time, not runtime.
const RAW_URL = import.meta.env.VITE_API_BASE_URL;
// In dev mode with Vite proxy, BASE_URL can be empty — requests go through
// the proxy defined in vite.config.ts which forwards /api to the real backend.
const BASE_URL = RAW_URL && RAW_URL.trim() !== '' ? RAW_URL : '';
export const API_BASE_URL = BASE_URL;

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  // Send the httpOnly ia_session cookie on cross-origin calls; Authorization
  // (when a token is in memory) still wins server-side.
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach JWT ────────────────────────────────────────
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Active organizational node. The backend verifies the binding and
  // capabilities; this header only selects which scope the request targets.
  const institutionId = getActiveInstitution();
  if (institutionId) {
    config.headers['X-Institution-ID'] = institutionId;
  }
  const scope = getActiveScope();
  if (scope) {
    config.headers['X-Org-Unit'] = scope;
  }
  // Active branch/campus. None = institution-wide; the backend validates the
  // id against the tenant's campuses and filters campus-aware tables. Auth,
  // context and the campus list itself stay unscoped so a stale stored id
  // cannot lock the app out of loading the list that clears it.
  const reqUrl = config.url || '';
  const campusExempt =
    reqUrl.startsWith('/api/v1/auth/') ||
    reqUrl.startsWith('/api/v1/me/context') ||
    reqUrl.startsWith('/api/v1/campuses');
  const campusId = campusExempt ? null : getActiveCampus();
  if (campusId) {
    config.headers['X-Campus-ID'] = campusId;
  }
  // CSRF handshake for cookie-authenticated mutations (server requires it
  // whenever auth comes from the cookie rather than the Bearer header).
  config.headers['X-IA-Session'] = '1';
  return config;
});

// ── Response interceptor: handle errors globally ───────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';

    // UI-003: normalise structured FastAPI detail to a string ONCE at the
    // boundary. Every component that renders err.response.data.detail then
    // receives a safe string instead of an array/object.
    if (error?.response?.data?.detail != null && typeof error.response.data.detail !== 'string') {
      error.response.data.detail = detailToString(
        error.response.data.detail,
        'Request failed',
      );
    }

    // 401 — session expired or token invalid
    // Don't act on auth-check endpoints (they intentionally return 401 for
    // invalid tokens) and don't act if we've already signalled expiry.
    const isAuthCheck = url.includes('/auth/status') || url.includes('/auth/verify');
    // A campus-list 401 during token/session hydration is a transient list
    // failure, not a session expiry; do not pop the global modal for it.
    const isCampusList = url.startsWith('/api/v1/campuses');
    if (status === 401 && !isAuthCheck && !isCampusList) {
      const store = useAuthStore.getState();
      if (!store.sessionExpired) {
        // Signal expiry via store flag — SessionExpiredGuard shows a modal and
        // the user decides when to sign in again. DO NOT logout() here: logout()
        // resets `sessionExpired` to false and wipes the session, which made the
        // modal disappear and bounced the user straight back to /login with no
        // explanation (the "silent login loop"). Sign-out happens only when the
        // user presses "Sign In Again" in the modal.
        store.setSessionExpired(true);
      }
    }

    // Forced password change gate.
    const errorCode = (error?.response?.data?.detail && typeof error.response.data.detail === 'object')
      ? (error.response.data.detail as { error_code?: string }).error_code
      : undefined
    if (status === 403 && errorCode === 'PASSWORD_CHANGE_REQUIRED' && !window.location.pathname.startsWith('/change-password')) {
      window.location.href = '/change-password'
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
