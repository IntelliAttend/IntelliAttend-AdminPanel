# Product Requirements Document (PRD): IntelliAttend Admin Panel

## 1. Product Overview
**Component:** IntelliAttend Web Admin Panel  
**Objective:** To provide a centralized, secure, and intuitive web dashboard for college administration (HODs) and faculty (Professors) to manage class rosters, monitor real-time attendance, and generate university-compliant reports.  
**Success Metric:** 
*   Reduce administrative reporting time by 80%.
*   Eliminate manual calculation errors for the 75% attendance threshold.
*   Achieve 100% data accuracy for state scholarship (ePass) submissions.

---

## 2. User Roles & Access Control (RBAC)
The panel enforces strict **Data Isolation** through a three-tier hierarchy:

| Role | Scope | Key Capabilities |
| :--- | :--- | :--- |
| **Level 1: Professor** | Assigned subjects/sections only. | Academic planning, class notes, historical trend analytics, subject-specific defaulter tracking. |
| **Level 2: HOD** | Entire Department (e.g., All CSE). | Bulk roster uploads, faculty assignment, 75% defaulter tracking, ePass/JNTUH export. |
| **Level 3: Super Admin** | Global System Access. | HOD account creation, database rule management, system health monitoring, API usage tracking. |

---

## 3. Core MVP Features (Version 1.0)

### A. Authentication & Onboarding
*   **Domain-Restricted SSO:** Integration with Google Workspace. Login restricted exclusively to official domains (e.g., `@mrcet.ac.in`).
*   **Role-Based Routing:** Automated redirection to the specific dashboard (Professor vs. HOD) upon successful JWT verification.

### B. HOD Strategic Workspace
*   **One-Click Roster Import:** Drag-and-drop UI for `.csv` or `.xlsx` files. Automated parsing and batch student profile creation.
*   **Defaulters Analytics Engine:** A master table using **MUI DataGrid** to calculate cumulative attendance. Automatic red-flagging for students < 75%.
*   **ERP/ePass Export Generator:** Reporting module with custom schema filters (Date, Section, Year) for direct compatibility with state fee reimbursement portals.

### C. Professor Academic Command Center (Web)
*   **Dynamic Class Switching:** A master dropdown filter allowing professors to switch between different assigned cohorts (e.g., "2nd Year - Sec A - Data Structures" vs "4th Year - Sec C - Machine Learning").
*   **Class Prep & Private Notes:** Secure module for professors to log lecture notes, mid-term reminders, and syllabus progress, isolated by subject.
*   **Historical Trend Analytics:** **Recharts** integration to visualize attendance patterns over weeks/months for specific subjects.
*   **Targeted Defaulter List:** A focused view of students in the professor's currently selected class who are < 75%, enabling early intervention.
*   **Session Review:** Access to completed session logs for manual verification and adjustment after the class ends.

---

## 4. Technical Specifications
To ensure high performance and zero browser lag during large dataset operations:

*   **Core Framework:** React.js (via **Vite** for optimized build speeds).
*   **Data Grid/Tables:** **MUI DataGrid** (Material-UI) for enterprise-grade sorting, filtering, and pagination.
*   **Data Visualization:** **Recharts** for interactive, responsive department health analytics and historical trends.
*   **State & API Management:** **TanStack Query** (React Query) for intelligent caching and "instant-feel" UI transitions.
*   **Styling:** **Tailwind CSS** for a clean, modern, and consistent design language.

---

## 5. Security & Data Integrity
*   **Zero-Trust Session Control:** The web dashboard is intentionally blocked from starting attendance sessions. Sessions MUST be triggered via the biometric-authenticated **IntelliAttend-Mobile** app.
*   **API Security:** Every request must carry a validated **JWT (JSON Web Token)** issued by the IntelliAttend-Server.
*   **Data Protection:** 
    *   No caching of sensitive student data in `localStorage` or `sessionStorage`.
    *   In-memory state management only for active sessions.
    *   Enforcement of HTTPS for all data in transit.

---

## 6. Implementation Timeline (Phased)
1.  **Phase 1:** Environment setup (Vite + React + Tailwind) & SSO Integration.
2.  **Phase 2:** HOD Roster Management & MUI DataGrid implementation.
3.  **Phase 3:** Live Session Socket integration for Professors.
4.  **Phase 4:** Analytics Engine (Recharts) & Export Module.
