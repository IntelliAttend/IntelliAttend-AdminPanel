# AdminPanel frontend TODO — wiring the REA-derived product

**Created:** 2026-11-23 · **Branch:** `feature/spine-console` · **Evidence:** `Implementation_Audit_2026-11-23.md`, source audits 2026-11-23.

This TODO covers ONLY the capabilities we actually have in the backend. Do not build screens for absent modules (Accounts, Stores, Hostel/Mess, ID cards, PRN, EVMS, payroll) — those belong to later work.

Status key: **TODO** (not started) · **WIP** (in progress) · **DONE** (verified).

---

## P0 — Make what exists actually work

| # | Item | Evidence | Files | Acceptance |
|---|---|---|---|---|
| F-01 | **DONE — backend endpoints added + contract tested.** Was: **Dashboard day-view is dead.** Frontend calls `'/api/v2/admin/dashboard/day-view'`; backend `modules/dashboard/router.py` has only `/stats` and `/attendance-trends`. Every call is a 404, so Sections Overview, Sessions panel and "X sessions today" are empty. | `src/hooks/useApi.ts:363`; called `src/pages/Dashboard.tsx:186-187`; backend `app/modules/dashboard/router.py:6-21` | Server: add GET `/api/v2/admin/dashboard/day-view?date=` (tenant-scoped, date range, capability-gated) + HTTP tests. Frontend: confirm hook/payload once route exists. | Dashboard shows real sections, sessions and counts for a selected date; no 404 in network tab. |
| F-02 | **DONE — path corrected in `src/hooks/useApi.ts:390`.** Was: **Security events path wrong.** Frontend calls `'/api/v1/admin/security/events'`; real route is `/api/v1/principal/security/events`. | `src/hooks/useApi.ts:390`; `IntelliAttend-Server/backend/app/modules/principal/router.py:8,66` | `src/hooks/useApi.ts:390` | Security page loads events; no 404. |
| F-03 | **Report runner executes a POST inside `useQuery`.** Refetch/re-render re-runs the report. | `src/features/reports/hooks/useReports.ts:45-57` | same file + `ReportCatalog.tsx` | Run button triggers a `useMutation`; no automatic re-execution. |
| F-04 | **StudentLifecycle exit lookup scans only the first 100 exits.** | `src/features/students/components/StudentLifecycle.tsx:66-68`; backend `app/modules/exits/router.py:70` `limit=100` | same file + backend exit router | Add a `student_id` filter to the backend list route and use it; the Student 360 panel shows exits beyond row 100. |
| F-05 | **DONE — local stack boots with real tenant auth.** Was: **Local demo cannot boot.** No API/DB/Redis running; `.env.example` points at remote dev/prod API; no local API emulator or seed. | `vite.config.ts:6-9,25-38`; `.env.example`; auth emulator opt-in `src/config/firebase.ts:18-23` | `.env.local` (gitignored), `firebase.json`, local clone at head `0069` | Postgres 5433 + API 8000 + Vite 5173 + Firebase Auth emulator 9099 are running; a real emulator token resolves `TenantContext` from the DB user row and returns HTTP 200 from `/api/v2/admin/dashboard/day-view`. |

## P1 — Missing UI for backend capabilities that already exist

| # | Capability (backend) | Backend evidence | Frontend work | Acceptance |
|---|---|---|---|---|
| F-06 | **DONE — feature/workflow-documents-ui.** Was: **Workflow** definitions / instances / inbox / act | `app/core/workflow.py`; `app/api/v1/workflow.py` (9 routes); `main.py:959` | New `src/features/workflow/` with list + detail + action screens; route under `/dashboard/academic`; sidebar entry; capability `workflow:view` | An admin can see definitions, start an instance, act on an inbox item. |
| F-07 | **DONE — feature/workflow-documents-ui.** Was: **DocumentSeries / auto-numbering** (REA-derived differentiator) | `services/system/document_series_service.py`; `app/api/v1/workflow.py:257,282,304` | New `src/features/documents/` series list, next-number preview, issue history | Admin can inspect and issue numbers by series/scope. |
| F-08 | **Platform / tenant super-admin console** | `app/modules/platform/router.py` (20+7 routes); TODO.md claims frontend done but **no `features/platform/` exists** | New `src/features/platform/` shell + dashboard + institutions + modules + audit + support sessions; route on `infra` axis | Super-admin can onboard a tenant and toggle a module from the UI. |
| F-09 | **Transport / fleet** | `app/api/v1/transport.py` (5 routes); 5 `bus_*` tables | New `src/features/transport/` device, tap and trip/track screens | Bus device/tap/track data visible. |
| F-10 | **DONE — feature/workflow-documents-ui + server list endpoint.** Was: **Withdrawal** | `app/modules/withdrawal/router.py` (3 routes) | New `src/features/withdrawal/` request list + action screen | Withdrawal requests approvable in UI. |
| F-11 | **Exam marks entry** | `useEnterExamMarks` already exists at `src/features/exams/hooks/useExams.ts:147-158` but is **never imported** by `Exams.tsx` | Add marks-entry dialog/table to `Exams.tsx` using the existing hook | Marks can be entered from the Exams screen. |
| F-12 | **Fees authoring depth** — structures create/edit, refund approve/pay, adjustments | `Fees.tsx:64,378-382` read-only; `Fees.tsx:115-140,432-467` request only; backend routes exist | Extend `Fees.tsx` and `useFees.ts` | All 11 fee endpoints reachable from UI with correct permissions. |
| F-13 | **Messaging campaigns** — authoring + list | `Messaging.tsx:117-144` only looks up a campaign by ID | Add campaign create/list UI using backend `/api/v1/messaging/*` | Campaigns can be created and viewed. |
| F-14 | **Report definition authoring + PDF** | `ReportCatalog.tsx` read-only definitions; backend exports csv/xlsx/html/json only | Definition builder UI; backend PDF renderer separately | Admin can define a report; PDF export available. |

## P1 — Navigation and correctness defects

| # | Item | Evidence | Acceptance |
|---|---|---|---|
| F-15 | Phantom axis `higher_auth` produces dead `/dashboard/higher_auth/{settings,profile}` links | `DashboardLayout.tsx:385,488,634-635`; `authStore.ts:117` never returns it | Remove or implement; zero dead links. |
| F-16 | `security:view` permission used in sidebar but not defined in `rbac.ts`; "Security Events" item silently hidden | `DashboardLayout.tsx:174`; `src/shared/lib/rbac.ts` | Define permission or switch to `audit:view`; item visible for correct roles. |
| F-17 | **DONE — renamed to Exit / TC, withdrawal entry added.** Was: Sidebar label "Transfers" opens `ExitRequests` (TC clearance); real transfers are in Progression | `DashboardLayout.tsx:111`; `App.tsx:438` | Rename to "Exit / TC"; add transfer entry pointing to progression. |
| F-18 | Infrastructure axis has 14 routes with no sidebar entries (students, faculty, classes, sessions, allocation, media-push…) | `DashboardLayout.tsx:90-100` vs `App.tsx:572-601` | Add sidebar entries or mark intentionally hidden. |
| F-19 | AppBar title uses exact path match, so detail/create pages show generic title | `DashboardLayout.tsx:588` | Use prefix/segment matching. |
| F-20 | Hardcoded period/slot fallbacks on Dashboard mask a missing endpoint | `useSlotDefinitions.ts:23-32`; `Dashboard.tsx:267-275` | Keep fallback but surface a visible "using fallback" state. |

## P2 — Quality

| # | Item | Acceptance |
|---|---|---|
| F-21 | Add AdminPanel component/hook tests (repo currently has no test script for these screens) | `npm test` green for the 11 spine screens. |
| F-22 | Pin backend contract in CI (`tests/workflow/test_adminpanel_contract.py` exists; keep frontend hooks aligned) | Any endpoint rename fails CI. |
| F-23 | Reconcile `HOD_PRINCIPAL_TODO.md` and root `TODO.md` claims with observed code | No doc claims a screen that does not exist. |

---

## Execution rule

One item at a time. For each item: branch from `feature/spine-console`, implement, verify with `npx tsc -b` + `npm run lint` + local smoke, update status here, then commit with a Conventional Commit message. Never push to `school-main`.

---

## Verification log

- **F-01 (2026-11-23):** added `GET /api/v2/admin/dashboard/day-view`, `GET /api/v1/principal/dashboard/day-view`, `GET /api/v1/hod/dashboard/day-view`, backed by `DashboardService.get_day_view()` with tenant/department/section scoping. Added route-existence and response-shape tests. Verified: `ruff check` clean; `pytest tests/workflow/test_adminpanel_contract.py -q` → **14 passed**. `mypy` on the four modified server files reports only 5 pre-existing errors in imported modules (`repository.py`, `base.py`, `time.py`), none in the changed files.
- **F-02 (2026-11-23):** `useApi.ts:390` now calls `/api/v1/principal/security/events`.
- **F-05 (2026-11-23):** local clone `intelliattend_dev` upgraded from `0029`+`0044_tap_events` to single head `0069` after fixing migrations `0043` (slug translation), `0048` (tenant-aware term verification), `0064` (guarded constraint drop). Rehearsed on a dump copy first. Result: 128 tables, 105 RLS tables, 104 `tenant_isolation` policies, `intelliattend_app` role created. RLS proven with ` SET ROLE intelliattend_app`: no context → 0 users, `mrcet` → 1,546, `mrcet_001` → 97. 15 RLS tests passed against real PostgreSQL. Firebase Auth emulator on 9099 with a DB-bound user now yields HTTP 200 from the day-view endpoint.

- **Phase 1 switchboard (2026-11-23):** backend now serves `GET /api/v1/me/context` (tenant, role, plan, modules, capabilities, permissions, dashboards). AdminPanel consumes it via `useMeContext`; the sidebar hides paths whose module is not effective; `Access & Modules` screens render the live rights matrix; broken `higher_auth` and `security:view` gates removed; HOD/Principal day-view links pointed at their own axes; `<Can>` gates added to fee collection/refund and exam register/seat/grade/publish actions. Verified: 708 backend tests passed / 83 skipped / 0 failed; isolation baseline 0; `npx tsc -b` clean; `npm run lint` no errors; `npm run build` successful.

### Running local services (left up intentionally)

- PostgreSQL: `127.0.0.1:5433` — data dir `D:\Dev\pgdata\prodclone`, database `intelliattend_dev`
- API: `http://127.0.0.1:8000`
- AdminPanel: `http://127.0.0.1:5173`
- Firebase Auth emulator: `http://127.0.0.1:9099` (UI at `http://127.0.0.1:4000`)
- Demo login: `localadmin2@example.com` / `LocalAdmin123!` (emulator user bound to `institution_id = mrcet`)
- Backup taken before migration: `D:\Temp\opencode\intelliattend_dev_backup_20261123.dump`
