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
import { getIdToken } from '@firebase/auth';
import { useAuthStore } from '../store/authStore';
import { auth } from './firebase';
import { getActiveScope } from './scope';

// ── Fail fast: VITE_API_BASE_URL MUST be set at build time ────────────────
// In CI/CD, secrets are written to .env.production before `npm run build`.
// If the env var is missing or empty, the panel cannot function — every API
// call would hit the SPA's own domain and silently return index.html.
// This assertion catches misconfigured deploys at build time, not runtime.
const RAW_URL = import.meta.env.VITE_API_BASE_URL;
// In dev mode with Vite proxy, BASE_URL can be empty — requests go through
// the proxy defined in vite.config.ts which forwards /api to the real backend.
const BASE_URL = RAW_URL && RAW_URL.trim() !== '' ? RAW_URL.trim().replace(/\/$/, '') : '';
export const API_BASE_URL = BASE_URL;
export const API_BASE_CONFIGURED = API_BASE_URL.length > 0;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000,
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
  const scope = getActiveScope();
  if (scope) {
    config.headers['X-Org-Unit'] = scope;
  }
  return config;
});

// ── Single-flight token refresh (QE-017) ───────────────────────────────────
// Concurrent 401s share one forced Firebase refresh instead of stampeding
// getIdToken(true) and logging the user out mid-task on a refreshable token.
let refreshInFlight: Promise<string | null> | null = null;
function refreshTokenOnce(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        if (!auth.currentUser) return null;
        const fresh = await getIdToken(auth.currentUser, true);
        useAuthStore.getState().setToken(fresh); // memory-only (QE-001)
        return fresh;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

// ── Response interceptor: handle errors globally ───────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const config = error.config as (typeof error.config & { _retriedOnce?: boolean }) | undefined;

    // 401 — session expired or token invalid
    // Don't act on auth-check endpoints (they intentionally return 401 for
    // invalid tokens) and don't act if we've already signalled expiry.
    const isAuthCheck = url.includes('/auth/status') || url.includes('/auth/verify');
    if (status === 401 && !isAuthCheck && config && !config._retriedOnce) {
      // First try ONE forced refresh + retry of the original request. A 401
      // means the request was rejected before processing, so replaying it
      // once with the fresh token cannot double-apply a mutation.
      const fresh = await refreshTokenOnce();
      if (fresh) {
        config._retriedOnce = true;
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${fresh}`;
        return apiClient(config);
      }
    }
    if (status === 401 && !isAuthCheck) {
      const store = useAuthStore.getState();
      if (!store.sessionExpired) {
        // Signal expiry via store flag — SessionExpiredGuard reacts to this
        // and shows a modal asking the user to sign in again. We DO NOT call
        // window.location.href here, which would destroy React state and cause
        // the 403-loop bug.
        // logout() resets the store (including sessionExpired), so flag the
        // expiry AFTER it: SessionExpiredGuard must still see the reason.
        store.logout();
        store.setSessionExpired(true);
        auth.signOut().catch(() => {});
      }
    }

    // 403 — permission denied for THIS specific API call.
    // We intentionally do NOT redirect to /403 globally here. Hard redirects
    // blow away React state and create infinite loops. Instead, 403 errors
    // propagate to React Query's error handling where each component can show
    // a contextual "access denied" message inline.

    // Development diagnostics only. Never log headers, tokens, cookies or
    // request bodies — the URL, status and error code are enough to debug a
    // CORS/base-URL/auth failure.
    if (import.meta.env.DEV) {
      console.warn('[api] request failed', {
        method: error.config?.method?.toUpperCase(),
        url: `${API_BASE_URL}${url}`,
        status,
        code: error.code,
        message: error.message,
      });
    }

    return Promise.reject(error);
  },
);

export default apiClient;
