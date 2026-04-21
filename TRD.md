# Technical Requirements Document (TRD): IntelliAttend Admin & Server

## 1. System Architecture Overview
The system follows a **decoupled Client-Server architecture**. 
*   **Admin Panel (Client):** A Single Page Application (SPA) for planning and analytics.
*   **Mobile App (Faculty Mode):** The secure "Remote Control" for starting sessions via biometric authentication.
*   **Node.js Server (Backend):** The secure gateway that verifies JWTs and role-based permissions before performing any Firestore operations.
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
| **Database** | Firebase Cloud Firestore (NoSQL) |
| **Authentication** | Firebase Auth (Google Workspace SSO) |
| **Hosting** | Vercel (Frontend) & Google Cloud Run (Backend) |

---

## 3. Database Schema (Firestore Collections)
To ensure high-speed queries for HOD dashboards, the NoSQL structure is optimized for read-heavy operations:

### Collection: `users`
*   `uid` (String) - Firebase Auth ID
*   `email` (String) - Restricted to `@mrcet.ac.in`
*   `role` (String) - `[student, professor, hod, super_admin]`
*   `name` (String)
*   `department` (String) - e.g., "CSE"
*   `assigned_classes` (Array of Objects) - For Professors.
    *   `year`, `section`, `subject`, `subject_code`.

### Collection: `faculty_notes` (New)
*   `note_id` (String)
*   `professor_id` (String)
*   `subject_code` (String)
*   `content` (String)
*   `last_updated` (Timestamp)

### Collection: `students`
*   `roll_number` (String) - Primary identifier
*   `section` (String) - e.g., "A", "B"
*   `batch_year` (Number) - e.g., 2024
*   `linked_uid` (String) - Reference to `users` collection

### Collection: `sessions` (SmartBoard Sessions)
*   `session_id` (String)
*   `professor_id` (String)
*   `subject_code` (String)
*   `timestamp_start` (Timestamp)
*   `status` (String) - `[active, closed]`
*   `trigger_source` (String) - MUST be `mobile_biometric`.

### Collection: `attendance_logs`
*   `log_id` (String)
*   `session_id` (String)
*   `student_roll` (String)
*   `timestamp` (Timestamp)
*   `sync_method` (String) - `[live, offline_sync, manual_override]`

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
*   **TanStack Caching:** `staleTime` set to 5 minutes for historical analytics to minimize redundant Firestore reads.
*   **Bundle Optimization:** Tree-shaking enabled via Vite to keep the initial load under 200kb.
