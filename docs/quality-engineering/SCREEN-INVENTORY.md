# Screen & Interaction Inventory

**Totals:** 292 active `<Route>` elements (18 top-level + 273 nested + catch-all) · 171 page files · 42 feature slices · 4 commented-out skeleton routes (inactive). All routing declared in `src/App.tsx:639-1011`. `FeatureLayout` = `ErrorBoundary > ProtectedRoute > DashboardLayout`; layout mounts once, only `<Outlet>` swaps. Unless noted, pages use React Query hooks in the feature's `hooks/` + shared `apiClient`.

State legend: **L**oading / **E**mpty / **Err**or states as coded. Most pages: MUI `CircularProgress`/skeleton (L), "No …" text or empty grid (E), Snackbar/Alert with backend `detail` (Err) — per-module helpers, inconsistent (API-AUDIT §4). Offline: **none anywhere** (no SW, no queue). Permission: axis parent + capability gate (client-side only — backend verification required).

## 1. Top-level (unguarded / utility)

| ID | Route | Component / file | Purpose & notes |
|---|---|---|---|
| SCR-001 | `/login` | `src/pages/Login.tsx` (via `features/auth/pages/Login.tsx:1` re-export) | Email/password login, password-reset email, axis redirect. **Dev bypass when Firebase key contains `dummy`** (QE-003). No MFA. |
| SCR-002 | `/student-expenses/login` | `features/student-expenses-portal/.../StudentExpensesLogin.tsx` | Portal login; writes same `ia_admin_*` keys directly. |
| SCR-003 | `/403`, `/404`, `*→/404` | `Forbidden403`, `NotFound404` (shared) | Static pages. |
| SCR-004 | `/` | `RootRedirector` (`App.tsx`) | Axis-based home dispatch after auth. |
| SCR-005 | `/pageflip-demo` | `src/pages/PageFlipDemo.tsx` | **Unguarded demo route shipped in prod routing**; pulls `page-flip`+`framer-motion` into bundle graph (QE-009). |

## 2. `/dashboard/academic` — 51 children (guard: axis `academic`)

`index` Dashboard · `access` (role assignments) · `admissions` · `fees` · `exams` · `transfers` · `progression` · `academics` · `discipline` · `messaging` · `transport` · `integrations` (webhooks/API-keys — one-time secrets) · `report-catalog` · `students`, `students/:studentId` · `faculty`, `faculty/:facultyId` · `classes`, `classes/:sectionId` · `timetable` (drag-and-drop grids — keyboard risk QE-014) · `calendar` · `exam-sessions`, `exam-series` · `authority-documents` · `scheduled-actions` · `planning-grids`, `slot-definitions` · `sessions`, `sessions/:sessionId` · `attendance` · `settings`, `profile` · `notifications{,/create,/preferences}` · `smartboards{,/:boardId,/notify,/emergency,/media-push,/download}` (only lazy island: 4 sub-views, defeated by static re-import) · `updates` (`.exe` board firmware upload — QE-012) · `resources`, `storage` · `rooms`, `boards` · `curriculum` · `allocation` · `reports` · `leave` · `role-assignments`.

API deps: legacy `useApi.ts` (`/api/v2/admin/*`, ~90 calls), academics/admissions/discipline/exams/exits/progression/fees/reporting hooks (v1). Interactions: CRUD dialogs (193 `<Dialog>` app-wide, none labelled — QE-013), DataGrids with client paging, timetable DnD, PDF/Excel generation (jsPDF/ExcelJS in main chunk).

## 3. `/dashboard/infrastructure` — 44 children (guard: axis `infra`)

`index` (super_admin → platform console, else infra dashboard) · `access` · `platform{,/setup,/storage,/legacy{,/institutions{,/:id},/onboard,/catalog,/audit}}` · students/faculty/classes(+`:id`) · timetable · calendar · exam-sessions/series · authority-documents · scheduled-actions · planning-grids · slot-definitions · sessions(+`:sessionId`) · `security` · settings/profile · notifications{,/create,/preferences} · smartboards{,/:boardId,/notify,/emergency,/media-push} · updates · resources · storage · rooms · boards · allocation.

API deps: platform module (`/api/v1/platform/*` ~80 templates, client-supplied `institution_id` — QE-007), legacy admin core. Embedded (not directly routed): `GroupsTokensScreen`, `OrgStructureScreen`, `PlanEditorScreen`, `RolesScreen` inside `PlatformConsole`.

## 4. `/dashboard/accounts` — 31 children (guard: axes `[accounts, academic]` + `accounts.view`) ★ audited live

`index` Accounts Dashboard (live-verified 2026-12-17: KPIs, cash/bank, recent-voucher table, monthly cashflow, pending actions; loads via `GET /api/v1/accounts/dashboard`) · `chart` (chart of accounts) · `settings/chart` · `vouchers{,/manage,/entry,/new,/:id,/:id/edit}` (create/approve/post/cancel; PDF/Excel export; one `window.open` without noopener at `VoucherDetail.tsx:150`) · `ledger` (report/print/export) · `vehicles`, `vehicle-expenses{,entry}`, `vehicles/expenses` · `fuel{,/entry,/manage,/masters,/report}`, `fuel-entry`, `fuel-management/{manage-fuel,/masters,/fuel-report}` (aliases) · `cheques{,/to-be-cleared,/sent-for-clearance}`, `cheque-management/{to-be-cleared,sent-for-clearance}` · `reports` · `settings` · `audit`.

API deps: typed module `features/accounts/api.ts` (~95 templates under `/api/v1/accounts`). This is the user-supplied entry URL. **No mutations were performed during audit.**

## 5. `/dashboard/stores` — 21 children (guard: `[accounts, academic]` + `stores.view`) — new/untracked slice

`index` · `purchases{,/entry,/returns,/returns/entry}` · `sales{,/entry,/returns,/returns/entry}` · `outward{,/entry}` · `inwards` · `stock` · `low-stock` · `adjustments{,/entry}` · `transfers` · `categories` · `items` · `reports` · `management-reports`. Components: `PurchasePages`×4, `SalePages`×4, `StockPages`×7, `InwardOutwardPages`×3, `StoresReports`×2 (multi-export files). API: `features/stores/api.ts` (~35 templates, `/api/v1/stores`). `idempotency_key` sent as **body field** in student-expenses module (not header) — see API-AUDIT.

## 6. `/dashboard/student-expenses` — 13 children + portal `/student-expenses` — 19 children

Dashboard axis (guard `[accounts, academic]` + `student-expenses.view`): `index` · `students` · `deposits` · `cafeteria{,/entry}` · `hostel-expenses{,/entry}` · `mess-expenses{,/entry}` · `paybacks` · `mess-attendance` · `categories` · `reports` (`ExpensePages`×6).
Portal (separate guard, `student_expenses_admin|super_admin|student-expenses.view`): `index`+`dashboard` (PortalDashboard) · `students` · `deposit-entry`, `deposit-receipts` · `cafeteria-{entry,view}` · `hostel-{entry,view}` · `mess-{entry,view}` · `mess-attendance`, `mess-attendance-automatic` · `payback-{entry,view}` · `reports`, `monthly-reports`, `mess-attendance-reports` · `users` (nav hidden unless super_admin/admin/principal). Receipt PDFs are server-generated blobs (`receipt-pdf` endpoints) — download authorisation is backend's job (QE-007).

## 7. `/dashboard/hostel` — 8 (axis `hostel`); `/dashboard/kitchen` — 11 (axes `[kitchen, academic]` + `kitchen.view`)

Hostel: `index, masters, joining, attendance, guests, plans, availability, allocations` — generic `EntityManager` CRUD (`POST/PUT/DELETE /api/v1/hostel${path}`), plan-image upload (claimed 2 MB limit, **not enforced client-side**, QE-012), attendance marking/bulk.
Kitchen: `index, masters, members, menus, recipes, planning, stock, purchases, operations, reports, snacks` — same generic-write pattern (~70 templates), purchase-plan approve/reject, meal-plan generate/lock, recipe publish. Kitchen has the most complete error helper (`apiErrorMessage.ts`, status-mapped).

## 8. Self-service & oversight axes

| Axis | Children | Highlights |
|---|---|---|
| `/dashboard/faculty` (18) | index, access, students(+`:studentId`), attendance(+`absentees`, `attendance/:courseId/:sectionId`), sessions(+`:sessionId`), reports, timetable, curriculum, resources, notifications, leave, support, settings, profile | Session start/OTP/terminate (`/api/v1/faculty/*`, `/api/v1/session/*`); 3 s state-gated polling; resource upload (accept-only validation) |
| `/dashboard/student` (10) | index, access, timetable, attendance, resources, curriculum, leave, notifications, progress, settings | Read-mostly; presigned-URL resource previews |
| `/dashboard/hod` (21) | index, access, students/faculty(+`:id`), allocation, sessions(+`:sessionId`), timetable, calendar, curriculum, leave, notifications{,/create,/preferences}, reports, smartboards{,/:boardId}, settings, profile | Department-scoped lists; client-chosen institution slug `'mrcet'` in allocation payloads (QE-007) |
| `/dashboard/oversight` (26) | index, access, departments(+`:deptId`), faculty/students(+`:id`), sessions(+`:sessionId`), reports, leave, smartboards{,/:boardId,/emergency}, notifications{…}, classes(+`:sectionId`), calendar, curriculum, allocation, security, settings, profile | Principal axis |

## 9. Cross-cutting interactions (every axis)

- **Shell:** sidebar (filtered by axis/capabilities/modules — fail-open pre-load, QE-006), top bar (notifications bell with unread count, theme toggle `Switch to dark mode`, org-unit selector, LIVE/OFFLINE heartbeat indicator — colour-only on mobile, QE-016), user menu (profile/settings/logout), `SessionExpiredGuard` blocking modal.
- **Notifications:** bell drawer store (cap 50 realtime queue), WS-driven browser `Notification`s, preferences pages.
- **Dialogs/drawers/menus:** 193 `<Dialog>`, MUI Menu/Drawer/Popover/Autocomplete throughout; custom Radix dropdowns in legacy `ui/`.
- **Documents:** server PDF/Excel blobs (typed modules), client jsPDF receipts, presigned-URL previews (PDF canvas, DOCX via `docx-preview` — QE-011, images, text/CSV), `PdfFlipBook` (pdfjs + page-flip).
- **SmartBoards:** board CRUD/provision/reset-password (one-time temp passwords), notify/media-push/emergency dispatch, firmware download/update, OTP display modal (WS subscription).

## 10. Absent modules (searched, not present in this repo)

Guardian/parent lookup & linking, multi-child switching, parent fees/payments/receipt self-service, bus GPS live tracking/ETA — **none exist here**. Equivalent staff surfaces (students, fees ledger/dues/receipts, student-expenses deposits/receipts) are inventoried above. Parent-app flows are mapped as *expected* in `INTEGRATION-TESTING.md` only.
