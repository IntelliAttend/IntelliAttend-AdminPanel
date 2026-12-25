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

## NEXT / PENDING (in exact order)

1. **PR D1 (AdminPanel) — Canonical routes & module-driven guarding** — IN REVIEW
   - [AdminPanel #179](https://github.com/IntelliAttend/IntelliAttend-AdminPanel/pull/179) · branch `refactor/canonical-smartboards-and-module-guard` · `6d429f9`; CI pending.
   - Canonical SmartBoards route `/dashboard/infrastructure/smartboards` renders `<SmartBoards />` once; academic, hod and oversight paths are `<Navigate replace />` aliases (matching Server `NAVIGATION`, which has exactly those 4 SmartBoards entries).
   - `ProtectedRoute` now evaluates `/api/v1/me/context` `modules`, dot-namespaced `capabilities` + `capability_denied`, `permissions` and `allowedAxes`, waiting for `meLoading` before any `/403`; `navAccess.resolveNavPath` maps canonical path back to the caller's axis-scoped nav entry so sidebar highlight, recents and the page gate stay consistent.
   - [Server #271](https://github.com/IntelliAttend/IntelliAttend-Server/issues/271) is OPEN with `any_of_perms` still active, but only on two exam navigation entries — no SmartBoards entry uses it, so it does not block D1.
2. **PR D2 (Server + AdminPanel) — End-to-end Transport module**
   - Add `/dashboard/transport/*` routes, dot-namespaced transport capabilities, backend `NAVIGATION`/`DASHBOARDS` entries, and `landing_route` (or first-permitted-route fallback in `RootRedirector`).
   - Move fuel/vehicles out of the `accounts` axis without breaking existing URLs.
3. **QA & Promotion Blockers (parked)**
   - Fresh live staging QA pass including `FE-4` refund flow and `BPT-ADM-001` admissions; no new signed QA pass since 2026-12-18 NO-GO reports.
   - [Server #270](https://github.com/IntelliAttend/IntelliAttend-Server/issues/270) — inspect production DB Alembic revision before any `school-main` promotion (`deploy-do.yml` does not run Alembic).
   - Add branch protection rules (all 9 repos currently have zero protection).
   - Clean up local workspace PII/DB dumps (`intelliattend_prod_20261202_224001.dump.gz`, `MRCET-DB-TRANSFER/`, `dump_prod.sh`) and prune stale worktree registrations.

## Context & Guardrails

- Recovery backup for the 2026-12-24 skeleton commit `75f7dcc`: local branch `backup/75f7dcc-skeletons` in `IntelliAttend-AdminPanel` plus `/private/var/folders/zq/2zsks0ps07l_cjtxvxsf7_5h0000gn/T/opencode/backup-75f7dcc-skeletons.patch`. Do not `git gc` before PR B ports are complete (PR B is now done).
- Staging droplet `intelliattend-staging` (`165.22.208.135`, `s-1vcpu-2gb`): API `--workers 2`, `1536M`, Postgres 512 M + Redis 256 M caps; `alembic_version` = `qa0116_voucher_capture_codes`.
- `school-main` heads unchanged by these phases; promotion requires both #270 resolution and fresh QA sign-off.
- Run `npm ci` in clean worktrees so `eslint` matches CI (`eslint-plugin-react-hooks` 7.0.1 / `eslint` 9.39.4), not the newer versions sometimes installed in other checkouts.
