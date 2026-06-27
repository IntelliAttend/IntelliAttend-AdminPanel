# Technical Requirements Document (TRD): IntelliAttend Admin & Server

## 1. System Architecture Overview
The system follows a **decoupled Client-Server architecture**. 
*   **Admin Panel (Client):** A Single Page Application (SPA) for planning and analytics.
*   **Mobile App (Faculty Mode):** The secure "Remote Control" for starting sessions via biometric authentication.
*   **Node.js Server (Backend):** The secure gateway that verifies JWTs and role-based permissions before performing any database operations.
*   **Communication:** All data exchange occurs via JSON over HTTPS, secured by Firebase Auth JWTs.

---

## 2. Technology Stack
| Layer | Technology |
| :--- | :--- |
| **Frontend Framework** | React.js (via Vite) |
| **State & Caching** | TanStack Query (React Query) v5 |
| **UI & Tables** | MUI DataGrid (Enterprise-grade tables) |
| **Styling** | Tailwind CSS |
| **Analytics/Charts** | Recharts |
| **Backend Runtime** | Node.js with Express.js |
| **Database** | PostgreSQL |
| **Authentication** | Firebase Auth (Google Workspace SSO) |
| **Hosting** | Vercel (Frontend) & Google Cloud Run (Backend) |

---

## 3. Database Schema (PostgreSQL Tables)

### Table: `users`
*   `uid` (VARCHAR) - Firebase Auth ID (PRIMARY KEY)
*   `email` (VARCHAR) - Restricted to `@mrcet.ac.in` (UNIQUE)
*   `role` (VARCHAR) - `[student, professor, hod, super_admin]`
*   `name` (VARCHAR)
*   `department` (VARCHAR) - e.g., "CSE"
*   `assigned_classes` (JSONB) - For Professors.
    *   `year`, `section`, `subject`, `subject_code`.

### Table: `faculty_notes`
*   `note_id` (UUID, PRIMARY KEY)
*   `professor_id` (VARCHAR, FK → users.uid)
*   `subject_code` (VARCHAR)
*   `content` (TEXT)
*   `last_updated` (TIMESTAMPTZ)

### Table: `students`
*   `roll_number` (VARCHAR, PRIMARY KEY)
*   `section` (VARCHAR) - e.g., "A", "B"
*   `batch_year` (INTEGER) - e.g., 2024
*   `linked_uid` (VARCHAR, FK → users.uid)

### Table: `sessions` (SmartBoard Sessions)
*   `session_id` (UUID, PRIMARY KEY)
*   `professor_id` (VARCHAR, FK → users.uid)
*   `subject_code` (VARCHAR)
*   `timestamp_start` (TIMESTAMPTZ)
*   `status` (VARCHAR) - `[active, closed]`
*   `trigger_source` (VARCHAR) - MUST be `mobile_biometric`.

### Table: `attendance_logs`
*   `log_id` (UUID, PRIMARY KEY)
*   `session_id` (UUID, FK → sessions.session_id)
*   `student_roll` (VARCHAR, FK → students.roll_number)
*   `timestamp` (TIMESTAMPTZ)
*   `sync_method` (VARCHAR) - `[live, offline_sync, manual_override]`

---

## 4. Core API Endpoints (REST)
All endpoints require a valid JWT in the `Authorization` header.

### A. Authentication
*   `POST /api/auth/verify`
    *   **Payload:** Firebase ID Token.
    *   **Response:** User Profile + Role (Triggers frontend routing).

### B. Mobile Faculty Endpoints (Secure)
*   `POST /api/sessions/start`: **RESTRICTED.** Only accepts requests with a biometric-verified mobile flag. Initializes the SmartBoard session.
*   `POST /api/attendance/override`: Manual marking via the mobile app.

### C. Web Academic Endpoints (Analytical)
*   `GET /api/analytics/historical`: Returns Recharts-compatible data for attendance trends.
*   `GET /api/faculty/notes`: Fetches private notes for professors.
*   `POST /api/faculty/notes`: Updates lecture notes.
*   `GET /api/admin/roster/upload`: (HOD only) Batch CSV processing.
*   `GET /api/analytics/defaulters`: Returns students under the 75% threshold (supports pagination).
*   `GET /api/export/epass`: Generates a downloadable `.xlsx` formatted for state scholarship portals.

---

## 5. Security & Data Isolation
*   **Zero-Trust Session Control:** The web API will reject `POST /api/sessions/start` if the client-type is not identified as the authenticated Mobile App.
*   **Biometric Verification:** The Mobile App sends a cryptographic proof of biometric success along with the session-start request.
*   **Frontend Route Protection:** Private routes in React. Unauthorized roles are redirected to `403 Forbidden`.
*   **Backend Middleware (RBAC):** `checkRole()` middleware enforces data isolation (e.g., a Professor cannot access HOD analytics).
*   **Token Validation:** `firebase-admin` SDK verifies JWT signatures on every request.
*   **No Sensitive Caching:** Sensitive student data is held only in-memory; `localStorage` is used only for non-sensitive UI preferences.

---

## 6. Performance Optimization
*   **Server-Side Pagination:** `GET /api/analytics/defaulters` uses `limit` and `offset` for large datasets.
*   **MUI Lazy Loading:** Frontend renders rows as they enter the viewport.
*   **TanStack Caching:** `staleTime` set to 5 minutes for historical analytics to minimize redundant database reads.
*   **Bundle Optimization:** Tree-shaking enabled via Vite to keep the initial load under 200kb.
