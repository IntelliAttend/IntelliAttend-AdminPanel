# TODO.md — IntelliAttend Core Trio Stabilization & AdminPanel Redesign

Persistent checklist and context tracker across phases. **All work is `school-dev` ONLY** — never touch `school-main` or production without explicit user sign-off. Read this before starting any task; update it after each completed task with exact PR link, commit hash and verification status.

## DONE

| Phase | Item | PR / Commit | Verification |
|---|---|---|---|
| Server | Staging stability: `--workers 2`, `1536M` on `s-1vcpu-2gb` droplet, R2 verify `run -T --rm`, Redis socket timeouts 3 s, 2-consecutive health/readiness gate, failure diagnostics | [Server #294](https://github.com/IntelliAttend/IntelliAttend-Server/pull/294) · `465f8db7` (`aed6fe58`) | Staging deploy green, `SMOKE RESULT: ALL GREEN`, attempt 14 ~47 s, `oom=false`, `restarts=0`; production `backend/Dockerfile` unchanged |
| Server | 12-09 hotfix backport (hydration auto-enroll, board session `institution_id`, faculty timetable query) | [Server #295](https://github.com/IntelliAttend/IntelliAttend-Server/pull/295) · `ec871c5f` (`6942a8ca`, `632cf3f9`, `ff8d0f82`) | ruff clean, pytest 102 passed / 5 skipped, CI `51757977090` success, staging deploy `51757977100` 12/12 smoke PASS |
| Server / Staging DB | `alembic_version` reconciled to sole row `qa0116_voucher_capture_codes` after read-only signature check | Single transaction on `intelliattend_school_staging` (no PR) | Deploy `51737927904` attempt 3 green; no DB rebuild needed |
| SmartBoard | SSL pin secret updated to rotated cert (`f14be677…`, expires `2027-02-11`) + [Issue #82](https://github.com/IntelliAttend/IntelliAttend-SmartBoard/issues/82) closed | Secret update on `school-dev` CI/Staging; `39216edaba` | Rerun `51737542347` passed (`MATCH - SSL pin is valid`) |
| AdminPanel | Recents + collapsible sidebar sections rebased onto `school-dev` (5 nav files only) | [AdminPanel #171](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/171) · `b13caf6` (`4852483`) | eslint/tsc clean, CI green |
| AdminPanel | `faculty_name?` types + `facultyInitials` display | [AdminPanel #173](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/173) · `2478b0b` (`b6a4151`) | eslint/tsc clean, CI `51757976692` + Pages `51757976704` success |
| AdminPanel | **PR A** — one persistent `<DashboardShell />`, `useMeContext` 5m cache, no focus refetch, `ProtectedRoute` content loader while `/me/context` loads, instant transitions (no `AnimatePresence mode="wait"`), `<ErrorBoundary resetKeys={[pathname]}>` | [AdminPanel #174](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/174) · `de3249b` (`ff6c4e2`) | CI `51767153558` success; merged, Pages deploy `51767518133` + CI `51767518036` success |
| AdminPanel | **PR B** — `CardSkeleton`/`TableSkeleton` (Dashboard, Timetable, Admissions, Students), unified `navUserId` between desktop/mobile sidebar, removed 3 fake fallback notifications | [AdminPanel #175](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/175) · `76061ed` (`ee71c9b`) | eslint 0 errors, `tsc -b`, `git diff --check`, vitest 58 files / 349 tests passed; CI `51768536138` success; merged, Pages deploy `51769506486` + CI `51769506548` success |
| AdminPanel | **PR C** — bundle split: 133 static page imports → `lazyPage`, root `<Suspense>`, `manualChunks` (`react-vendor`, `mui`, `tiptap`, `pdf-export`, `charts`), immutable `/assets/*` caching | [AdminPanel #177](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/177) · `2c3c31d` (`69a0801`) | `npm run build`, `npm run lint` (0 errors), `tsc -b`, vitest 58 files / 349 tests passed, `git diff --check`; entry chunk `8,154.61 / 2,218.39 kB gzip` → `421.5 / 120.90 kB gzip` (CI `421.78 / 121.04 kB gzip`); CI `51772159799` success; merged, Pages deploy `51772511406` + CI `51772511378` success. Known limit: Rolldown injects `__vitePreload` into `pdf-export` (`1,528.3 kB / 444.35 kB gzip`), so entry statically imports that chunk |
| AdminPanel | **PR D1** — canonical SmartBoards route `/dashboard/infrastructure/smartboards` with `<Navigate replace />` aliases, context-aware `ProtectedRoute` (`modules`, dot-namespaced `capabilities` + `capability_denied`, `permissions`, `allowedAxes`), `resolveNavPath` nav/gate alignment | [AdminPanel #179](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/179) · `5281141` (`6d429f9`, `fc88aad`) | eslint 0 errors, `tsc -b`, vitest 58 files / 351 tests passed, `git diff --check`; CI `51774451770` success; merged, Pages deploy `51774831475` + CI `51774831483` success |
| AdminPanel | **Board Host Security Posture** — `Security Posture` + `Security Events` cards on `SmartBoardDetail`, `useBoardSecurityEvents`/`useResolveBoardSecurityEvent` hooks (contract v1) | `feature/board-security-posture` · `7b8c2e4` (PR pending) | `npx tsc -b` 0 errors, eslint 0 errors (11 pre-existing warnings), vitest 58 files / 351 tests passed, `git diff --check`; `school-main` untouched |
| Server / AdminPanel (isolated snapshot) | Admin-controlled admission edit locks + per-card pencil edit toggle — `admission_edit_locks` setting & server enforcement; cards show plain text by default with a pencil icon only when editable, Save appears while editing | Local isolated branch only (no PR / no push) · Server `bbbb1b4d`, AdminPanel `7117d56`, `eabedab` | `tsc -b` 0 errors, eslint 0 errors, 33 focused pytest passed, live browser check of pencil/cancel/Save, Settings lock toggles and backend refusal; isolated locks restored to `{}` |
| Server / AdminPanel (isolated snapshot) | Canonical admission write model — typed `student_guardians`/`student_addresses` as source of truth, one anti-corruption layer at `_create_enquiry_in`/`_update_enquiry_in`, flat columns as derived mirrors, idempotent Alembic backfill from `onboarding_attestations` + flat columns, wizard emits canonical arrays | Local isolated branch only (no PR / no push) · Server pending, AdminPanel pending | 40 focused pytest passed, `ruff` clean, `tsc -b`/eslint clean; migration `qa0124_admission_canonical_backfill` applied to isolated DB (11 guardians, 6 addresses, 1 additional_info), 15/15 admissions mirror invariant = 0 mismatches; live SS198 Father+Mother and SS200 masked Aadhaar verified |
| AdminPanel | Cross-tab auth sync fix — stop stale `ia_explicit_logout` marker in idle tabs from calling global `auth.signOut()` / `logout()` during Firebase cross-tab sync (super admin and institution admins bounced to `/login` within seconds/minutes); replace broken `ia_admin_user` transient-null guard with 1.5s grace check; auto-save Setup Wizard draft on Next so signature/logo/document uploads are enabled; replace native `datetime-local` with IntelliAttend themed calendar (`DateField`) for DPA acceptance date | [AdminPanel #235](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/235) · `526c63b`, `f1bf113`, `f37ce90`, `a5c4074` | eslint 0 errors, `tsc -b`, `git diff --check`, vitest 65 files / 375 tests passed; headless Chrome 3-tab check with 2 seeded stale markers stayed on `/dashboard/academic` 180s with 0 redirects; setup wizard upload + themed calendar E2E verified (ISO datetime stored); PR CI pending |

## PENDING FIXES — End-of-day prioritized list (complete before any new features)

### Tier 1 — Real Functional & Release Blockers (do these first)

1. **FE-4 — Refund approval / payout dead end (Server + AdminPanel)**
   - `backend/app/modules/fees/router.py` has `/adjustments/{id}/approve` and `/refunds/{id}/pay`, but no `/refunds/{id}/approve`, so a `requested` refund cannot cleanly complete payout.
   - Read-only diagnosis: workflow seed `j3d4e5f6a7b8` already defines `requested --approve (refund:approve)--> approved --pay (refund:pay)--> paid`; `FeeService._mark_refund_paid_in` raises `FeeStateError` → HTTP 409 from `requested`. AdminPanel `RefundsAdjustmentsPanel.tsx` only offers "Mark paid" (no Approve hook/button).
   - Fix: add `FeeService.approve_refund` + `POST /api/v1/fees/refunds/{id}/approve` (`REFUND_APPROVE`), add `useApproveRefund` + conditional Approve / approved-only Mark paid buttons, and cover `requested → approved → paid` with tests.
   - Status: Server PR [#296](https://github.com/IntelliAttend/IntelliAttend-Server/pull/296) (`fb635bcf`, CI pending); AdminPanel PR pending. Staging DB read-only check confirmed `fee.refund` definition + all 5 transitions seeded (`requested --approve(refund:approve)--> approved --pay(refund:pay)--> paid`).
2. **BPT-ADM-001 — Admissions fee structures & seed verification (Staging)**
   - Verify on `school-dev` staging that fee structures are actually seeded and the end-to-end admissions intake flow is unblocked (not just present in code).
3. **Live QA re-verification of the 2026-12-18 P0s (Staging)**
   - Targeted staging pass to confirm the live fixes for OTP reuse/bypass (`QA-EMP-010`), `dev_code` leakage (`QA-EMP-011`), localStorage PII (`QA-EMP-014`), employee creation before OTP (`QA-EMP-012`), LAN HTTP `crypto.randomUUID` (`QA-STR-P0-002`), accounts dashboard totals (`QA-ACC-P0-007`), and document verification (`AD-2`). Until these pass live, the 2026-12-18 NO-GO verdict still hangs over the release.
4. **Server #271 — Final `any_of_perms` fallback cleanup**
   - Retire the last 2 `NAVIGATION` entries still relying on `any_of_perms` (`/dashboard/examinations`, `/dashboard/faculty/exam-papers`) once tenant role-matrix grants are verified. Do not remove fallbacks before role matrices are populated.

### Tier 2 — Pre-Promotion Safety & Security (before touching `school-main`)

5. **Server #270 — Production Alembic revision & migration gate**
   - Non-destructively inspect the live production DB revision and address the fact that `deploy-do.yml` does not run Alembic.
6. **GitHub governance & dependency risk**
   - Add branch protection + required CI checks on `school-dev` and `school-main` (currently 0/9 repos protected).
   - Triage open Dependabot alerts (32 on Server, 4 on AdminPanel including `es-toolkit`) and decide which of the 24 open Dependabot PRs to close/merge.
   - Remove/rotate the hardcoded `Temp@12345` default in `IntelliAttend-Server/backend/create_faculty.py:21` and example admin passwords in docs.
7. **SmartBoard certificate runway**
   - Track the `2027-02-11` TLS cert expiry for `api.intelliattend.app` so the SSL pin monitor does not surprise us again.

### Tier 3 — Workspace & Repo Hygiene (low risk, high sanity)

8. **Local PII & infra exposure**
   - Move/encrypt or delete the duplicate 8.6 MB production DB dump at the workspace root (`intelliattend_prod_20261202_224001.dump.gz`), audit `MRCET-DB-TRANSFER/`, and lock down `dump_prod.sh` (prod IP / root SSH).
9. **Git & disk cleanup**
   - Prune the 16 stale worktree registrations and refresh stale local `school-dev` tracking refs (AdminPanel, Server, Web).
   - Untrack heavy checked-in artifacts where appropriate (`.venv311/` on Server, `release-iasb4208.zip` on SmartBoard, release APK on Faculty) and decide whether to keep/archive the 4 worktrees under `/private/var/folders/.../opencode/`.
10. **Remaining AdminPanel polish (incremental, not a blocker)**
    - Clean up the remaining `CircularProgress`-only pages (122 files still lack skeletons) and follow up on Rolldown `__vitePreload` hoisting into `pdf-export` from PR C.

**Suggested order:** #1 FE-4 → #2 BPT-ADM-001 → #3 targeted staging QA check → #4 Server #271. Once those 4 are green, we have a defensible staging baseline before reopening Transport or any other new feature.

## PARKED FEATURES (after pending fixes are green)

- **PR D2 (Server + AdminPanel) — End-to-end Transport module + auto-landing**
  - `/dashboard/transport/*` routes, dot-namespaced transport capabilities, backend `NAVIGATION`/`DASHBOARDS` entries, and `landing_route` (or first-permitted-route fallback in `RootRedirector`); move fuel/vehicles out of `accounts` axis without breaking existing URLs.
  - Backend inventory already found (read-only): `backend/app/models/transport.py` (`bus_devices`, `bus_trips`, `bus_boardings`, `bus_tap_events`, `bus_positions`), `backend/app/api/v1/transport.py` (`/api/v1/admin/transport`, device login/tap/position/track), `NAVIGATION` entry `/dashboard/academic/transport` (`module: transport`, `axes: ["academic"]`), and `accounts` fuel/vehicle routes under `/dashboard/accounts/*`.

## Context & Guardrails

- Recovery backup for the 2026-12-24 skeleton commit `75f7dcc`: local branch `backup/75f7dcc-skeletons` in `IntelliAttend-AdminPanel` plus `/private/var/folders/zq/2zsks0ps07l_cjtxvxsf7_5h0000gn/T/opencode/backup-75f7dcc-skeletons.patch` (PR B ports complete).
- Staging droplet `intelliattend-staging` (`165.22.208.135`, `s-1vcpu-2gb`): API `--workers 2`, `1536M`, Postgres 512 M + Redis 256 M caps; `alembic_version` = `qa0116_voucher_capture_codes`.
- `school-main` heads unchanged by these phases; promotion requires both #270 resolution and a fresh signed QA pass.
- Run `npm ci` in clean worktrees so `eslint` matches CI (`eslint-plugin-react-hooks` 7.0.1 / `eslint` 9.39.4), not the newer versions sometimes installed in other checkouts.
