# Technical Documentation: IntelliAttend Serverless Standard v5.0

This document provides a comprehensive technical overview of the transition from a Python-FastAPI backend to a **purely serverless, real-time Firebase architecture**.

## 1. Architectural Vision
The Admin Panel has been transformed from a traditional Client-Server model to a **Reactive Cloud Architecture**.

| Feature | Legacy Architecture (Python) | New Serverless Standard (Firebase) |
| :--- | :--- | :--- |
| **Data Fetching** | REST API Poll (`GET /admin/stats`) | Real-time Listeners (`onSnapshot`) |
| **Authentication** | Custom JWT + PyJWT | Firebase Identity Platform (Hardware-agnostic) |
| **Latency** | ~500ms - 2s (Network hop) | **Near-Zero** (Websocket stream) |
| **Offline** | Blocked | Fully functional via **IndexedDB Cache** |

## 2. Authentication & Security Engine

### Document-Based RBAC
We moved away from opaque backend-verified sessions. Authentication is now handled through a two-step "Trust Handshake":
1.  **Identity Verification**: Firebase Auth verifies the user's Google/Institutional credentials.
2.  **Role Restoration**: `App.tsx` performs an immediate lookup in the `users` collection using the `email` as the Document ID. This ensures the **least privilege principle**.

### Database Security
Security is implemented via PostgreSQL row-level security and application-level RBAC:
```
# PostgreSQL RLS policies
function isAdmin() {
  return isAuthenticated() && 
         get(/databases/$(database)/documents/users/$(request.auth.token.email.lower())).data.role in ['admin', 'super_admin'];
}

match /student_attendance/{id} {
  allow read: if isAdmin();
}
```

## 3. Real-Time Data Fabric (`useRealTimeData.ts`)
Data access is abstracted through the repository pattern, keeping UI components decoupled from the database.

### Available Hooks:
- **`useRealTimeDashboardStats`**: Calculates institutional metrics (Total Students, % Attendance, Defaulters) on the fly as data changes.
- **`useRealTimeStudents`**: Streams the entire student registry.
- **`useRealTimeSessions`**: Monitors `ActiveSessions` and calculates live progress bars for each ongoing class.

## 4. UI/UX Hardening
- **Error Boundaries**: A global `ErrorBoundary` in `App.tsx` prevents the "White Screen of Death" by catching and reporting component-level crashes.
- **Gated Listeners**: All real-time streams are gated behind a role-check to prevent permission-error spam before the login process is complete.
- **Micro-Animations**: Real-time chips (e.g., "Live Feed") pulse to signify active connectivity.

## 5. Operational Settings
A new **Settings** module allows administrators to configure:
- **Geofence Radius**: (meters) for hardware verification.
- **Trust Threshold**: Minimum student trust score for auto-marking.
- **Bulk Onboarding**: CSV export/import hooks for registry management.

---

*This migration ensures IntelliAttend is now a high-performance, maintenance-free, and enterprise-ready administrative tool.*
