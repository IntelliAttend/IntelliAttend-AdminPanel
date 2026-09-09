# HOD & Principal Role Enhancement - TODO

## Context

**Project:** IntelliAttend AdminPanel (React + TypeScript + Vite + MUI)
**Roles:** HOD (axis: `hod`, route: `/dashboard/hod`) and Principal (axis: `oversight`, route: `/dashboard/oversight`)
**Server:** `/Users/balaseetharamanjaneyulu/Dev/IntelliAttend/IntelliAttend-Server`
**AdminPanel:** `/Users/balaseetharamanjaneyulu/Dev/IntelliAttend/IntelliAttend-AdminPanel`

### Architecture
- **Frontend:** React 19 + TypeScript + Vite 8 + MUI v7 + Tailwind CSS v4 + Radix UI
- **State:** Zustand (auth) + TanStack React Query v5 (server state)
- **Routing:** react-router-dom v7 with `FeatureLayout requiredAxis`
- **RBAC:** `Can` component + `useCan` hook + `masterSidebarConfig` with `allowedAxes` + `requiredPermissions`
- **Backend:** FastAPI + PostgreSQL + Firebase Auth
- **API Base:** `apiClient` from `@config/apiClient`

### Key Files Reference
| File | Purpose |
|------|---------|
| `src/features/hod/types.ts` | HOD type definitions (8 interfaces) |
| `src/features/hod/hooks/useHod.ts` | HOD API hooks (9 useQuery, 0 useMutation) |
| `src/features/hod/pages/*.tsx` | HOD page components (6 pages) |
| `src/features/principal/types.ts` | Principal type definitions (8 interfaces) |
| `src/features/principal/hooks/usePrincipal.ts` | Principal API hooks (9 useQuery, 0 useMutation) |
| `src/features/principal/pages/*.tsx` | Principal page components (5 pages) |
| `src/shared/layouts/DashboardLayout.tsx` | Sidebar config (masterSidebarConfig) |
| `src/App.tsx` | Route definitions (HOD: lines 451-467, Principal: lines 470-487) |
| `src/hooks/useApi.ts` | Shared admin hooks (useStudents, useFaculty, useAllocations, etc.) |
| `src/pages/Faculty.tsx` | Admin Faculty page (661 lines) - REFERENCE for HOD Faculty CRUD |
| `src/pages/Students.tsx` | Admin Students page (711 lines) - REFERENCE for HOD Students upgrade |
| `src/features/allocation/pages/Allocation.tsx` | Admin Allocation page (454 lines) - REFERENCE for HOD Allocation CRUD |
| `src/features/reports/pages/Reports.tsx` | Admin Reports page (1132 lines) - REFERENCE for Principal Reports |
| `src/features/leaves/pages/LeaveApprovals.tsx` | Shared LeaveApprovals (745 lines) |
| `src/components/StatsCard.tsx` | Reusable stat card component |
| `src/shared/components/ResponsiveDataContainer.tsx` | DataGrid + mobile card responsive wrapper |

### Backend API Endpoints
| Endpoint | Scope | Used By |
|----------|-------|---------|
| `GET /api/v1/hod/profile` | dept | HOD |
| `GET /api/v1/hod/dashboard/stats` | dept | HOD |
| `GET /api/v1/hod/dashboard/attendance-trends` | dept | HOD |
| `GET /api/v1/hod/students` | dept | HOD |
| `GET /api/v1/hod/faculty` | dept | HOD |
| `GET /api/v1/hod/allocations` | dept | HOD |
| `GET /api/v1/hod/sessions` | dept | HOD |
| `GET /api/v1/hod/sessions/active` | dept | HOD |
| `GET /api/v1/hod/timetable` | dept | HOD |
| `GET /api/v1/principal/profile` | inst | Principal |
| `GET /api/v1/principal/dashboard/stats` | inst | Principal |
| `GET /api/v1/principal/dashboard/attendance-trends` | inst | Principal |
| `GET /api/v1/principal/departments` | inst | Principal |
| `GET /api/v1/principal/students` | inst | Principal |
| `GET /api/v1/principal/faculty` | inst | Principal |
| `GET /api/v1/principal/sessions` | inst | Principal |
| `GET /api/v1/principal/sessions/active` | inst | Principal |
| `GET /api/v1/principal/security/events` | inst | Principal |
| `GET /api/v2/admin/reports/daily-summary` | inst | Reports |
| `GET /api/v2/admin/reports/student-details` | inst | Reports |
| `GET /api/v2/admin/reports/attendance-export` | inst | Reports |
| `POST /api/v2/admin/faculty` | inst | Faculty CRUD |
| `DELETE /api/v2/admin/faculty/{id}` | inst | Faculty CRUD |
| `POST /api/v2/admin/allocations` | inst | Allocation CRUD |
| `POST /api/v2/admin/allocations/bulk` | inst | Allocation CRUD |
| `DELETE /api/v2/admin/allocations/{id}` | inst | Allocation CRUD |
| `GET /api/v2/admin/sections` | inst | Reports/Allocations |
| `GET /api/v2/admin/faculty` | inst | Allocation form |
| `GET /api/v2/admin/subjects` | inst | Allocation form |

### Design Tokens (from existing code)
```typescript
const brandTeal = '#0d9488'
const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
```

---

## TODO Items

### PHASE 1: HOD Enhancement (Priority: High)

#### 1.1 HOD Reports Page
- **Status:** PENDING
- **Priority:** Critical
- **Files to create:** `src/features/hod/pages/DepartmentReports.tsx`
- **Files to modify:** `src/App.tsx` (add route), `src/shared/layouts/DashboardLayout.tsx` (add sidebar entry)
- **Backend:** Use existing `/api/v2/admin/reports/*` endpoints (backend scopes by auth token)
- **Reference:** `src/features/reports/pages/Reports.tsx` (1132 lines)
- **Key differences from admin:**
  - Only show sections belonging to HOD's department (filter `sections` by department)
  - Use `useHodProfile()` to get `department_id` for filtering
  - Reuse same DayPicker, date presets, report type selector
  - Reuse same `generateAttendancePdf` utility
  - Reuse same `fetchAndMergeDailySummaries` pattern
- **UI elements:** Date picker (DayPicker), section selector (filtered by dept), student cohort radio, summary/detail toggle, section cards with progress bars, aggregate stats, copy/PDF/download buttons
- **Completion criteria:** HOD can generate attendance reports for their department sections only

#### 1.2 HOD Faculty CRUD
- **Status:** PENDING
- **Priority:** High
- **Files to modify:** `src/features/hod/pages/DepartmentFaculty.tsx` (replace 63-line table with full CRUD)
- **Backend:** Use existing `/api/v2/admin/faculty` endpoints
- **Reference:** `src/pages/Faculty.tsx` (661 lines)
- **Key additions:**
  - "Add Faculty" button + dialog (name, email, phone, employee_id, designation)
  - Delete button per row with confirmation
  - Metric cards (Total, Active, Departments, Professors)
  - Filter dropdowns (Department pre-set to HOD's dept, Status)
  - `ResponsiveDataContainer` with `DataGrid` instead of plain MUI Table
  - Credentials display dialog after creation
  - Snackbar for success/error feedback
- **Completion criteria:** HOD can add and delete faculty in their department

#### 1.3 HOD Allocation CRUD
- **Status:** PENDING
- **Priority:** High
- **Files to modify:** `src/features/hod/pages/DepartmentAllocation.tsx` (replace 52-line table with full CRUD)
- **Backend:** Use existing `/api/v2/admin/allocations` endpoints
- **Reference:** `src/features/allocation/pages/Allocation.tsx` (454 lines)
- **Key additions:**
  - "Add Allocation" button + dialog (faculty, subject, section, semester, year, regulation)
  - "Bulk Allocate" button + dialog (faculty, subject, multi-select sections)
  - Delete/deactivate button per row
  - Filter dropdowns (Semester, Faculty, Section)
  - Refresh button
  - `DataGrid` with sortable columns
  - Snackbar feedback
- **Completion criteria:** HOD can create, bulk create, and delete allocations in their department

#### 1.4 HOD Session Detail Page
- **Status:** PENDING
- **Priority:** High
- **Files to create:** `src/features/hod/pages/DepartmentSessionDetail.tsx`
- **Files to modify:** `src/features/hod/pages/DepartmentSessions.tsx` (add row click navigation), `src/App.tsx` (add route)
- **Backend:** Use existing `/api/v1/sessions/{sessionId}` or `/api/v2/admin/sessions/{sessionId}`
- **Reference:** Admin `SessionDetail` component
- **UI elements:** Session header (course, faculty, section, status), attendance list (students with present/absent), session metadata
- **Completion criteria:** HOD can click into a session and see attendance details

#### 1.5 HOD Student Detail Page
- **Status:** PENDING
- **Priority:** Medium
- **Files to create:** `src/features/hod/pages/DepartmentStudentDetail.tsx`
- **Files to modify:** `src/features/hod/pages/DepartmentStudents.tsx` (add row click), `src/App.tsx` (add route)
- **Backend:** Use existing student detail endpoints
- **UI elements:** Student profile card, attendance history, enrollment info
- **Completion criteria:** HOD can click into a student and see their profile/attendance

#### 1.6 HOD Faculty Detail Page
- **Status:** PENDING
- **Priority:** Medium
- **Files to create:** `src/features/hod/pages/DepartmentFacultyDetail.tsx`
- **Files to modify:** `src/features/hod/pages/DepartmentFaculty.tsx` (add row click), `src/App.tsx` (add route)
- **UI elements:** Faculty profile card, assigned courses, allocation history
- **Completion criteria:** HOD can click into a faculty member and see their details

#### 1.7 HOD Table Upgrades (Pagination + Sorting)
- **Status:** PENDING
- **Priority:** Medium
- **Files to modify:** `src/features/hod/pages/DepartmentStudents.tsx`, `DepartmentFaculty.tsx`, `DepartmentAllocation.tsx`, `DepartmentSessions.tsx`
- **Key changes:**
  - Replace plain MUI `Table` with `DataGrid` from `@mui/x-data-grid`
  - Add server-side pagination (or client-side with `pageSizeOptions`)
  - Add sortable columns
  - Use `ResponsiveDataContainer` for mobile support
- **Completion criteria:** All HOD tables have sorting and pagination

#### 1.8 HOD Classes/Section View
- **Status:** PENDING
- **Priority:** Medium
- **Files to create:** `src/features/hod/pages/DepartmentClasses.tsx`
- **Files to modify:** `src/App.tsx` (add route), `DashboardLayout.tsx` (add sidebar entry)
- **Backend:** Use existing `/api/v2/admin/sections` (filtered by dept)
- **UI elements:** Section cards with student counts, timetable per section, faculty assignments
- **Completion criteria:** HOD can view sections in their department

#### 1.9 HOD Dept-scope SmartBoards
- **Status:** PENDING
- **Priority:** Medium
- **Files to modify:** Potentially `src/features/smartboards/pages/SmartBoards.tsx` or create wrapper
- **Key change:** Filter SmartBoards by department's rooms
- **Completion criteria:** HOD only sees SmartBoards in their department's rooms

#### 1.10 HOD Dept-scope LeaveApprovals
- **Status:** PENDING
- **Priority:** High
- **Files to modify:** `src/features/leaves/pages/LeaveApprovals.tsx` or create HOD-specific wrapper
- **Key change:** Backend should scope by department via auth token; frontend needs to verify department filter works
- **Bug fix:** `facultyDept` is always empty string in adapter (line 64-65)
- **Completion criteria:** HOD only sees leave requests from their department

---

### PHASE 2: Principal Enhancement (Priority: High)

#### 2.1 Principal Full Reports Page
- **Status:** PENDING
- **Priority:** Critical
- **Files to create:** `src/features/principal/pages/InstitutionReports.tsx`
- **Files to modify:** `src/App.tsx` (replace CollegeReports route), `src/shared/layouts/DashboardLayout.tsx` (keep existing sidebar entry)
- **Backend:** Use existing `/api/v2/admin/reports/*` endpoints
- **Reference:** `src/features/reports/pages/Reports.tsx` (1132 lines)
- **Key differences from admin:**
  - Shows ALL sections across ALL departments (no dept filter needed)
  - Same DayPicker, date presets, report type selector
  - Same `generateAttendancePdf` utility
  - Same `fetchAndMergeDailySummaries` pattern
  - Department tabs for filtering (like admin's existing implementation)
- **UI elements:** Date picker, section selector (all depts with dept tabs), student cohort radio, summary/detail toggle, section cards, aggregate stats, copy/PDF/download buttons
- **Completion criteria:** Principal can generate institution-wide attendance reports with full features

#### 2.2 Principal Department Detail Page
- **Status:** PENDING
- **Priority:** High
- **Files to create:** `src/features/principal/pages/DepartmentDetail.tsx`
- **Files to modify:** `src/features/principal/pages/AllDepartments.tsx` (add card click), `src/App.tsx` (add route)
- **Backend:** Use existing department + faculty/student endpoints filtered by dept
- **UI elements:** Department header, stats (students, faculty, attendance), faculty list, student list, timetable
- **Completion criteria:** Principal can click a department card and see department details

#### 2.3 Principal Student Detail Page
- **Status:** PENDING
- **Priority:** High
- **Files to create:** `src/features/principal/pages/CollegeStudentDetail.tsx`
- **Files to modify:** `src/features/principal/pages/AllStudents.tsx` (add row click), `src/App.tsx` (add route)
- **UI elements:** Student profile, attendance history, enrollment info, department/section
- **Completion criteria:** Principal can click into any student and see their profile

#### 2.4 Principal Faculty Detail Page
- **Status:** PENDING
- **Priority:** High
- **Files to create:** `src/features/principal/pages/CollegeFacultyDetail.tsx`
- **Files to modify:** `src/features/principal/pages/AllFaculty.tsx` (add row click), `src/App.tsx` (add route)
- **UI elements:** Faculty profile, assigned courses, allocation history, department
- **Completion criteria:** Principal can click into any faculty and see their details

#### 2.5 Principal Classes/Timetable View
- **Status:** PENDING
- **Priority:** High
- **Files to create:** `src/features/principal/pages/CollegeClasses.tsx`
- **Files to modify:** `src/App.tsx` (add route), `DashboardLayout.tsx` (add sidebar entry)
- **Backend:** Use existing `/api/v2/admin/sections` + `/api/v2/admin/timetable`
- **UI elements:** Section list grouped by department, timetable view, faculty assignments
- **Completion criteria:** Principal can view all classes/sections across institution

#### 2.6 Principal Curriculum View
- **Status:** PENDING
- **Priority:** Medium
- **Files to modify:** `src/App.tsx` (add route), `DashboardLayout.tsx` (add sidebar entry)
- **Component:** Reuse existing `Curriculum` from `src/features/curriculum/pages/Curriculum.tsx`
- **Completion criteria:** Principal has Curriculum in sidebar and can view it

#### 2.7 Principal Allocation View
- **Status:** PENDING
- **Priority:** Medium
- **Files to create:** `src/features/principal/pages/InstitutionAllocation.tsx`
- **Files to modify:** `src/App.tsx` (add route), `DashboardLayout.tsx` (add sidebar entry)
- **Backend:** Use existing `/api/v2/admin/allocations`
- **UI elements:** Allocation table with department filter, faculty filter, section filter
- **Completion criteria:** Principal can view all faculty allocations across institution

#### 2.8 Principal Security Events Page
- **Status:** PENDING
- **Priority:** Medium
- **Files to create:** `src/features/principal/pages/SecurityEvents.tsx`
- **Files to modify:** `src/App.tsx` (add route), `DashboardLayout.tsx` (add sidebar entry)
- **Hook:** Use existing `usePrincipalSecurityEvents` (already defined, currently dead code)
- **UI elements:** Event table with actor, action, resource, timestamp, resolved status
- **Completion criteria:** Principal can view security audit events

#### 2.9 Principal Table Upgrades (Pagination + Sorting)
- **Status:** PENDING
- **Priority:** Medium
- **Files to modify:** `src/features/principal/pages/AllFaculty.tsx`, `AllStudents.tsx`
- **Key changes:**
  - Replace plain MUI `Table` with `DataGrid`
  - Add pagination (currently hardcoded limit=500)
  - Add sortable columns
  - Use `ResponsiveDataContainer`
- **Completion criteria:** All Principal tables have sorting and pagination

---

### PHASE 3: Shared Fixes (Priority: Medium)

#### 3.1 Error States on All Pages
- **Status:** PENDING
- **Priority:** Low
- **Files:** All HOD and Principal page components
- **Key change:** Display `isError`/`error` from React Query hooks in Alert components
- **Completion criteria:** All pages show error states when API calls fail

#### 3.2 HOD Dashboard Per-Section Breakdown
- **Status:** PENDING
- **Priority:** Low
- **Files to modify:** `src/features/hod/pages/HodDashboard.tsx`
- **Key addition:** Section-level attendance mini-chart or list
- **Completion criteria:** HOD dashboard shows per-section attendance breakdown

---

## Progress Log

| Date | Item | Status | Notes |
|------|------|--------|-------|
| | | | |
