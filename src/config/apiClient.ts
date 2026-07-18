/**
 * IntelliAttend Admin Panel - Axios API Client
 *
 * Single Axios instance that:
 *  - Points to the FastAPI backend (VITE_API_BASE_URL)
 *  - Injects the admin JWT on every request via an interceptor
 *  - Redirects to /login on 401
 */
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { auth } from './firebase';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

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

// ── Response interceptor: handle 401 globally ──────────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    // Don't logout on auth/status calls (they return 401 for invalid tokens)
    const isAuthCheck = url.includes('/auth/status') || url.includes('/auth/verify');
    if (error.response?.status === 401 && !isAuthCheck) {
      useAuthStore.getState().logout();
      auth.signOut().catch(() => {}).then(() => {
        window.location.href = '/login';
      });
    } else if (error.response?.status === 403) {
      window.location.href = '/403';
    }
    return Promise.reject(error);
  }
);

export default apiClient;

