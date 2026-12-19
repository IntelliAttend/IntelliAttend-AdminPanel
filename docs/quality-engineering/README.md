# IntelliAttend Web (AdminPanel) — Quality Engineering Programme

**Audit type:** Read-only, Phase 1 enterprise quality audit · **Date:** 2026-12-17
**Target:** `IntelliAttend-AdminPanel` (React SPA served at `http://localhost:5173`), with `IntelliAttend-Server` read as backend evidence where available.
**Rule for this phase:** no application source, UI, API, schema, auth, dependency, or production-config changes were made. Only this `docs/quality-engineering/` directory was created.

## 1. Scope

| In scope | Evidence source |
|---|---|
| Complete repository discovery (stack, architecture, routing, state, auth, build/deploy, tests) | Source inspection (`src/**`, configs, `.github/**`) |
| Page-by-page inventory (292 active routes, 171 page files, 42 feature slices) | `src/App.tsx` route table + feature folders |
| Functional test-case design (designed, mostly **not executed**) | `FUNCTIONAL-TEST-CASES.md` |
| API/backend audit (~450–550 distinct method+path templates estimated; 724 call-site hits counted) | Frontend call sites; backend corroborated for accounts module only |
| Security audit (OWASP ASVS / WSTG-aligned, source-based) | `SECURITY-AUDIT.md` |
| Performance & reliability (static evidence + one live page load; no load testing) | `PERFORMANCE-AUDIT.md` |
| Browser / responsive / accessibility (source + one Lighthouse run on Accounts) | `BROWSER-ACCESSIBILITY.md` |
| Automation readiness, cross-platform integration map, release gates, roadmap | `AUTOMATION-STRATEGY.md`, `INTEGRATION-TESTING.md`, `RELEASE-GATES.md`, `IMPLEMENTATION-ROADMAP.md` |

Out of scope / not assessed: production penetration or load testing (prohibited in this phase), native Parent/Faculty mobile apps (not in these repos — mapped as *expected* flows only), backend authorisation correctness (requires backend execution against staging; flagged everywhere it matters), Firefox/Safari/Edge live runs, screen-reader-only passes, and any mutating workflow (create/edit/delete/pay/approve) against live data.

> **Important scope correction vs. the original brief:** this repository is an **institution/staff AdminPanel** (academic, hostel, kitchen, accounts, stores, faculty-self, student-self, HOD, principal/oversight, platform axes), **not** a guardian/parent-facing portal. There is no guardian account lookup, student-linking, bus-tracking, or parent payment/receipt flow in this codebase. Those modules were searched for and are **absent** here; parent-facing behaviour, if it exists, lives in other clients against the shared backend. Findings therefore map guardian-centric risks onto the equivalent staff surfaces (students, fees, receipts, downloads) and mark them accordingly.

## 2. Testing principles

1. **Read-only first.** Static inspection and safe, non-destructive execution only (`npm test`, `npx tsc -b`, `eslint`, GET-only browser navigation). Never submit forms that create/alter records, trigger payments, or send messages during audit.
2. **No invented results.** A test is `PASS` only if executed in this audit. Everything else is `NOT RUN` or `BLOCKED` with the missing precondition stated.
3. **Frontend code never proves backend security.** Client-side role/capability checks are UI hiding only. Any claim about server-side authorisation, tenant isolation, or validation is labelled *requires backend verification*.
4. **Evidence with location.** Every finding carries severity, file path and line where available, evidence, expected vs actual, and a regression-test recommendation (`BUG-TRACKER.md` IDs `QE-001…`).
5. **No secrets in reports.** Credentials supplied for browser inspection, tokens, and API-key values are never reproduced. Presence/file/line only.
6. **Preserve developer work.** The audited worktree was dirty on branch `feature/accounts-management` (uncommitted accounts/stores/student-expenses changes). The audit describes that snapshot and modifies none of it.

## 3. Safe execution instructions (for future QA runs)

```bash
# from IntelliAttend-AdminPanel/ — Node 22 (.nvmrc)
npm ci
npm test            # vitest run — currently 17 tests, NOT run in CI (see QE-010)
npx tsc -b          # authoritative typecheck (plain tsc --noEmit can be a no-op)
npm run lint        # eslint . — warnings do not fail the gate today
npm run build       # tsc -b && vite build
```

- Use the **dev/staging backend only** (`api-stage.*` per `AGENTS.md`); never point a QA run at production. Note `VITE_PROXY_TARGET` unset silently proxies to the production API host in dev (QE-020) — always set it explicitly locally.
- Browser: use a dedicated QA profile/test accounts per axis (academic, accounts, hostel, kitchen, faculty, student, HOD, principal, platform). Do not reuse personal accounts; never store test passwords in the repo.
- Mutating tests require a seeded staging tenant with synthetic data and must be able to reset state.
- Performance: run Lighthouse against a **production build** (`vite preview`), not the dev server, and record device/network throttling. Re-run after code-splitting lands.
- Security: OWASP ZAP / DAST only against an authorised staging environment, never production.

## 4. How to read these documents

| File | Contents |
|---|---|
| `PROJECT-AUDIT.md` | Architecture map, stack, technical debt |
| `SCREEN-INVENTORY.md` | Every route/axis, purpose, guards, API deps, states |
| `FUNCTIONAL-TEST-CASES.md` | 96 designed cases (TC-001…TC-096) with execution status |
| `API-AUDIT.md` | Endpoint inventory by module + integration defects |
| `SECURITY-AUDIT.md` | OWASP-aligned findings, classified confirmed/potential/requires-verification |
| `PERFORMANCE-AUDIT.md` | Bundle, polling, rendering, reliability evidence |
| `BROWSER-ACCESSIBILITY.md` | Browser/responsive/a11y matrix (automated vs manual vs not assessed) |
| `AUTOMATION-STRATEGY.md` | Current coverage, gaps, target pyramid, CI design |
| `INTEGRATION-TESTING.md` | Website ↔ backend ↔ Faculty/Board/Parent expected flows |
| `BUG-TRACKER.md` | Defect log QE-001… with severity model P0–P3 |
| `RELEASE-GATES.md` | Production-readiness criteria and current verdict per gate |
| `IMPLEMENTATION-ROADMAP.md` | Prioritised remediation plan |
| `QA-REPORT.md` | Executive summary and scorecard |
| `SESSION-HANDOVER.md` | Unfinished work, limitations, exact next steps |
