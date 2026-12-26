# IntelliAttend AdminPanel — Complete Quality Engineering Audit + Remediation (Single File)
**Compiled:** 2026-12-17 (updated after remediation) · **Mode:** Phase 1 read-only audit + Phase 2 remediation · **Source:** documents in `docs/quality-engineering/` concatenated verbatim.
**Contents:** 1. README.md · 2. QA-REPORT.md · 3. REMEDIATION-2026-12-17.md · 4. PROJECT-AUDIT.md · 5. SCREEN-INVENTORY.md · 6. FUNCTIONAL-TEST-CASES.md · 7. API-AUDIT.md · 8. SECURITY-AUDIT.md · 9. PERFORMANCE-AUDIT.md · 10. BROWSER-ACCESSIBILITY.md · 11. AUTOMATION-STRATEGY.md · 12. INTEGRATION-TESTING.md · 13. BUG-TRACKER.md · 14. RELEASE-GATES.md · 15. IMPLEMENTATION-ROADMAP.md · 16. SESSION-HANDOVER.md

> Contains no credentials, tokens, or API-key values. Latest status: see REMEDIATION-2026-12-17.md (item 3).


---

<!-- ═══ README.md ═══ -->

# 📄 README.md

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



---

<!-- ═══ QA-REPORT.md ═══ -->

# 📄 QA-REPORT.md

# QA Report — Executive Summary (Phase 1 Read-Only Audit)

**Date:** 2026-12-17 · **System:** IntelliAttend AdminPanel (staff/institution web SPA) + shared backend evidence · **Snapshot:** branch `feature/accounts-management` worktree (uncommitted changes preserved; HEAD `b59ef15`) · **Mode:** read-only — no source/UI/API/schema/auth/dependency/prod-config changes; no forms submitted; no records created/altered; no payments/messages triggered.

## 1. Executive summary
The application is a large, functioning multi-axis admin SPA (React 19/Vite/MUI, Firebase Auth, React Query, one Axios client, WS realtime). The audited worktree — including the newly built accounts/stores/student-expenses modules — typechecks cleanly, passes its (small) existing test suite, lints with 0 errors, and the Accounts dashboard loads correctly against the local backend with no console errors. **It is not production-approvable in this snapshot**, for evidence-based reasons: (a) tenant-isolation/IDOR correctness is *unverified* and hinges entirely on backend behaviour the frontend cannot prove, with several client-controlled tenant selectors; (b) bearer tokens live in `localStorage` and in WebSocket URLs; (c) a dummy-key mock-admin bypass exists in production code paths (dormant only if no build uses such a key — unverified for deployed artifacts); (d) the whole 292-route app ships as one 6.3 MB chunk; (e) accessibility defects are confirmed live (unlabelled dialogs/icon buttons, heading order, contrast, keyboard-inoperable timetable drag-and-drop); (f) the 17 existing tests run nowhere in CI. Positives are real: clean typecheck, disciplined cleanup of timers/listeners, response-shape guards, token-free DEV logging, sane query-cache config, and branch/deploy guards.

## 2. Counts requested by the brief
| Metric | Value |
|---|---|
| Pages/routes discovered | **292 active `<Route>`** (18 top + 273 nested + catch-all); 171 page files; 42 feature slices; 12 index routes |
| Interactions inventoried | Every axis + shell (sidebar/bell/theme/org-unit/user menu), 193 dialogs, DataGrids, DnD timetable, uploads, blob exports, presigned previews, WS events (SCREEN-INVENTORY) |
| APIs discovered | **≈450–550 distinct method+path templates** estimated; 724 call-site hits, 239 unique literal paths counted; per-module inventory in API-AUDIT (incl. 1 WS endpoint) |
| Test cases designed | **96** (TC-001…096) |
| Existing tests executed | `npm test`: **17/17 PASS** (3 files) · `npx tsc -b`: **PASS** · `npm run lint`: **0 errors, 563 warnings** |
| Browser executions | Accounts load PASS; console-clean PASS; Lighthouse a11y 86 / best-practices 100 / SEO 67 (FAIL items); WS connect PARTIAL |
| Pass / Fail / Partial / Not-run (of 96) | **4 PASS · 1 PASS-with-warnings · 1 PARTIAL · 3 FAIL · 87 NOT RUN/BLOCKED** |

## 3. Confirmed vulnerabilities vs potential weaknesses
- **Confirmed (frontend):** QE-001 token-in-localStorage posture (+ `tools.browser` live keys), QE-002 WS token-in-URL, QE-003 dummy bypass *code* (conditional exploit), QE-004 tracked key-shaped values, QE-005 missing repo security headers, QE-006 fail-open UI authZ, QE-008 bundle, QE-013/014/015 a11y defects, QE-010 CI gap. Zero `dangerouslySetInnerHTML`/`eval`.
- **Potential / requires backend verification (P0-path):** QE-007 tenant/id selectors + bare-id receipt downloads — **P0 iff backend trusts them**; QE-012 board-firmware upload trust. Frontend evidence can neither confirm nor clear these; staging tests TC-031/051/094/055 are the gate.
- **Not assessed:** prod headers/TLS, dependency CVEs (`npm audit` not run), backend rate-limiting/revocation, parent-app flows (module absent here).

## 4. Performance & accessibility headlines
6.3 MB (≈1.77 MB gzip) single main chunk; pdf/excel/docx/recharts/framer in initial graph; demo route shipped; limit-10000 fetches; no bundle budget. A11y: Lighthouse 86 (live defects: progressbar name, contrast, list semantics); primary-button contrast 2.49:1 by computation; ~16% icon buttons labelled; 0/193 dialogs labelled; reduced-motion 1 site; keyboard DnD gap. No CWV numbers claimed (dev server only).

## 5. Production-readiness scorecard (evidence-scoped; ✦ = not fully assessable)
| Category | Score /100 | Basis / blocker |
|---|---|---|
| Functional correctness | 55 ✦ | Loads/typechecks/tests pass; 87/96 cases unexecuted, money flows blocked |
| UI/UX quality | 60 ✦ | Coherent MUI shell; inconsistent errors/dates; a11y defects |
| Architecture & maintainability | 58 | Clean layering in new modules; god-hook + legacy duplicates + triple styling |
| API reliability | 52 | Single client good; no refresh/cancel/idempotency standard; raw-fetch bypasses |
| Security | 38 ✦ | QE-001/002/003/005 confirmed; QE-007 unverified (caps the score) |
| Performance | 35 | 6.3 MB chunk, no splitting/budget; CWV unmeasured |
| Offline/network resilience | 30 | No SW/queue; timeouts inconsistent; heartbeat only |
| Browser/responsive compat | 45 ✦ | Responsive patterns extensive in code; 1 browser/viewport observed; no matrix |
| Accessibility | 42 | MUI baseline helps; confirmed labelling/contrast/keyboard/motion gaps; SR untested |
| Automation coverage | 15 | 17 tests, not in CI, no E2E/component/a11y/perf tooling |
| Observability | 30 ✦ | ErrorBoundary + heartbeat; no RUM/error tracking (no Sentry in deps) |
| Release readiness | 25 | Gates G1–G10 blocked/fail in RELEASE-GATES; branch discipline itself ✓ |

*No blended production percentage is published: P0-path verification (QE-007) and conditional-bypass clearance (QE-003) are binary gates, not averages.*

## 6. Critical/high defects & roadmap (summary)
P0 confirmed: **none**. P0-path: QE-007 (+QE-003 if shipped). P1: QE-001, QE-002, QE-008, QE-014, QE-006/QE-012-path. Full log: BUG-TRACKER (25 items). Roadmap: IMPLEMENTATION-ROADMAP Sprints 0–5 (verify → session hardening → perf → a11y/browsers → CI gates → cross-platform proof).

## 7. Exact next steps
1. Commit worktree via PR to `school-dev`; re-run TC-001…009 on merged tree against dev backend.
2. Sprint 0 verification (IDOR suite, bundle/header inspection, `npm audit`) on staging/preview.
3. Sprints 1–3 fixes; production-build Lighthouse + axe; keyboard/SR passes; browser matrix.
4. Wire tests into CI (Sprint 4); publish re-audit.

## 8. Documentation created
`docs/quality-engineering/` — README, PROJECT-AUDIT, SCREEN-INVENTORY, FUNCTIONAL-TEST-CASES, API-AUDIT, SECURITY-AUDIT, PERFORMANCE-AUDIT, BROWSER-ACCESSIBILITY, AUTOMATION-STRATEGY, INTEGRATION-TESTING, BUG-TRACKER, RELEASE-GATES, IMPLEMENTATION-ROADMAP, QA-REPORT, SESSION-HANDOVER. (Directory did not previously exist; nothing overwritten.)

## 9. Limitations
Single-browser/single-viewport/single-axis live inspection; no mutating tests (by mandate + no seeded staging tenant); backend read lightly (accounts-module corroboration only, no server test execution); no prod artifact, headers, `npm audit`, SR, or multi-browser runs; counts for API templates are estimates over counted call sites (method stated); worktree snapshot will drift — findings carry file:line for re-verification.



---

<!-- ═══ REMEDIATION-2026-12-17.md ═══ -->

# 📄 REMEDIATION-2026-12-17.md

# Remediation Summary — 2026-12-17

**Branch:** `feature/accounts-management` (pre-existing uncommitted developer work preserved; nothing committed/pushed/deployed)
**Verification environment:** local dev server (`localhost:5173`) + local backend (`localhost:8000`) only. No production accounts/data/services used. No dependencies added/changed. No secrets in this document.

## Per-finding status

Status key: **FIXED** (code changed + verification passed) · **PARTIALLY FIXED** · **NOT FIXED** · **NEEDS VERIFICATION** (staging/backend evidence required) · **NOT APPLICABLE**

| QE | Status | What changed / evidence | Remaining dependency |
|---|---|---|---|
| QE-001 token in localStorage | **PARTIALLY FIXED** | Token is memory-only: `authStore` no longer hydrates/persists `ia_admin_token` (purges legacy), `main.tsx` purges at boot, WS service + ReportCatalog + portal login read from the store, `logout()` clears org-unit scope (`clearActiveScope`). **Live-verified:** after reload, `ia_admin_token` absent from localStorage and the authenticated session still works (Firebase persistence + bootloader). Unit tests added. | Non-secret profile cache (`ia_admin_user/role/permissions/avatar`) still persisted and revalidated after `authReady`; true httpOnly-cookie sessions need backend work. Backend never calls Firebase `check_revoked=True` (server evidence) — security-owner action. |
| QE-002 WS token in URL | **PARTIALLY FIXED** | Ticket client implemented (`_acquireTicket` via Bearer header → `?ticket=`, pure `buildTicketWsUrl` + tests), env-gated by `VITE_WS_AUTH=ticket`, **no token fallback in ticket mode**. Default unchanged. | **Backend blocker (confirmed in Server repo):** existing ticket endpoints hard-code `role:"board"` — web admins would lose the global room. Backend must issue role-preserving web tickets (or subprotocol auth), then flip the env flag. Do not ship ticket mode until then. |
| QE-003 dummy bypass | **FIXED** | Both bypasses gated with `import.meta.env.DEV &&` (statically eliminated in prod); `mockApi` DEV-gated + not imported. **Prod-build evidence:** `grep` of `dist/assets` finds 0 files containing `mock-token`/`mock-user`; regression test `prodAuthGuard.test.ts` + bundle-script grep (QE-008) enforce it. | Re-verify on the deployed artifact via CI bundle step (added). |
| QE-004 tracked key values | **FIXED** (repo) | Key-shaped values in `.env.example` (1) and `docs/operations/CI_CD_DEPLOYMENT_GUIDE.md` (2) replaced with `REPLACE_WITH_YOUR_FIREBASE_API_KEY` (values never printed). Verified absent. | Restrict/rotate the exposed Firebase keys in Google Cloud console (owner action); local `.env*` were already git-ignored. |
| QE-005 security headers | **PARTIALLY FIXED** | Added `public/_headers` (CSP allowing only app needs, `frame-ancestors 'none'`, `X-Frame-Options DENY`, nosniff, Referrer/Permissions-Policy). | **Verify on Cloudflare Pages preview** that headers are applied (TC-095); adjust CSP if Pages/Firebase endpoints differ. |
| QE-006 fail-open client authZ | **NEEDS VERIFICATION** | No client change (fail-open pre-load gates retained to avoid breaking boot races); backend evidence gathered: `/auth/permissions` returns static role lists (no role-404 path exists in current server code, so the client 404 fallback is dormant). | Backend-owner: confirm every endpoint independently enforces authZ; then remove the client hard-coded full-permission fallback. Staging authZ suite (TC-019/020/048/051). |
| QE-007 tenant/id selectors | **PARTIALLY FIXED** + **CRITICAL BACKEND BLOCKER** | Frontend: hard-coded `'default'`/`'mrcet'` institution ids replaced with the caller's server-context slug (`useMeContext().institution.slug`) in Allocation, DepartmentAllocation, RoomManagement (5 sites), with loading guards; scope storage/clear unit-tested. **Backend evidence (Server repo):** allocation router injects `ctx` but never uses it — `institution_id` stored verbatim from body, list filtered by client query param, get by bare id (`app/modules/allocation/router.py`, `service.py:143`). | **Server-repo fix required (critical):** scope allocation queries by `ctx` tenant, ignore/validate body `institution_id`; same pattern audit for rooms/departments/receipt downloads. Staging IDOR suite TC-031/048/051/094 is the gate. Not claimed secure. |
| QE-008 monolith bundle | **FIXED** (splitting+budget) | All 178 page bindings in `App.tsx` converted to `React.lazy` (`lazyPage` helper) + Suspense fallback; heavy libs now async chunks. **Measured prod build:** entry `index-*.js` **1,785 kB raw / 529 kB gzip** (was 6.3 MB / 1.77 MB gzip); `check-bundle` budget ≤1,900 kB/chunk wired into CI build job. Fonts: Playfair/Lora moved out of initial CSS into PdfFlipBook on-mount load. | CWV improvement **not claimed** — needs Lighthouse on prod build under recorded throttling. Entry still carries shell/MUI/Firebase; further diet possible. |
| QE-009 demo route | **FIXED** | `/pageflip-demo` dev-only (lazy + DEV-gated load); **0 pageflip chunks in prod dist** (verified + bundle-script guard). | — |
| QE-010 tests not in CI | **FIXED** (config) | `test` job added to light tier of `ci.yml` (`npm test`); bundle-budget step added to heavy build job. Suite now 9 files / 37 tests (was 3/17), all passing locally. | Gate flips only after first PR CI run shows the job green — no PASS claimed from config alone. |
| QE-011 DOCX/PDF render surface | **PARTIALLY FIXED** | PdfFlipBook page `src` now escaped via existing `escapeHtml`. | `docx-preview.renderAsync` sanitisation still unverified — staging malicious-DOCX probe (TC-093) required. |
| QE-012 upload validation | **PARTIALLY FIXED** | New `uploadValidation.ts` (+unit tests) applied: hostel plan image (2 MiB + image types, mirrors backend), board firmware (.exe + 50 MiB + safe version token), media-push (50 MB + exts), faculty resources (50 MB + exts). **Backend evidence:** artifacts engine enforces ext/MIME-if-sent + ClamAV (fail-open when disabled) at 10/25/50 MB by kind; **board upload-update has NO server type/size/signature validation** beyond 50 MiB middleware and interpolates version into filename unsanitized. | **Backend critical action:** validate firmware signature/type/size + sanitize version server-side. Client checks are usability only. |
| QE-013 labels/headings/lists | **PARTIALLY FIXED** | Codemod: **126 IconButtons** given `aria-label` from enclosing Tooltip title; **162 Dialogs** given `aria-labelledby`→`DialogTitle id`. Shell: sidebar real `ul/li` + `nav` + `aria-expanded`, profile trigger keyboard-operable, notification bell name includes count. Accounts: page `h1`, sections `h2`, stat values `p`, labelled progressbar. **Live Lighthouse (Accounts, dev): a11y 86 → 97 → 100**; heading-order/label-mismatch/list failures cleared. | ~90 unwrapped IconButtons (needs per-action human labels) and ~31 dynamic-title dialogs remain; SR pass (NVDA/VoiceOver) not run. |
| QE-014 keyboard/focus | **PARTIALLY FIXED** | Global `:focus-visible` outline; DataGrid cell outline restored; ResponsiveDataContainer mobile rows focusable buttons; timetable + slot-definition palette cards keyboard-selectable (Enter/Space = click toggle; drop targets accept clicks); profile Box keyboard. | Full drag-and-drop keyboard flow in both timetable grids and remaining clickable rows elsewhere need a dedicated pass (TC-063/081). |
| QE-015 contrast/motion | **PARTIALLY FIXED** | Palette mains darkened with computed ratios (primary #0F766E 5.47:1, success #15803D 5.02:1, warning #B45309 5.02:1, error #DC2626 4.83:1 vs white); sidebar active/brand teals fixed (live contrast failure cleared on Accounts); `prefers-reduced-motion` CSS block + `Reveal` uses `useReducedMotion`. | Hard-coded teal/gray usages in feature pages (e.g. `brandTeal '#0d9488'` buttons) remain — sweep + axe per page. |
| QE-016 colour-only status | **PARTIALLY FIXED** | LIVE/OFFLINE text now present at xs (short form) + `role=status`/`aria-live`; dot `aria-hidden`. | 360px visual verification not run. |
| QE-017 refresh/cancel | **PARTIALLY FIXED** | API client: single-flight forced refresh + one retry on 401 before expiry modal (replay-safe: 401 = rejected pre-processing); WS lifecycle listeners now removed/re-added symmetrically. Idempotency: voucher entry already sends per-form-session `idempotency_key` (backend unique-index backed — verified in Server code); deposits/paybacks send keys (backend pre-check only, no unique constraint — server action). | `signal` plumbing through all React-Query fns and oversize-fetch pagination (limits 2000/10000) not done — needs per-module work; 401-refresh path needs staging expiry test (TC-015). |
| QE-018 lint debt | **NOT FIXED** (by design) | Touched files kept clean; full lint identical to baseline (**0 errors, 563 warnings**) after fixing 2 regressions my edits introduced. | Burn-down by module (Sprint 4). |
| QE-019 browser policy | **PARTIALLY FIXED** | Meta description + theme-color added (live SEO 67 → 83 on dev; residual = dev `robots.txt` artifact). | No browserslist or documented support matrix yet; Edge/Firefox/Safari runs pending (TC-088). |
| QE-020 dev proxy → prod | **FIXED** | `vite.config.ts` fallback changed production host → `http://localhost:8000` (matches `dev:all` local backend; staging via explicit env). | Devs relying on the prod-proxy default must set `VITE_PROXY_TARGET` (behavior change, see Risks). |
| QE-021 raw-fetch bypasses | **PARTIALLY FIXED** | ReportCatalog export now via shared `apiClient` (auth+scope+timeout+encoded code); Login bootstrap fetches bounded (10s `AbortSignal.timeout` ×3); SmartBoardDownload mock fallback removed (real error+Retry, no fabricated release). | Presigned-preview fetches remain raw by design (no auth needed) but lack timeouts. |
| QE-022 portal expiry route | **FIXED** | `loginPathForPathname` helper (portal-aware) used by SessionExpiredGuard + unit tests; guard dialog also labelled. | Portal-session live expiry run pending (TC-036). |
| QE-023 date formats | **PARTIALLY FIXED** | en-IN explicit in AccountsDashboard "Last updated" + SmartBoardDownload dates. | Global sweep to one formatter remains. |
| QE-024 payload logging | **FIXED** | SlotDefinitions savePlan/error logs DEV-gated without payloads in prod; FacultyResources upload log trimmed to derived fields. | — |
| QE-025 noopener | **FIXED** | All `window.open` sites now `noopener,noreferrer` (grep-verified, 0 remaining); VoucherDetail anchor `rel` set; PdfHoverPreview upgraded. | — |

## Verification actually executed (2026-12-17)
- `npx tsc -b` — **pass** (exit 0)
- `npm test` — **9 files / 37 tests pass** (17 pre-existing + 20 new: uploadValidation 6, wsUrl 3, authRouting 2, scope 3, authStore 3, prodAuthGuard 3)
- `npm run lint` — **0 errors, 563 warnings** (identical to pre-remediation baseline)
- `npm run build` — **pass**; entry chunk 1,785 kB raw / 529 kB gzip; `npm run check:bundle` — **OK**; dist greps: `mock-token` 0 files, `mock-user` 0 files, pageflip chunks 0
- Browser (local dev only, read-only navigation): Accounts loads authenticated post-migration; `ia_admin_token` **absent** from localStorage; h1 present; progressbar labelled; 0 bad lists; 0 console errors; **Lighthouse a11y 86 → 100, SEO 67 → 83** across the fix sequence (dev server; performance category not benchmarked — no CWV claim)

## Files changed (grouped; pre-existing developer changes untouched)
Auth/session: `src/store/authStore.ts`, `src/config/apiClient.ts`, `src/config/scope.ts`, `src/main.tsx`, `src/pages/Login.tsx`, `src/App.tsx` (bypass gate + lazy routes), `src/config/mockApi.ts`, `src/shared/services/websocketService.ts`, `src/shared/components/SessionExpiredGuard.tsx`, `src/features/student-expenses-portal/pages/StudentExpensesLogin.tsx`.
New: `src/shared/utils/uploadValidation.ts`, `src/shared/utils/wsUrl.ts`, `src/shared/lib/authRouting.ts`, tests (`uploadValidation.test.ts`, `wsUrl.test.ts`, `authRouting.test.ts`, `scope.test.ts`, `authStore.test.ts`, `prodAuthGuard.test.ts`), `public/_headers`, `scripts/check-bundle.mjs`.
A11y/perf/API: `src/index.css`, `src/shared/theme/ThemeContext.tsx`, `src/shared/components/Reveal.tsx`, `src/shared/components/ResponsiveDataContainer.tsx`, `src/shared/layouts/DashboardLayout.tsx`, `src/components/ui/sidebar.tsx`, `src/features/accounts/components/AccountsUi.tsx`, `src/features/accounts/pages/AccountsDashboard.tsx` + `VoucherDetail.tsx`, `src/features/notifications/components/NotificationBell.tsx`, timetable/slot palette files, upload-hook/page files (hostel plans, media-push, faculty resources, updates), `ReportCatalog.tsx`, `SmartBoardDownload.tsx`, `PdfFlipBook.tsx`, `index.html`, `vite.config.ts`, `.env.example`, `docs/operations/CI_CD_DEPLOYMENT_GUIDE.md` (placeholder keys only), `package.json` (check:bundle script), `.github/workflows/ci.yml`, plus codemod-only `aria-label`/`aria-labelledby` insertions in ~107 files (126 icon buttons, 162 dialogs; diff is additive attributes).

## Production blockers remaining & external actions
1. **Server repo (critical):** tenant-scope allocation APIs by `ctx` (ignore body `institution_id`); audit rooms/departments/receipt downloads likewise; add unique constraints for student-expenses idempotency keys; validate board firmware (signature/type/size) + sanitize version; role-preserving web WS tickets; Firebase `check_revoked=True`; ClamAV fail-closed decision.
2. **Staging verification:** IDOR/authZ suite (TC-031/048/051/094), 401-refresh/expiry (TC-015/016/036), upload probes (TC-045/055), malicious-DOCX probe (TC-093).
3. **Hosting:** verify `public/_headers` on a Cloudflare Pages preview; confirm prod `robots.txt`.
4. **CI:** first PR run must show `test` job + bundle step green before any gate flips.

## Risks / behaviour changes introduced
- Token memory-only: sessions now depend on Firebase's own persistence restoring the user on reload (verified locally); a browser that blocks Firebase storage will land on login instead of silently reusing a stored token (intended).
- 401 refresh retries the original request once — safe for rejected-before-processing requests; servers must not mutate before authz (standard).
- Route lazy-loading adds per-navigation chunk fetches (Suspense spinner fallback added); first-visit latency per page may rise slightly while initial load falls sharply.
- Palette darkening changes primary/success/warning/error hues slightly (a11y-required); dev proxy default now local backend (set `VITE_PROXY_TARGET` for staging).
- Codemod attributes are additive only; any string-title Tooltip wrapping a differently-purposed button would mislabel — spot-checked + compile-verified, SR pass still recommended.



---

<!-- ═══ PROJECT-AUDIT.md ═══ -->

# 📄 PROJECT-AUDIT.md

# Project Audit — Architecture, Stack, Technical Debt

**Snapshot audited:** worktree `IntelliAttend-AdminPanel`, branch `feature/accounts-management`, HEAD `b59ef15 feat(accounts): add Manage Fuel page…`, with substantial **uncommitted** changes (accounts, stores (new), student-expenses (new), fees, hostel, principal, platform, `authStore`, `DashboardLayout`, sidebar, `App.tsx`; one deleted page `Vouchers.tsx`; several new untracked pages/utils). All findings describe this snapshot, not `school-dev`/`school-main`. Re-audit after commit/merge is required.

## 1. Technology stack

| Layer | Choice (evidence) |
|---|---|
| Language / runtime | TypeScript (`strict`, ES2023 target), Node 22 (`.nvmrc`, CI `setup-node 22`) |
| Framework / rendering | React 19.2 + React DOM 19.3, **pure CSR SPA** (Vite build, `index.html` → `#root` → `src/main.tsx`). No SSR/SSG/prerendering. |
| Router | `react-router-dom` 7.13 — single route table in `src/App.tsx` (1023 lines; routes lines 639–1011) |
| Build | Vite 8 (`@vitejs/plugin-react`, `@tailwindcss/vite`), **no `build.target`, no manualChunks, no bundle analyser** (`vite.config.ts:11-12`) |
| Styling | MUI 7.3 (`@mui/material`, x-data-grid, x-date-pickers) **and** Tailwind CSS v4 (CSS-first, `src/index.css`) coexisting; Radix primitives via shadcn-style `src/components/ui/*`; Emotion |
| Server state | TanStack React Query 5 (`src/config/queryClient.ts`: staleTime 5m, gcTime 10m, no refetch on focus/mount/reconnect, `retry:1`) |
| Client state | Zustand 5 — only 2 stores (`authStore`, notification store), **no persist middleware** (manual `localStorage`); one app Context (theme). No Redux. |
| HTTP | Single shared Axios instance `src/config/apiClient.ts` (15 s timeout, Bearer + `X-Org-Unit` interceptors); some raw `fetch` bypasses (see API-AUDIT) |
| Auth provider | Firebase Auth (modular SDK, email/password only; no OAuth/MFA in code) — `src/config/firebase.ts` |
| Realtime | Singleton WebSocket service `src/shared/services/websocketService.ts` (`/ws`, ping 25 s, reconnect backoff); **no SSE** |
| Files/docs | `jspdf`/`jspdf-autotable`, `exceljs`, `pdfjs-dist`, `docx-preview`, `jszip`, `page-flip`, `recharts`, `framer-motion`, `lucide-react`, `dayjs` |
| Tests | Vitest 5 only — 3 files / 17 tests; **no Testing Library, Playwright, Cypress, no vitest config, tests excluded from `tsc -b` and absent from CI** |
| Lint | ESLint 9 flat config (`js.recommended + tseslint + react-hooks + react-refresh`), only override `no-explicit-any: warn`; no `jsx-a11y`, no Prettier |
| Deploy | Cloudflare Pages (`wrangler.toml`, `public/_redirects` SPA fallback); GitHub Actions `ci.yml`/`deploy.yml`; branches `school-dev` → PR → `school-main`, deploy guard rejects non-merge pushes without `(#hotfix)` |

## 2. Folder / module map

```
src/
  main.tsx                 StrictMode + BrowserRouter; purges stale mock-token keys
  App.tsx                  providers + ALL routing (292 active <Route>) + AuthBootloader
  config/                  apiClient.ts · firebase.ts · queryClient.ts · scope.ts · mockApi.ts (disabled)
  store/authStore.ts       user/role/token/permissions (localStorage-mirrored) — QE-001
  hooks/                   legacy hooks (useApi ~2100 lines, useMeContext, useCapabilities, …)
  shared/                  components (ProtectedRoute, Can, ErrorBoundary, SessionExpiredGuard,
                           Forbidden403, NotFound404), layouts/DashboardLayout (the shell),
                           lib (axis, rbac, responseGuards), services/websocketService, theme/, print/
  features/ (42 slices)    academics, access, accounts, admissions, allocation, auth, calendar,
                           classes, curriculum, dashboard, discipline, exams, exit, faculty,
                           faculty-self, fees, hod, hostel, infrastructure, integrations,
                           kitchen, leaves, media-push, messaging, notifications, platform,
                           principal, profile, progression, reports, resources, security,
                           sessions, settings, smartboards, stores, student-expenses,
                           student-expenses-portal, student-self, students, transport, updates
  components/ui/           legacy shadcn-style primitives (duplicates shared/)
  pages/ (9)               legacy duplicates (Classes, Dashboard, Faculty, Login*, Security,
                           Sessions, Settings, Students, PageFlipDemo) — most re-exported by features
  assets/ (9)              PNG logos/crests (~330 KB)
```

364 `.ts/.tsx` files; **171 page files** (`*/pages/*.tsx`). Several files export multiple routed components (stores `StockPages`×7, student-expenses `ExpensePages`×6, etc.).

## 3. Routing & authorisation architecture

- **292 active `<Route>` elements**: 18 top-level + 273 nested + `*` catch-all; 12 index routes. Parents: `/dashboard/academic` (51 children), `/infrastructure` (44), `/accounts` (31), `/oversight` (26), `/stores` (21), `/hod` (21), `/student-expenses` portal (19, separate guard), `/faculty` (18), `/student-expenses` dashboard (13), `/kitchen` (11), `/student` (10), `/hostel` (8). Detail in `SCREEN-INVENTORY.md`.
- **Layer 1 — `ProtectedRoute`** (`src/shared/components/ProtectedRoute.tsx`): waits for `authReady`; no user → `/login`; axis mismatch → `/403`; missing capability → `/403`. Applied via `FeatureLayout = ErrorBoundary > ProtectedRoute > DashboardLayout`.
- **Layer 2 — `DashboardLayout`** second gate (`pathModuleAllowed`, capability deny-list, permissions) — **fail-open while `/me/context` is unloaded** (QE-006).
- **Layer 3 — component gates** `Can`/`useCan` (fail-open for feature-flags/capability-denied by design).
- **Portal gate** — `PortalLayout` + `usePortalAccess` for `/student-expenses/*`.
- All of this is **UI hiding only**; backend enforcement is asserted in code comments but is *requires backend verification* (QE-006, QE-007).

## 4. Auth / session architecture

Firebase email/password → `getIdToken(true)` → `POST /api/v1/auth/status` (role) → `GET /api/v1/access/me` (persona/capabilities) → `GET /api/v1/auth/permissions`. Axis resolution: server `role_axis` → Firebase `clearance_axis` claim → legacy role map (`src/shared/lib/axis.ts`, unit-tested). 401 (except auth endpoints) → `sessionExpired` + logout + Firebase `signOut()` → blocking modal. **No refresh-token endpoint call, no 401-retry/queue**; recovery relies on Firebase `onIdTokenChanged`. Token + user + role + permissions mirrored to `localStorage` (`ia_admin_*`) — QE-001. **Dev bypass**: if the Firebase API key contains `dummy`, mock admin/session is fabricated (`App.tsx:292-338`, `Login.tsx:101-145`) — QE-003. No cookies used for auth; no CSRF tokens (Bearer-header model).

## 5. Data, realtime, offline

- React Query is the only cache (5 min stale / 10 min GC; cache cleared on logout/account switch — good). No `useInfiniteQuery`; pagination conventions are mixed (`limit/offset`, `page/page_size`, `page/per_page`, client-side DataGrid paging over full fetches up to `limit:10000`).
- WebSocket singleton: reconnect 1 s→30 s jittered backoff, visibility/online reconnect, app ping 25 s / pong watchdog 45 s. Token sent **in WS URL query** — QE-002.
- Polling: 14 `refetchInterval` sites (3 s state-gated faculty session … 60 s stats) + 30 s `/health` heartbeat.
- **Offline: none.** No service worker (verified live: no SW registrations), no IndexedDB/local DB, no offline queue; `refetchOnReconnect:false`. Network loss = stale UI + heartbeat banner only.

## 6. Build / deploy / config

- `vite.config.ts` dev-proxies `/api` and `/ws` to `VITE_PROXY_TARGET`, **defaulting to the production API host if unset** — QE-020. Aliases `@, @features, @pages, @shared, @assets, @config, @store, @hooks`.
- Env names (values never recorded): `VITE_API_BASE_URL`, `VITE_WS_URL`, `VITE_PROXY_TARGET`, `VITE_FIREBASE_*` (6), code-only `VITE_FIREBASE_AUTH_EMULATOR_HOST`, `VITE_TENANT_BASE_DOMAIN`. CI generates `.env.production` from secrets (`*_STAGING` for dev).
- `index.html`: Google Fonts (4 families, render-blocking stylesheet), **no meta description, no CSP, no theme-color/OG, no noscript**; `public/_redirects` SPA fallback; **no `_headers`** → no repo-defined security headers (QE-005).
- CI light tier (PR/`school-dev`): lint + typecheck jobs. Heavy tier (`school-main` only): build + gitleaks. **Tests are never run in CI** (QE-010). Dependabot weekly.
- ⚠ `.env.example` (tracked) and `docs/operations/CI_CD_DEPLOYMENT_GUIDE.md:37,95` contain API-key-shaped values (redacted here) — QE-004. Local `.env*` files exist, are git-ignored and untracked (verified), non-empty.

## 7. Technical debt summary

| Debt | Impact |
|---|---|
| No route-level code splitting; 173 static imports in `App.tsx`; demo route `/pageflip-demo` shipped & unguarded | 6.3 MB main chunk for every user (QE-008, QE-009) |
| `src/hooks/useApi.ts` is a ~2100-line legacy god-hook; `src/pages/*` legacy duplicates shadow feature pages | Change risk, inconsistent patterns (pagination/error handling per module) |
| Duplicated per-module error-message helpers (kitchen's is the only complete one) | Inconsistent user-facing errors; blob errors unparsed |
| Raw-`fetch` bypasses of the shared client (no `X-Org-Unit`, some no timeout/abort) | Inconsistent scope/auth behaviour |
| `tsconfig.app.json` excludes tests; ESLint `ecmaVersion:2020` vs TS ES2023; Vite `__dirname` deprecation warning seen in test run | Toolchain drift |
| Root clutter: Python logo scripts, sample PDFs, many report `.md` files, stale `dist/` | Onboarding/review friction |
| MUI + Tailwind + Radix three styling systems; implicit breakpoints (no `createTheme.breakpoints`) | Inconsistent responsive behaviour |

## 8. Verified positives (keep)

Response-shape guards against HTML-as-JSON (`shared/lib/responseGuards.ts`); cache-clear on logout; DEV-gated token-free API logging in the shared client; **zero** `dangerouslySetInnerHTML`/`eval`; disciplined interval/listener cleanup (near-parity); server `role_axis` precedence over client role strings; one-time-secret UX (shown once, warned) for generated credentials; blob-download helpers use `noopener,noreferrer` in typed modules.



---

<!-- ═══ SCREEN-INVENTORY.md ═══ -->

# 📄 SCREEN-INVENTORY.md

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



---

<!-- ═══ FUNCTIONAL-TEST-CASES.md ═══ -->

# 📄 FUNCTIONAL-TEST-CASES.md

# Functional Test Cases — Design + Execution Status

**Designed:** 96 cases (TC-001…TC-096) · **Executed in this audit:** 9 (TC-001…TC-009, read-only only) · **Not run / blocked:** 87.

Legend: `PASS` = executed & met · `FAIL` = executed & defect observed · `PARTIAL` = executed, mixed · `NOT RUN` = designed, not executed (reason given) · `BLOCKED` = cannot execute without staging backend/accounts/seed data. **No case below marked PASS was unexecuted.**

Format per case: **ID · Module · Scenario · Preconditions/Test data · Steps · Expected · Actual · Status · Severity · Evidence · Automation candidate.** TC-001…009 are written out in full; TC-010…096 use the compact row form (all fields present, abbreviated).

## Executed cases (2026-12-17, localhost dev build, Node 22)

### TC-001 — Accounts dashboard loads authenticated, read-only
- **Module:** Accounts (`/dashboard/accounts`, `features/accounts/pages/AccountsDashboard.tsx`) · **Scenario:** Demo accounts user opens dashboard directly.
- **Preconditions:** Dev server `localhost:5173` + local backend running; pre-existing signed-in browser session (no credential entry performed by auditor; credentials not recorded).
- **Steps:** Open URL; wait for load; snapshot a11y tree; collect console errors + network list. No clicks on create/edit/pay controls.
- **Expected:** Dashboard renders KPIs/table; API `GET /api/v1/accounts/dashboard` 200; no uncaught errors.
- **Actual:** Rendered fully (voucher overview, cash/bank, recent vouchers table, pending actions). `accounts/dashboard`, `me/context`, `access/me`, `auth/permissions`, `me/capabilities`, `me/org-units`, `/health` all 200. Console errors: none.
- **Status:** PASS · **Severity:** — · **Evidence:** browser snapshot + network list this session (values redacted). · **Automation:** Playwright smoke (auth fixture) — P1 candidate.

### TC-002 — Existing unit/smoke suite passes
- **Module:** Repo tests · **Steps:** `npm test` (Vitest).
- **Expected:** All existing tests pass. **Actual:** 3 files / 17 tests passed in 3.26 s. **Status:** PASS · **Severity:** — (coverage risk is QE-010, not this case) · **Evidence:** terminal output this session. · **Automation:** already automated; must be wired into CI.

### TC-003 — Typecheck passes
- **Module:** Build · **Steps:** `npx tsc -b`. **Expected:** exit 0. **Actual:** exit 0 (no output). **Status:** PASS · · **Automation:** CI already runs it.

### TC-004 — Lint gate
- **Module:** Build · **Steps:** `npm run lint`. **Expected:** 0 errors. **Actual:** **0 errors, 563 warnings** (predominantly `no-explicit-any`, `react-hooks/exhaustive-deps` incl. logical-expression deps in `Students.tsx`/`Faculty.tsx`). **Status:** PASS-WITH-WARNINGS (gate passes; warning debt tracked as QE-018) · **Automation:** CI already runs it (warnings don't fail).

### TC-005 — Lighthouse accessibility/best-practices on Accounts
- **Module:** Accessibility · **Steps:** Lighthouse audit on live Accounts page (dev server).
- **Actual:** Accessibility **86**, Best Practices **100**, SEO **67**. Failures: `aria-progressbar-name`, `color-contrast`, `label-content-name-mismatch`, `list`, `listitem`, `meta-description`, invalid `robots-txt` (dev SPA fallback serves HTML for `/robots.txt`).
- **Status:** FAIL (defects confirmed live → QE-013/QE-015/QE-019) · **Severity:** P2/P3 · **Automation:** Lighthouse CI / axe-core in E2E (P1 candidate). *Note: performance category not benchmarked by this tool on dev server — no CWV claim made.*

### TC-006 — No console errors on Accounts load
- **Actual:** 0 error-level messages. **Status:** PASS · **Automation:** Playwright `console` listener.

### TC-007 — WebSocket connects and survives initial failures
- **Actual:** WS upgrade failed twice, then succeeded (101) on retry. **Status:** PARTIAL → QE-002/QE-017. Token-in-URL observed in network log (value redacted, not reproduced). · **Automation:** Playwright WS assertion + staging ticket-flow test.

### TC-008 — Session storage posture observation
- **Actual:** `localStorage` keys present: `ia_admin_token`, `ia_admin_user`, `ia_admin_role`, `ia_admin_permissions`, `intelliattend-theme`. No cookies, no sessionStorage, no service worker. **Status:** FAIL vs. security target (QE-001) — recorded as finding, not a functional failure. · **Automation:** E2E storage assertion.

### TC-009 — Heading semantics on Accounts
- **Actual:** 27 `h5/h6` elements, **no `h1`**; 1 unnamed `progressbar` (`aria-valuenow=0`); sidebar list structure invalid (`list`/`listitem` failures). **Status:** FAIL → QE-013. · **Automation:** axe-core.

## Designed, not executed (compact)

| ID | Module · Scenario | Preconditions / data | Steps (summary) | Expected | Actual / Status | Sev | Automation |
|---|---|---|---|---|---|---|---|
| TC-010 | Auth · valid login per axis (9 axes) | Staging, 1 user/axis | Login each; check landing route | Axis-correct dashboard | NOT RUN — only accounts session existed | P1 | Playwright matrix |
| TC-011 | Auth · wrong password | Any | Submit invalid creds | Friendly error, no session | NOT RUN (would need credential guessing lockout care) | P2 | Playwright |
| TC-012 | Auth · password reset email flow | Staging mail trap | Request reset; follow link; set new pwd; login | Success; old session dead | NOT RUN — no mail infra | P1 | E2E + mail stub |
| TC-013 | Auth · unknown-role account | Seeded unknown role | Login | Sign-out + access denied | NOT RUN | P2 | Playwright |
| TC-014 | Auth · `dummy`-key bypass absent in prod build | Prod build artifact | grep bundle for bypass strings; attempt mock login | No bypass path | NOT RUN — no prod build produced in audit | P0-if-present | CI bundle grep |
| TC-015 | Session · token expiry mid-use | Staging short TTL | Idle past expiry; click action | Single-flight refresh or expiry modal, no data loss | NOT RUN | P1 | Playwright clock |
| TC-016 | Session · logout clears storage+cache | Any axis | Logout; inspect localStorage/cache; Back button | Keys gone; no cached data leak | NOT RUN (auditor did not log out user's session) | P1 | Playwright |
| TC-017 | Session · org-unit scope cleared on logout | Multi-unit user | Set scope; logout; login as other user | No stale `X-Org-Unit` | NOT RUN → suspected fail (QE-001 c) | P1 | Playwright/API |
| TC-018 | Session · second tab logout sync | 2 tabs | Logout in tab A; act in tab B | Tab B expires gracefully | NOT RUN | P2 | Playwright |
| TC-019 | Routing · direct deep-link per axis (292 routes) | 9 axis users | Open each route URL cold | Renders or 403, never blank/crash | NOT RUN (only `/dashboard/accounts` opened) | P1 | Playwright crawl |
| TC-020 | Routing · wrong-axis deep link | Faculty user | Open `/dashboard/accounts` | 403 page | NOT RUN — BLOCKED (single-axis session) | P1 | Playwright |
| TC-021 | Routing · browser Back/Forward across axes | Any | Navigate A→B→Back→Forward | Correct screens, no stale privileged data | NOT RUN | P2 | Playwright |
| TC-022 | Routing · refresh on every route type | Any | F5 on list/detail/form | State restored sensibly; no resubmit | NOT RUN | P1 | Playwright |
| TC-023 | Routing · unknown path | Any | `/nope` | 404 page | NOT RUN (code: `*→/404` ✓ by inspection) | P3 | Playwright |
| TC-024 | Accounts · voucher create happy path | Staging tenant + heads | Create payment voucher; approve; post | Balances move once; audit row | BLOCKED — mutating; needs seed/reset | P0-path | API + E2E |
| TC-025 | Accounts · duplicate voucher submit (double-click/retry) | Staging | Double-submit create/post | Exactly one posting (idempotency) | BLOCKED | P0-path | API test |
| TC-026 | Accounts · voucher cancel after post | Staging | Post then cancel | Rejected or reversing entry; ledger consistent | BLOCKED | P1 | API test |
| TC-027 | Accounts · negative/zero amounts, overflow | Staging | Boundary amounts | Validation errors, no corruption | BLOCKED | P1 | API + form tests |
| TC-028 | Accounts · cheque lifecycle transitions | Staging | receive→send→clear/return | Only legal transitions; history appended | BLOCKED | P1 | API test |
| TC-029 | Accounts · fuel entry + masters toggle | Staging | Entry; toggle master; report | Report totals match entries | BLOCKED | P2 | E2E |
| TC-030 | Accounts · ledger export correctness | Seeded ledger | Export CSV/XLSX/PDF | Totals = on-screen; no truncation at large N | NOT RUN | P2 | API + snapshot |
| TC-031 | Accounts · receipt/voucher PDF download authz | 2 tenants/accounts users | Fetch other's voucher PDF by id | 403/404 (backend) | BLOCKED — backend verification (QE-007) | P0-path | API security test |
| TC-032 | Fees · dues list + student ledger | Seeded fees | Open fees; pick student | Dues/ledger agree | BLOCKED | P1 | E2E |
| TC-033 | Fees · receipt generation | Seeded payment | Generate receipt PDF | Correct payer/amount/head | BLOCKED | P1 | E2E |
| TC-034 | Student-expenses · deposit entry + receipt | Staging portal user | Create deposit; open receipt | Receipt matches; balances update | BLOCKED (mutating) | P1 | E2E |
| TC-035 | Student-expenses · payback approve→pay | Staging | Approve then pay | Single terminal state; dup-pay rejected | BLOCKED | P1 | API test |
| TC-036 | Student-expenses · portal forbidden user | Non-portal role | Open `/student-expenses/*` | Redirect to portal login | NOT RUN — BLOCKED (needs 2nd axis user) | P1 | Playwright |
| TC-037 | Stores · purchase→stock→sale flow | Staging | Purchase inward; sale outward | Stock qty consistent | BLOCKED | P1 | API/E2E |
| TC-038 | Stores · negative stock guard | Staging | Oversell item | Rejected with error | BLOCKED | P2 | API test |
| TC-039 | Hostel · allocation/release lifecycle | Staging | Allocate seat; release | Availability recomputes | BLOCKED | P2 | E2E |
| TC-040 | Hostel · attendance mark/bulk | Staging | Mark roster; reopen | Marks persist; summary matches | BLOCKED | P2 | E2E |
| TC-041 | Kitchen · meal-plan generate→approve→lock | Staging | Full chain | Lock prevents edits; shortages computed | BLOCKED | P2 | E2E/API |
| TC-042 | Kitchen · purchase receipt approve | Staging |-goods receipt→approve | Stock increases once | BLOCKED | P2 | API test |
| TC-043 | Faculty · session start/OTP/terminate | Faculty user + board sim | Start session; read OTP; terminate | Attendance window opens/closes; OTP matches | BLOCKED — needs board/backend sim | P1 | E2E + WS test |
| TC-044 | Faculty · attendance submit → admin visibility | Faculty + academic users | Submit attendance; view as admin | Same figures both sides (cross-platform) | BLOCKED | P1 | Integration test |
| TC-045 | Faculty · resource upload types/sizes | Faculty user | Upload allowed + oversize/disallowed | Accept/reject correctly (server-enforced) | BLOCKED (mutating upload) | P2 | API test |
| TC-046 | Student-self · timetable/attendance/resources view | Student user | Open each axis page | Own data only | BLOCKED (needs student session) | P1 | Playwright |
| TC-047 | Student-self · leave apply/cancel | Student user | Apply; cancel | Status transitions legal | BLOCKED (mutating) | P2 | E2E |
| TC-048 | HOD · department scoping | HOD user | View students/faculty | Only own department | BLOCKED | P1 | API security test |
| TC-049 | Oversight · cross-department visibility | Principal user | Open dept/student detail | Read access per policy | BLOCKED | P2 | Playwright |
| TC-050 | Platform · institution create/setup wizard | super_admin staging | Full setup → publish | Tenant usable; no prod leakage | BLOCKED | P1 | E2E (staging only) |
| TC-051 | Platform · `institution_id` tampering | super_admin + 2 tenants | Call API with other's id | Backend 403 (IDOR check) | BLOCKED — backend verification QE-007 | P0-path | API security test |
| TC-052 | Platform · support-session impersonation scope | Staging | Start support session | Scoped, audited, expiring | BLOCKED | P1 | API/E2E |
| TC-053 | SmartBoards · provision + temp password display | Staging | Provision board | Password shown once; board logs in | BLOCKED | P1 | E2E |
| TC-054 | SmartBoards · reset-password (safe path) | Staging board | Reset via admin UI | Same email, new pwd; device re-registers (per server AGENTS.md rule) | BLOCKED | P1 | Integration |
| TC-055 | SmartBoards · firmware upload (.exe) validation | Staging | Upload wrong-type/oversize file | Rejected server-side | BLOCKED (high-value target QE-012) | P1 | API security test |
| TC-056 | SmartBoards · emergency dispatch | Staging board | Send emergency; board receives via WS | Delivered once; ack tracked | BLOCKED | P1 | WS integration |
| TC-057 | Notifications · create → bell → preferences | 2 users | Send; receive; disable type | Delivery respects prefs; unread clears | BLOCKED (sending = mutation) | P2 | E2E/WS |
| TC-058 | Notifications · WS down → poll fallback | Any | Block WS; wait ≤60 s | Fresh data via polling/heartbeat banner | NOT RUN | P2 | Playwright route-block |
| TC-059 | Reports · run/export definitions | Any analyst | Run report; export CSV/XLSX | Rows match screen; large-N complete | NOT RUN | P2 | API test |
| TC-060 | Reports · catalog export auth/scope | Analyst | Export via raw-fetch path | Same scope as UI (X-Org-Unit) | NOT RUN — suspected scope gap (API-AUDIT) | P2 | API test |
| TC-061 | Attendance admin · large-range fetch (limit 10000) | Seeded large tenant | Open attendance range | Paginated/virtualised; no freeze | NOT RUN | P2 | Perf test |
| TC-062 | Timetable · drag-drop move slot | Admin user | Drag period; save | Persisted; clashes rejected | BLOCKED (mutating) | P2 | E2E DnD |
| TC-063 | Timetable · keyboard-only move slot | Admin user | Keyboard alternative to DnD | Achievable without pointer | NOT RUN — suspected FAIL (QE-014) | P1-a11y | Manual + axe |
| TC-064 | Profile · avatar upload bounds | Any user | >2 MB / non-image file | Rejected client-side | NOT RUN (mutating profile) | P3 | E2E |
| TC-065 | Profile · password change re-auth | Any user | Change pwd wrong/current | Re-auth enforced | NOT RUN | P2 | E2E |
| TC-066 | Settings · institution profile update | Admin | Edit + save | Persisted; other tenant unaffected | BLOCKED | P2 | E2E/API |
| TC-067 | Validation · empty required fields (all forms) | Any | Submit blanks | Inline errors; no request or 422 handled | NOT RUN (systematic sweep needed) | P2 | E2E sweep |
| TC-068 | Validation · oversize strings/unicode/emoji | Any | Boundary inputs in name/remark fields | No crash; safe rendering (no HTML injection) | NOT RUN | P2 | API/E2E + XSS probe (staging) |
| TC-069 | Validation · negative currency/qty | Accounts/Stores | −1, 0, 1e9 amounts | Rejected/clamped per policy | BLOCKED | P1 | API test |
| TC-070 | Network · API timeout (>15 s) | Throttled staging | Slow endpoint | Error state ≤ timeout; retry safe (no dup POST) | NOT RUN | P1 | Playwright route-delay |
| TC-071 | Network · 500 from API | Mock/staging fault | Force 500 on dashboard | Error banner; shell survives; cache not poisoned | NOT RUN | P2 | Route-block |
| TC-072 | Network · offline→online recovery | Any | Go offline; restore | Heartbeat flips; RQ refetch per policy; no silent loss | NOT RUN | P2 | Playwright offline |
| TC-073 | Network · duplicate-query storm on login | Any | Login; count bootstrap calls | 1× status/access/permissions (no dup loops) | NOT RUN (live: each called once ✓ observed) | P3 | Network assert |
| TC-074 | Race · switch org-unit mid-flight | Multi-unit user | Switch scope during load | No cross-scope data bleed | NOT RUN → risk (no request-tagging evidence) | P1 | E2E race |
| TC-075 | Race · edit same record in 2 tabs | Any | Save both tabs | Conflict detected (version/409) or last-wins documented | BLOCKED | P2 | E2E |
| TC-076 | Empty states · zero-data tenant pages | Fresh tenant | Open dashboards/lists | Empty states, no NaN/crash | NOT RUN | P2 | Playwright |
| TC-077 | Large data · 2000-student list render | Seeded | Open Students | Virtualised/paged; input usable | NOT RUN (code fetches 2000 client-side QE-017) | P2 | Perf/E2E |
| TC-078 | Responsive · 360px mobile shell+tables | Chrome device emulation | Accounts/hostel/kitchen pages | No clipped actions; cards/scroll OK | NOT RUN in audit (viewport 1086px only) | P2 | Playwright devices |
| TC-079 | Responsive · 768px tablet | Emulation | Dashboards + dialogs | Layout intact; touch targets ≥44px | NOT RUN | P2 | Playwright |
| TC-080 | Responsive · 200% zoom / 320px reflow | Browser zoom | Key flows | No 2D-scrolling content loss (WCAG 1.4.10) | NOT RUN | P2 | Manual |
| TC-081 | Keyboard · full login flow | Keyboard only | Tab/Enter through login | Visible focus; operable; errors announced | NOT RUN | P1-a11y | Manual + axe |
| TC-082 | Keyboard · dialog open/Escape/focus return | Any dialog | Open; Esc; close | Focus trapped then returned; labelled | NOT RUN — dialogs unlabelled by inspection (QE-013) | P1-a11y | Manual + axe |
| TC-083 | Screen reader · dashboard + voucher table | NVDA/VoiceOver | Navigate landmarks/headings/table | Names/roles/states correct | NOT RUN — heading order defect already live (TC-009) | P1-a11y | Manual SR pass |
| TC-084 | Screen reader · form errors announced | Any form | Submit invalid | `aria-describedby`/live region errors | NOT RUN | P2-a11y | SR pass |
| TC-085 | Motion · `prefers-reduced-motion` | OS setting on | Load Reveal-heavy pages | Animations reduced/off | NOT RUN — 1 guarded site by inspection (QE-015) | P2-a11y | Emulation |
| TC-086 | Contrast · primary buttons & status colours | Theme audit | Measure all button/chip states | ≥4.5:1 normal, ≥3:1 large | FAIL by computation (2.49:1) QE-015 — live Lighthouse also flagged | P2-a11y | axe + manual |
| TC-087 | Browsers · Chrome current | Desktop Chrome | Smoke axes | Works (reference browser) | PARTIAL — Chromium in-app browser only | P2 | BrowserStack/Playwright |
| TC-088 | Browsers · Edge / Firefox / Safari | Real engines | Smoke + uploads + WS | No engine-specific breakage | NOT RUN — no browserslist/support matrix exists (QE-019) | P2 | Playwright/WebKit |
| TC-089 | Storage · cookies blocked/3p-restricted browser | Safari-like settings | Login + WS | Session still works (Bearer model) | NOT RUN | P3 | Playwright |
| TC-090 | Storage · localStorage full/blocked | Any | Simulate quota error | Graceful degradation, not crash loop | NOT RUN | P3 | Playwright |
| TC-091 | Lifecycle · tab close/reopen mid-session | Any | Close during poll/WS | No orphaned server sessions beyond TTL | NOT RUN | P3 | Manual |
| TC-092 | Lifecycle · browser restart restores session | Any | Restart browser; open app | Firebase persistence + bootstrap OK; expiry sane | NOT RUN | P2 | Manual |
| TC-093 | Security · XSS probe in text fields (staging) | Staging only | `<img onerror>` etc. in names/remarks | Rendered inert everywhere incl. PDF flip-book/DOCX preview | BLOCKED — staging-only probe (QE-011) | P1 | ZAP/manual staging |
| TC-094 | Security · receipt/PDF URL tampering | 2 users staging | Swap ids in download URLs | Backend denies | BLOCKED (QE-007) | P0-path | API security |
| TC-095 | Security · clickjacking headers on prod | Prod-like preview | Check `X-Frame-Options`/CSP frame-ancestors | Framing denied | NOT RUN — no `_headers` in repo (QE-005); dev server headers observed: none of these | P2 | Header check in CI |
| TC-096 | Perf · repeat navigation memory | Accounts↔Ledger ×20 | Heap snapshots | No persistent growth | NOT RUN (single load only; WS listener asymmetry noted QE-017) | P3 | Playwright heap |

**Counts:** PASS 4 (TC-001, 002, 003, 006) · PASS-WITH-WARNINGS 1 (TC-004) · PARTIAL 1 (TC-007) · FAIL 3 (TC-005, 008-as-finding, 009) · NOT RUN/BLOCKED 87.



---

<!-- ═══ API-AUDIT.md ═══ -->

# 📄 API-AUDIT.md

# API & Backend Integration Audit

**Method:** every frontend call site traced to the shared client or raw `fetch`. Counts: **724 call-site hits**; **239 unique literal `/api/v{1,2}/…` path strings**, plus ROOT-relative and generic-helper expansions (`accounts`, `stores`, `student-expenses`, `hostel`, `kitchen`, `platform` typed modules and generic `write(path)` helpers) → **≈450–550 distinct method+path templates** (estimate; per-module inventory below is authoritative). One live corroboration: `GET /api/v1/accounts/dashboard`, `/me/context`, `/me/capabilities`, `/me/org-units`, `/access/me`, `/auth/permissions`, `/health` all returned 200 in this session. Backend source (`IntelliAttend-Server/backend/main.py:1154` "Accounts management — /api/v1/accounts/* (module-gated)") corroborates the accounts prefix. **All backend authorisation/validation behaviour below is "requires backend verification" unless marked observed.**

## 1. Client architecture

- **Single Axios instance** `src/config/apiClient.ts`: `baseURL` from `VITE_API_BASE_URL` (empty ⇒ Vite dev proxy), **timeout 15 s**, `Content-Type: application/json`. Re-exported at `shared/lib/apiClient.ts:1`. No second `axios.create` except disabled mock adapter.
- **Request interceptor** (`apiClient.ts:39-51`): `Authorization: Bearer <zustand token>`, `X-Org-Unit: <localStorage ia_active_org_unit>`. No request-id, no CSRF header.
- **Response interceptor** (`:54-98`): 401 (except `/auth/status|verify`) ⇒ `sessionExpired=true` + `logout()` + Firebase `signOut()`; 403 deliberately **not** globally redirected; DEV-only warn (no headers/bodies — good). **No retry, no refresh, no queue.**
- **React Query** (`config/queryClient.ts`): stale 5m / GC 10m, `refetchOn{Focus,Mount,Reconnect}: false`, `retry: 1` (mutations 0). `resetQueryCache()` on logout/switch. **Cancellation:** almost no query passes `signal` — in-flight requests are not aborted on unmount except via cache reset (QE-017).
- **Raw-`fetch` bypasses** (no interceptor ⇒ no `X-Org-Unit`, mostly no timeout): auth bootstrap (`App.tsx:207-411` *has* 10 s abort; `Login.tsx:157,187,227` does **not**), report-catalog export (`ReportCatalog.tsx:71-82`, un-encoded `selected` interpolation), board release check (`SmartBoardDownload.tsx:27-49`, unauthenticated + mock fallback data on error), presigned-URL fetches (`ResourcePreview`, `PdfFlipBook` *has* abort, faculty/student resource pages).

## 2. Endpoint inventory by module (method + path template → defining file)

Auth/core: `POST /api/v1/auth/status {token}` (App.tsx:361, Login.tsx:157) · `GET /api/v1/access/me` (App.tsx:381) · `GET /api/v1/auth/permissions` (App.tsx:408) · `GET /api/v1/me/context`, `GET /api/v1/me/org-units`, `PUT /api/v1/institution/profile` (useMeContext.ts:106,116,133) · `GET /api/v1/me/capabilities` (useCapabilities.ts:16) · `GET /health`, `GET /api/v1/health` 5 s (useApiHeartbeat.ts:15,19) · access admin CRUD `/api/v1/access/{role-assignments,users,hostels,stock-locations}` (useAccess.ts) · `POST /api/v1/artifacts` multipart 180 s + `GET /artifacts/{id}/url` (useArtifacts.ts:19,42).

Legacy admin v2 (`src/hooks/useApi.ts` + `adminService.ts`, ~90): students/faculties CRUD + `reset-device`/`toggle-status` · sessions CRUD + active + `PUT …/attendance` · dashboard stats/trends/day-view · timetable-slots CRUD+override · settings · calendar sources/holidays/day · planning grids+periods CRUD · exam-sessions/series CRUD · authority-documents + `validate|publish|reject` · calendar actions/day-tasks CRUD+status · holidays bulk · rooms CRUD · smartboards CRUD/notify/command/provision/reset-password/status/room/push-update-all · sections/enrollments/departments CRUD · syllabus regulations/subjects/semester/completion/progress · allocations CRUD+bulk.

Feature v1 hooks: academics (grade-scales, report-cards, transcript) · admissions (CRUD+act+enrol) · discipline (records, exit-blocking, resolve) · exams (types/cycles/subjects/register/seating/marks/evaluate/act) · exits (clear-dues/clearances/act/issue) · fees (catalogue/structures/ledger/{studentId}/dues, `POST receipts|agreements|refunds`) · hod/* (10 GETs) · principal/* (10 GETs incl. security/events) · progression (promotions/transfers/bulk/act/alumni) · leaves (`GET/PATCH /api/v2/admin/leaves…`) · messaging (dnd, sms, campaigns) · integrations (webhooks, api-keys CRUD) · reporting (definitions, run, views) · notifications (list/get/create/status, user inbox read/ack/dismiss, preferences, metrics, admin push) · faculty-self (`/api/v1/faculty/*` incl. sync, cohorts, timetable, resources+upload+presigned+push, sessions/history, attendance-summary, reports/*, leaves, start_session, refresh_otp; `POST /api/v1/session/{terminate}`, `GET current-state`) · student-self (`/api/v1/student/{profile,timetable,attendance,attendance/detail,resources,leaves…}`) · resources (`my-resources`, `college-resources`, upload, presigned-url, push-to-*, admin/all, restore, hard-delete) · media-push (`/api/v2/admin/media-push/*`, 9 calls) · board (`GET /api/v1/board/{versions,release/latest,download/latest}`, `POST …/upload-update`) · slot-definitions (`GET/PUT /api/v1/admin/slot-definitions`) · transport tap-events · reports pages (`daily-summary`, `student-details`, `range-summary`, `attendance-export` blob).

Typed modules (ROOT-prefixed, helpers `get/mutate/download`):
- **Accounts** `ROOT=/api/v1/accounts` (api.ts:49): settings, account-heads, accounts CRUD, ledger branches/report/export/print/transaction, dashboard, vouchers CRUD+entry/approve/post/cancel/next-number/config/parties/export/pdf, payee-types CRUD+toggle/default, vehicles+vehicle-expenses (approve/entry/config/report/pdf/excel/export), fuel-entry (config/report/list/summary/entry/cancel/pdf/excel/export), fuel-reports, fuel-masters CRUD+toggle, fuel-entries+approve, cheques (CRUD/transition/firms/students/to-be-cleared/sent-for-clearance/receive/clearance-history/update-status/return-reasons/receipt/receipt-pdf/generate-receipt/returned/export/print), reports/{type}, notifications settings/history, audit. **≈95 templates.**
- **Stores** `ROOT=/api/v1/stores` (api.ts:14): config, categories/items/suppliers/locations/units/customers/tax-rates CRUD, documents (submit/approve/confirm-inward/cancel/print/export), stock+movements, dashboard, reports+export. **≈35.**
- **Student-expenses** `ROOT=/api/v1/student-expenses` (api.ts:17): config, categories, dashboard, students, deposits (+cancel/receipt-pdf/export), transactions (+cancel/receipt-pdf/export), paybacks (+approve/pay/receipt-pdf/export), mess-attendance (mark/bulk/scan), reports+export. Portal: `/student-expenses/portal/users` CRUD+activate/deactivate/reset-link (portalApi.ts; `id` un-encoded here vs encoded elsewhere).
- **Hostel** (`/api/v1/hostel`, `…/operations`, `…/attendance`, `…/plans`): hostels/students/blocks/floors/categories/rooms/seats CRUD via generic EntityManager, availability/dashboard/allocations, attendance roster/summary/history+marks, temporary-beds/guests/guest-allocations+check-in/out/expire, purchases, plans CRUD+image PUT multipart.
- **Kitchen** (`/api/v1/kitchen`): meal-sessions, lookups, masters/* (7 generic CRUD), members, meal-counts(+generate/confirm), menus+items, recipes+versions+publish, meal-plans (generate-day/generate-requirements/apply-menu/approve/lock), shortages, stock+ledger, purchase-plans (approve/reject/from-shortages), receipts+approve, issues/consumption/wastage (+post each), dashboard, reports/*, audit-events. **≈70.**
- **Platform** (`/api/v1/platform`, `…/setup`): dashboard, institutions CRUD+modules/profile/status/users/lifecycle/personas/roles/groups/tokens(+revoke)/module-seats/subscription/domains/usage/clients/capabilities/functions, catalog/templates/permissions/capabilities, support-sessions(+close), org-presets/org-structure(+preset/assignments/bundles/transfer/units/resource), plans, fleet, audit(+rows), storage/r2 status+objects, setup drafts/preview/publish/operators(+reset-password/revoke). **≈80.**

WebSocket: `WS {VITE_WS_URL|/ws}?token=…` and `?session_id=…&token=…&token_type=firebase` (websocketService.ts:163-174). No SSE.

## 3. Integration defects (evidence-based)

| # | Defect | Evidence | Impact |
|---|---|---|---|
| A1 | No 401 refresh/retry/queue; interceptor logs out + Firebase signOut | apiClient.ts:54-98 | Mid-task expiry loses work context; WS refresh then has no user |
| A2 | Mutations mostly lack idempotency (exception: student-expenses sends `idempotency_key` **body field**, not header — different modules have none) | student-expenses/utils/format.ts:27-28; accounts/stores `mutate` helpers | Double-click/retry double-post risk for vouchers/paybacks/deposits (TC-024/025) |
| A3 | No request cancellation (`signal`) on shared-client calls | grep: only App bootstrap + PdfFlipBook | Wasted work; race on scope-switch (TC-074) |
| A4 | Inconsistent timeouts: 15 s global; only artifacts/faculty-resources override 180 s; media-push/board-upload/resources/hostel-image inherit 15 s | useArtifacts.ts:21; useMediaPush.ts:17; UpdateManagement.tsx:82 | Slow-link upload aborts |
| A5 | Three pagination conventions + client-side paging over huge fetches (`limit:2000` students, `1000` sessions, `10000` attendance, `5000` fuel) | useApi.ts:322,2116; Students.tsx:40; AdminAttendance.tsx:520 | Perf + over-exposure of data to browser |
| A6 | Error-detail rendering duplicated per module; `detail.replaceAll('_',' ')` hides error codes; blob-download errors unparsed (except HOD reports) | accounts/api.ts:66-78 et al.; DepartmentReports.tsx:359-362 | Misleading errors; failed exports look empty |
| A7 | Raw-fetch bypasses miss `X-Org-Unit`/timeout (report export, board release, login bootstrap) | ReportCatalog.tsx:71; SmartBoardDownload.tsx:49; Login.tsx:157+ | Wrong-scope exports; hanging login |
| A8 | SessionExpiredGuard always routes to `/login`, even portal sessions | SessionExpiredGuard.tsx:39 | Portal users land on wrong login |
| A9 | Board release check falls back to **mock data** on error | SmartBoardDownload.tsx:67-76 | UI can present fictitious release info |
| A10 | `useMeContext` retry:1 + global no-refetch-on-mount ⇒ minutes-stale dashboards after in-app navigation | queryClient.ts:8-11 | Stale-data confusion (freshness vs perf trade-off undocumented) |
| A11 | Presigned URLs cached in-memory Map without expiry/eviction | ResourcePreview.tsx:165-249 | Stale links fail late/silently in long sessions |
| A12 | Vite test-run warning: `__dirname` in vite.config.ts:15 unsupported by future native config loader | vitest output this session | Future build breakage |

## 4. Auth expectations per endpoint class (to verify on backend)

Bearer Firebase JWT on all `/api/v1/**` + `/api/v2/admin/**` (except `board/release|download/latest` fetched unauthenticated — verify intended). Tenant = JWT claims + server context; `X-Org-Unit` selects scope **client-supplied** (backend must bind to caller memberships — QE-007). Platform endpoints additionally accept client-supplied `institution_id` and hard-coded slugs (`'default'` Allocation.tsx:128, `'mrcet'` DepartmentAllocation.tsx:117, RoomManagement.tsx:91) — backend must ignore/validate against caller tenant. Receipt/PDF/export GETs take bare ids — IDOR checks are backend's (TC-031/094).



---

<!-- ═══ SECURITY-AUDIT.md ═══ -->

# 📄 SECURITY-AUDIT.md

# Security Audit (OWASP ASVS / WSTG-aligned, source-based)

**Classification key:** **CONFIRMED** = directly evidenced in frontend source/observed live · **POTENTIAL** = evidenced pattern, exploitability depends on backend/missing sink · **DESIGN WEAKNESS** = poor practice, no confirmed exploit · **REQUIRES BACKEND VERIFICATION** = cannot be decided from this repo · **NOT ASSESSED** = needs infra not available in this phase. **No server-side authorisation is claimed secure from frontend code.** No production testing, no exploitation, no real-account abuse was performed. Secret values are never reproduced (presence/file/line only). Full defect records: `BUG-TRACKER.md`.

## Findings summary

| ID | Finding | Class | Severity |
|---|---|---|---|
| QE-001 | Firebase ID token + user/role/permissions mirrored to `localStorage`; org-unit scope not cleared on logout | CONFIRMED (storage) / POTENTIAL (theft needs XSS) | **P1** |
| QE-002 | WebSocket token in URL query string (`?token=`, `?session_id=&token=`) | CONFIRMED | **P1** |
| QE-003 | `dummy`-API-key dev bypass fabricates mock admin/session (prod code paths) | CONFIRMED (conditional on env) | **P1 if ever built with such a key; P2 posture now** |
| QE-004 | API-key-shaped values in tracked `.env.example` + ops doc | CONFIRMED (presence) | P2 |
| QE-005 | No CSP/security headers (`_headers` absent, no meta CSP); dev response had no `X-Frame-Options`/CSP | CONFIRMED (repo) / prod requires verification | P2 |
| QE-006 | Client authZ gates fail-open pre-load; permission fallback grants admins full list on 404 | CONFIRMED (client) / backend REQUIRES VERIFICATION | P1-path |
| QE-007 | Client-supplied tenant selectors: `X-Org-Unit` localStorage string, `institution_id` params, hard-coded slugs `'default'`/`'mrcet'`; bare-id receipt/PDF downloads | POTENTIAL IDOR — backend decides | **P0-path until verified** |
| QE-010 | Tests absent from CI (quality-gate weakness, DevSecOps) | CONFIRMED | P2 |
| QE-011 | DOCX preview via `docx-preview` renderAsync; PdfFlipBook `innerHTML` with unescaped `src` (currently local canvas URLs) | POTENTIAL XSS surface | P2 |
| QE-012 | Upload validation client-side absent on several paths incl. board `.exe` firmware; avatar/AttachmentField do enforce | CONFIRMED (client) / backend REQUIRES VERIFICATION | P1-path |
| QE-013 | Dialogs/icon-buttons unlabelled (a11y-security overlap); ungated payload logging `SlotDefinitions.tsx:516,570-579`, `FacultyResources.tsx:355` | CONFIRMED | P3/P2 |
| — | `dangerouslySetInnerHTML`/`eval`/`new Function`: **none found** | CONFIRMED absent | positive |
| — | CSRF: Bearer-header auth, **no cookies/`withCredentials`/CSRF tokens** ⇒ classic CSRF not applicable *as written*; risk shifts to XSS→token theft. If backend ever accepts cookies, client has no defence | CONFIRMED (client) | Info/P3 |
| — | `window.open('_blank')`: 16 sites; 8 with `noopener,noreferrer`, rest rely on browser-implied noopener; 1 JS anchor without `rel` (VoucherDetail.tsx:150) | CONFIRMED | P3 |
| — | Dependency vulns: **NOT ASSESSED** — `npm audit` not run in this audit (would need registry/network decision); run in CI instead | NOT ASSESSED | — |
| — | Guardian enumeration / student-linking / parent receipt access | **N/A — module absent in this repo** (staff panel) | — |
| — | TLS/HTTPS: dev proxy `secure:!isLocal`; production `VITE_API_BASE_URL` must be https — deployment verification required | REQUIRES VERIFICATION | — |
| — | Session concurrency / token reuse after logout: logout clears keys + cache + Firebase signOut client-side (authStore.ts:138-160); server-side revocation unobservable from frontend | REQUIRES BACKEND VERIFICATION | — |
| — | Deep-link route validation: client gates only (ProtectedRoute) — direct API calls bypass UI entirely | CONFIRMED (client-only) | covered by QE-006/007 |

## Detail

### QE-001 — Token in localStorage (ASVS 3.x session storage)
`authStore.ts:84-96` hydrates token/user/role/permissions from `localStorage`; writers at `:112-135` (`ia_admin_token` etc.); direct reads/writes outside store: WS service (`websocketService.ts:113,124,142,231`), report export (`ReportCatalog.tsx:73`), portal login double-write (`StudentExpensesLogin.tsx:62-65`). **Live-observed** (`Object.keys(localStorage)`). Any XSS anywhere (see QE-011 surfaces) ⇒ full session theft; tokens persist across browser restarts; shared-machine exposure. Sub-issue (c): `logout()` does **not** remove `ia_active_org_unit` (`scope.ts:7-24` vs `authStore.ts:140-144`) — stale scope bleeds into next account on same browser. *Remediation:* httpOnly cookie session or in-memory token with Firebase-owned persistence only; clear scope on logout. *Regression:* E2E asserting no token keys in localStorage after login; TC-016/017.

### QE-002 — WS token in URL (ASVS 3.4/6.x)
`websocketService.ts:165-172` builds `?token=…` / `?session_id=…&token=…&token_type=firebase`. URLs land in proxy/browser/agent logs and history (**observed live in devtools network list; value redacted everywhere in this audit**). Server repo already has `POST /api/v1/websocket/ticket` for board clients (`IntelliAttend-Server/backend/main.py:762-775`) — reuse that pattern (short-lived ticket) for the web client too. *Regression:* TC-007 + network-log assertion.

### QE-003 — Dummy-key mock bypass in shipped code paths
`App.tsx:292-338` and `Login.tsx:101-145`: if `VITE_FIREBASE_API_KEY` contains `dummy`, fabricate mock user/token (`mock-token`), role-from-email, full permissions, `authReady=true`. Mitigations present: mock-API import disabled (`main.tsx:5`), stale mock keys purged (`main.tsx:10-16`). Dormant today **iff** no deployed build uses a dummy key — that condition is one env mistake away. *Remediation:* strip behind `import.meta.env.DEV` + tree-shaking guard, or remove; CI bundle grep (TC-014). Classify P1-path (auth bypass *if* condition met), currently P2.

### QE-004 — Key-shaped values in tracked files
`.env.example:1` and `docs/operations/CI_CD_DEPLOYMENT_GUIDE.md:37,95` (presence only; local `.env*` files are git-ignored/untracked — verified via `git ls-files`/`status --ignored`). Firebase web API keys are identifiers, but restricting them by referer/API in Google Cloud and replacing tracked values with placeholders removes ambiguity and audit noise. `.gitleaks.toml` + gitleaks CI (main-only) exist — good; extend scan to docs/examples.

### QE-005 — Security headers / CSP
No `public/_headers`, no CSP meta, no `X-Frame-Options`/`frame-ancestors` in repo. Dev-server response headers observed: `Content-Type`, `Cache-Control: no-cache`, `ETag` only. Cloudflare Pages may inject defaults — **verify on a prod-like deployment** (TC-095), don't assume. Clickjacking + XSS-defence-in-depth gap.

### QE-006 — Fail-open client authZ (UI-only by design, verify backend mirrors it)
`ProtectedRoute` axis/capability checks; `Can`/`CanCapability`/`CanFeatureFlag` deny-only semantics; `DashboardLayout` second gate + sidebar projection skip checks when context empty (`useMeContext.ts:347-380`, `DashboardLayout.tsx:371-415`); admins with empty permissions treated as fully permitted in sidebar; **404 on `/auth/permissions` ⇒ hard-coded full permission list installed client-side** (`App.tsx:415-449`, duplicated in `Login.tsx`). All bypassable by editing JS/localStorage — acceptable *only if* every API independently enforces. That is the single most important backend verification in this audit (test alongside TC-019/020/048/051).

### QE-007 — Tenant/institution isolation (highest verification priority)
Selectors are client-controlled: `X-Org-Unit` arbitrary string from localStorage (code comments claim backend re-verifies membership — `scope.ts:3-5`); `institution_id` in platform/portal calls; hard-coded slugs `'default'` (Allocation.tsx:128,154) and `'mrcet'` (DepartmentAllocation.tsx:117,143; RoomManagement.tsx:91); bare `{id}`/`{studentId}` in fee ledger, student details, voucher/cheque/deposit receipt PDFs and exports. **A P0 exists iff backend trusts any of these.** Frontend alone cannot confirm or clear it → staging API security tests TC-031/048/051/094 are release-gating. Guardian cross-student access: module absent here (see README scope correction); equivalent staff-surface IDOR is the risk.

### QE-011 — Rendering surfaces
Zero `dangerouslySetInnerHTML`/`eval`. Residual: DOCX→HTML via `docx-preview.renderAsync` on fetched presigned documents (`ResourcePreview.tsx:333-339`) — sanitisation depends on library; PdfFlipBook `innerHTML` templates (`PdfFlipBook.tsx:87-121`) escape title/category but interpolate `src` unescaped (currently `canvas.toDataURL` only — safe as written, fragile if reused with URLs). Validate with staging XSS probes (TC-093) incl. malicious DOCX fixture.

### QE-012 — Upload/download
Client validation present: artifacts picker (accept+10 MB+≤5 files, `AttachmentField.tsx`), avatar (≤2 MB image), faculty-resources (accept list only, no size). Absent: shared artifacts hook itself, resources upload, media-push, hostel plan image (comment claims 2 MB, code doesn't enforce — `useHostelPlans.ts:87-93`), and **`POST /api/v1/board/upload-update` (.exe firmware, no ext/size/signature check client-side, `force=true` hard-coded)** — highest-value target; server MUST verify signature/type/size. Presigned-URL previews fetch without auth header (correct) but cache indefinitely per session (API-AUDIT A11). Receipt downloads use sound blob helpers in typed modules; one anchor lacks `rel=noopener` (VoucherDetail.tsx:150).

### Positives verified
No literal secrets in `src` (Firebase config env-driven, `firebase.ts:4-11`); DEV-gated token-free API logging in shared client; one-time-secret UX for generated passwords/API keys with "copy now" warnings; password change re-authenticates (`ResetPasswordDialog.tsx:116`); `responseGuards` reject HTML-as-JSON; quiz-free error mapping on login (no raw Firebase errors to users).

## Not assessed (with reason)
Production headers/TLS/HSTS (needs deployed artifact); `npm audit` dependency CVEs (not run — recommend CI `npm audit --audit-level=high` + Dependabot already present); WebSocket server-side auth binding (backend repo partially read: ticket endpoint exists for boards — web path requires staging test); concurrent-session/token-revocation semantics; rate-limiting/lockout on login (backend); audit-log completeness for sensitive actions (backend; frontend accounts `/audit` consumer exists).



---

<!-- ═══ PERFORMANCE-AUDIT.md ═══ -->

# 📄 PERFORMANCE-AUDIT.md

# Performance & Reliability Audit

**Targets (proposed, not measured):** Core Web Vitals "good" on representative devices/networks; API P95 < 500 ms (server-side, excl. network); no significant CLS; no persistent memory growth over repeated navigation; no uncaught errors/silent data loss. **No CWV/P95 claim is made in this audit** — evidence is static + `dist/` sizes + one dev-server page load (DOMContentLoaded ≈1.13 s on localhost, transfer 1.3 KB HTML — meaningless for production CWV; Lighthouse performance category was not benchmarked by the tool on dev).

## Confirmed findings

### QE-008 — No route-level code splitting: one 6.3 MB entry chunk (P1)
`App.tsx:17-202` statically imports ~180 page components (173 import statements). The `Suspense` scaffolding (`App.tsx:599-601,671-672` comments; `DashboardLayout.tsx:897` wrapper) splits nothing. The only `React.lazy` island (4 SmartBoard sub-views, `SmartBoards.tsx:18-21`) is statically re-imported by `App.tsx:59-62`, defeating it. `vite.config.ts` has no `manualChunks`/target/analyser.

Verified on-disk `dist/` (gitignored build present locally):

| Asset | Size |
|---|---|
| `assets/index-*.js` (main) | **6.3 MB raw / ~1.77 MB gzip** |
| `pdf.worker.min-*.mjs` | 1.2 MB |
| `html2canvas-*.js` | 195 KB |
| `index.es-*.js` | 147 KB |
| `index-*.css` | 47 KB (~9.6 KB gzip) |

Heavy libs therefore ship to every user on every axis: `jspdf(+autotable)`, `exceljs`, `pdfjs-dist`, `docx-preview`, `jszip`, `page-flip`, `recharts`, `framer-motion` (125 refs/27 files). CI uploads `dist/` as advisory artifact (`continue-on-error`, 1-day retention) — **no bundle budget** (QE-010 territory). *Fix:* `React.lazy` per route (Suspense already present), dynamic `import()` for pdf/excel/docx/pdfjs at action time, remove demo route from prod graph, add size budget in CI. *Verify:* TC-096 + Lighthouse on production build.

### QE-009 — Demo route in production bundle (P3, folds into QE-008)
`/pageflip-demo` (`App.tsx:189,665`) unguarded, statically imports PageFlipDemo → page-flip/framer-motion demo into main chunk.

### Polling & background work (mostly disciplined)
14 `refetchInterval` sites: 3 s faculty current-session (state-gated, stops on idle/closed — correct), 10 s media-push active, 15 s active sessions, 30 s lists/heartbeat, 60 s stats/R2. `setInterval` 20 sites; cleanup near-parity (19 `clearInterval`, 31 `clearTimeout`; add/removeEventListener 31/28). WS: ping 25 s, pong watchdog 45 s, jittered backoff 1→30 s, visibility/online reconnect. **Asymmetry:** WS singleton registers `document/window` listeners in constructor (`websocketService.ts:36-38`); `disconnect()` (`:323-335`) never removes them — harmless for app-lifetime singleton, a leak if ever recreated (QE-017, P3). FacultyDashboard 1 s clock re-renders page every second (bounded, but note for low-end devices).

### Rendering / data
- React Query global config sane (5m/10m, retry 1, cache-clear on logout); 76 per-query `staleTime` overrides (5 s–300 s) — tuned, but `refetchOnMount:false` ⇒ stale dashboards after navigation (documented trade-off, API-AUDIT A10).
- `React.memo`: only 4 components/3 files. `useMemo` 534×, `useCallback` 100×. Virtualisation only in 2 Reports pages; elsewhere DataGrid paging over **full fetches up to limit 10000** (API-AUDIT A5) — main-thread + memory risk on large tenants (TC-061/077).
- Images: 9 PNG assets ~330 KB, no WebP/AVIF, exactly **1** `loading="lazy"` in `src`, 0 `decoding=async`/width-height attrs; logo duplicated (117 KB favicon = logo_square). Fonts: 4 Google families render-blocking in `index.html:7-9` though theme uses Inter/Roboto/system (`ThemeContext.tsx:52`); `display=swap` + preconnect present. *Fix:* subset/self-host, drop Playfair/Lora unless used, lazy-load below-fold images.
- Reliability: `ErrorBoundary` per `FeatureLayout`; `responseGuards` vs HTML-as-JSON; heartbeat `/health` 30 s/5 s-timeout with OFFLINE banner. Gaps: no offline queue/SW (by design — document it), no request cancellation (A3), raw-fetch paths without timeout (A7), board-release mock fallback can mislead (A9).

### Live observation (2026-12-17, dev server only)
Accounts page: no console errors; ~30 network requests incl. repeated `/health`; WS failed twice then connected (retry works). DOMContentLoaded ≈1.13 s localhost (dev, unbundled — **not** a production CWV measurement).

## Not assessed
Production CWV/LCP/INP/CLS, API latency percentiles (needs staging+mocks), long-session memory (TC-096 designed, not run), low-end Android/CPU-throttled behaviour, image/font cache headers on Cloudflare Pages.



---

<!-- ═══ BROWSER-ACCESSIBILITY.md ═══ -->

# 📄 BROWSER-ACCESSIBILITY.md

# Browser, Responsive & Accessibility Audit

**Method tags:** **[AUTO]** automated this audit · **[SRC]** source-inspected · **[NOT RUN]** designed, not executed. **No WCAG conformance is claimed** — one Lighthouse run on one page (dev server) plus source evidence cannot establish conformance. Target: WCAG 2.2 AA.

## Live automated evidence [AUTO]
Lighthouse on `/dashboard/accounts` (Chromium in-app browser): **Accessibility 86 · Best Practices 100 · SEO 67** (performance category not benchmarked on dev). Failures: `aria-progressbar-name` (1 unnamed progressbar, verified live), `color-contrast`, `label-content-name-mismatch`, `list`/`listitem` (sidebar structure — verified live: non-`li` children in `ul`), `meta-description` absent, `robots.txt` invalid on dev (SPA fallback returns HTML — deployment artifact to verify).

Extra live checks [AUTO]: `<html lang="en">` ✓; viewport `width=device-width, initial-scale=1.0`, zoom **not** disabled ✓; 0 unnamed buttons / 13 total on Accounts ✓; 0 unlabelled inputs (none present) ✓; headings: **27× h5/h6, no h1** on Accounts → hierarchy defect (QE-013).

## Source evidence [SRC]

**Strengths (mostly MUI-inherited):** MUI used in 207 files (`Button` 967×, `TextField` 855×, `Dialog` 193×, `IconButton` 274×); ~777/855 TextFields carry `label=`/`aria-label` (multiline scan); 1709 `label=` occurrences; all 6 raw `<img>` have `alt`; landmarks `nav`/`main` in both shells (`DashboardLayout.tsx:788,810`, `PortalLayout.tsx:327,342`); extensive responsive classes (`xs:` 773×, breakpoints 735×, Grid `size={{xs…` 585×); temporary mobile Drawer vs persistent sidebar; `ResponsiveDataContainer` (DataGrid ≥sm, paginated cards <sm); one decorative `alt=""` correctly used.

**Gaps → defects:**
- **QE-013 (P2):** only ~43/274 `IconButton`s labelled (~16%; scan is approximate upper bound — MUI `Tooltip` title does not reliably name); **0/193 `<Dialog>`s** with `aria-label/labelledby`, 0/163 `DialogTitle` ids; no skip-link; thin `aria-*` outside MUI internals (106×/42 files); no explicit `aria-live` (relies on MUI Alert/Snackbar semantics); heading hierarchy unaudited and wrong on Accounts.
- **QE-014 (P1-a11y path):** clickable `Box` mobile rows without `tabIndex/role/onKeyDown` (`ResponsiveDataContainer.tsx:74-80`); HTML5 drag-and-drop timetable/slot-definitions with no evident keyboard alternative (`Timetable.tsx:1560,1576`; `SlotDefinitions.tsx:1806,1814`); only 16 `onKeyDown` handlers app-wide; `outline:'none'` on focus in ≥4 sites incl. DataGrid cells (`ResponsiveDataContainer.tsx:57`); no global `:focus-visible` in `index.css`. Focus trapped by MUI Dialog internally ✓, but labelling/return-focus need manual pass (TC-081/082).
- **QE-015 (P2):** `prefers-reduced-motion` implemented once (`SmartboardNotification.tsx:33`); `Reveal.tsx:63-65` animates unconditionally; `index.css:9` unconditional `scroll-behavior:smooth`; theme transitions unguarded. **Contrast (computed from theme hex):** primary `#14B8A6`+white text **2.49:1 — fails AA normal & large** (default contained buttons); teal `#0d9488` 3.74:1 (large only); success `#2DD4BF` 1.86:1, warning `#F59E0B` 2.15:1 on white (fail if used as text/icon); body text pairs pass (7–17:1). Lighthouse colour-contrast failure corroborates.
- **QE-016 (P3):** connection status is colour dot + text hidden <sm (`DashboardLayout.tsx:881-892`) — colour-only signal on mobile; honour 1.4.1.
- **QE-019 (P2):** no browserslist anywhere, no `build.target` (Vite 8 implicit baseline-wide), TS target ES2023, no legacy plugin/polyfills; supported-browser matrix undocumented. Breakpoints implicit (MUI defaults; `createTheme` sets none; exactly 1 `useMediaQuery` app-wide); `table.minWidth:800` token (`tokens.ts:50-52`) + 27 `overflowX:auto` tables — mitigated where scroll containers used, horizontal scroll on phones elsewhere.

## Test matrix

| Dimension | Values | Status |
|---|---|---|
| Browsers | Chrome (reference) · Edge · Firefox · Safari | Chrome-family only [AUTO, partial]; others **NOT RUN** (TC-087/088) — no support policy exists to test against (QE-019) |
| Viewports | 360×640 mobile · 768×1024 tablet · 1280+ desktop · 200% zoom | Desktop 1086px **observed**; mobile/tablet/zoom **NOT RUN** (TC-078/079/080) |
| Input | Mouse · touch · keyboard-only · switch | Mouse observed; keyboard **NOT RUN** (TC-081/082/063) |
| Assistive tech | NVDA/JAWS/VoiceOver | **NOT RUN** (TC-083/084) — do not infer SR experience from a11y tree alone |
| Motion | `prefers-reduced-motion` on/off | **NOT RUN**; source says "ignored" except 1 site (TC-085) |
| Locale | en-IN dates/currency (₹, DD/MM/YYYY mixed with ISO in tables) | [SRC] mixed formats observed live (e.g. `17/12/2026` vs `2026-12-16` vs `12/17/2026` timestamp) — normalise (P3) |
| Lifecycle | Back/Forward, refresh-restore, restart, offline→online | **NOT RUN** (TC-021/022/072/092) |

## Recommendations (priority)
1. Label every `IconButton` (lint: `eslint-plugin-jsx-a11y` — absent today) and every `Dialog` (`aria-labelledby` → `DialogTitle` id); add skip-link; fix heading order (one `h1` per page).
2. Fix primary-button contrast (darken teal or dark text on `#14B8A6`); audit success/warning usages; re-run axe in CI.
3. Keyboard alternatives for timetable DnD + clickable rows; remove `outline:none` focus suppressions; global `:focus-visible`.
4. Gate `Reveal`/smooth-scroll/transitions behind `prefers-reduced-motion`; never colour-only status.
5. Publish a supported-browser matrix + browserslist; decide Safari floor explicitly.



---

<!-- ═══ AUTOMATION-STRATEGY.md ═══ -->

# 📄 AUTOMATION-STRATEGY.md

# Automation Strategy & Readiness

## Current state [SRC + executed]
- **Unit:** Vitest 5, **3 files / 17 tests** — `axis.test.ts` (4), `csv.test.ts` (3, untracked new), `pageSmoke.test.tsx` (10, SSR `renderToString` smoke with mocked hooks). **Executed here: all 17 PASS (3.26 s).**
- **No runner config:** no `vitest.config.*`, no setup file, no `test:` block in/vite config, Node environment (no DOM), **no Testing Library/jsdom**, **no Playwright/Cypress**, no coverage script. Tests **excluded from `tsc -b`** (`tsconfig.app.json:41`).
- **CI never runs tests:** `ci.yml` light tier = lint + typecheck (PR/`school-dev`); heavy tier (`school-main`) = build + gitleaks. `scripts/local_ci.sh:18-19` states this explicitly. Deploy (`deploy.yml`, Cloudflare Pages) gates on CI success but CI doesn't include tests → **a red suite blocks nothing** (QE-010).
- Lint: ESLint 9 flat, 0 errors/563 warnings today (measured). No `jsx-a11y`, Prettier, bundle-size, or header checks.
- Existing manual artefacts: root `*_TEST_REPORT.md` files (incl. untracked accounts reports) — useful history, not automation. `axios-mock-adapter` used only by disabled `mockApi.ts`.

## Gaps by layer
| Layer | Have | Missing |
|---|---|---|
| Unit (logic/utils) | axis mapping, csv | fee/voucher math, payload builders, error helpers, rbac/scope logic, date/money formatting — the money paths are untested |
| Component | SSR heading smoke (10 pages) | Interaction tests (dialogs, forms validation, DnD fallback), Testing Library + jsdom |
| Integration (page+API boundary) | `responseGuards` (runtime) | MSW/axios-mock contract tests per typed module; pagination mapping; 401/403 handling tests |
| E2E | — | Playwright per axis (9 personas), auth/session/storage, WS, uploads, exports; visual/responsive snapshots |
| API contract | backend `ui_contract.json` fixture exists (server repo) | Postman/Newman or Playwright-API IDOR/authz suite vs staging (TC-031/051/094) |
| A11y | Lighthouse manual (this audit) | axe-core in E2E + CI Lighthouse on prod build |
| Perf | — | Bundle budget CI check; Lighthouse CI; heap/navigation perf test |
| Security | gitleaks (main only) | `npm audit` gate, bundle secret/bypass grep (TC-014), header check (TC-095), ZAP baseline vs staging |
| CI/CD | lint+typecheck+build+gitleaks, branch guards | test job on PR tier; coverage threshold later; nightly full E2E vs staging |

## Target architecture (recommendation, not implemented — audit phase installs nothing)
```
PR (light, self-hosted runner):
  npm ci → lint → tsc -b → vitest run (unit+component) → build → bundle-budget check → gitleaks → npm audit (report)
Nightly / pre-promotion (staging backend + seeded tenant):
  Playwright axes matrix (auth, accounts money flows, stores/stock, hostel, kitchen,
  faculty session+OTP sim, student/hod/principal reads, platform) + axe + API authz suite
Manual scheduled:
  SR passes (NVDA+VoiceOver), device/browser matrix, ZAP baseline, perf trace (Lighthouse prod build)
```
Fixtures needed: 1 user/axis (9) + portal admin + second tenant for IDOR tests; seeded chart-of-accounts/heads, students, stock; mail trap for reset; board simulator for OTP/WS; data-reset endpoint/job per run. Mocking: MSW for component tests (avoid disabled in-app `mockApi` pattern); never mock in prod builds.

## Untestable-today areas
Auth bootstrap duplicated in `App.tsx`/`Login.tsx` with fetch+store coupling (extract a testable `sessionService`); god-hook `useApi.ts` (2100 lines, direct axios+state) — split by domain before meaningful coverage; generic `write(path)` helpers need contract tests per instantiation; money rounding in client PDF generators untested.

## Flakiness risks to design around
Time-based polling/heartbeats in E2E (freeze clocks or await states), WS reconnect timing, `localStorage` leakage between tests (clear per project), dev-proxy target variance (pin `VITE_PROXY_TARGET` in CI env).



---

<!-- ═══ INTEGRATION-TESTING.md ═══ -->

# 📄 INTEGRATION-TESTING.md

# Cross-Platform Integration Testing Map

**Evidence basis:** frontend call sites in this repo + lightweight corroboration in `IntelliAttend-Server` (`backend/main.py` module-gated accounts router, WS ticket endpoint for boards). Parent/Faculty *mobile* apps are not in the audited repos — their flows below are **expected** contracts to verify, marked `EVIDENCE MISSING` where only one side was inspected. A green UI message is never treated as proof of backend success — every flow needs the verification column executed on staging.

| # | Workflow | Source → Sink | Frontend endpoints (this repo) | Trigger / sync | Expected delay | Duplicates / failure recovery | AuthZ (verify) | Evidence status |
|---|---|---|---|---|---|---|---|---|
| 1 | Faculty attendance submission | Faculty-self (this repo) / Faculty App → backend → sessions | `POST /api/v1/faculty/start_session`, `refresh_otp`; `GET /api/v1/session/current-state`; board OTP via WS subscribe (`OtpDisplayModal`) | Manual start; OTP displayed live; 3 s state-gated poll while active | Seconds (poll/WS) | Terminate idempotent? — unknown; test TC-043 | Faculty must own session/course | Frontend ✓ · board/backend partial — **TC-043/044 BLOCKED** |
| 2 | Parent attendance visibility | Backend → Parent App (not in repo) | *No parent client here*; staff mirror: student-self `GET /api/v1/student/attendance{,/detail}` | Push (backend) presumably | Unknown | Unknown | Guardian↔student link (backend) | **EVIDENCE MISSING** (no parent app) — map only |
| 3 | Admin attendance corrections | Academic/Oversight → backend | `PUT /api/v2/admin/sessions/{id}/attendance` (useApi.ts:301) | Manual edit; React Query invalidation | Immediate on refetch (≤ staleTime) | Conflict handling unknown (TC-075) | Academic axis + capability | Frontend ✓ · backend unverified |
| 4 | Student information updates | Academic/HOD/Platform → backend → all axes | `POST/PUT/DELETE /api/v2/admin/students…`; `PUT /api/v1/institution/profile` | Manual CRUD; temp passwords shown once | Immediate per-client; other clients ≤5 min stale (RQ) | Reset-device/toggle-status actions exist | Axis + dept scoping (HOD) | Frontend ✓ · TC-048 BLOCKED |
| 5 | Fee due updates | Fees module → backend ledger | `GET /api/v1/fees/{catalogue,structures,dues,ledger/{studentId}}`; `POST receipts|agreements|refunds` | Fee-structure/receipt actions | On refetch | Refund/receipt idempotency unknown (A2) | Accounts/academic | Frontend ✓ · money path BLOCKED |
| 6 | Payment verification | External gateway → backend (no gateway code in frontend) | *None found* — no payment-gateway integration in this repo | Webhook (backend, unseen) | Unknown | Unknown | Signature verification (backend) | **EVIDENCE MISSING** in frontend |
| 7 | Receipt availability | Backend → Accounts/Student-expenses/Portal UIs | `GET …/vouchers/{id}/pdf`, `…/deposits/{id}/receipt-pdf`, `…/cheques/receipt/{id}/pdf` (blobs); client jsPDF fee receipts | After post/deposit; best-effort auto-open (errors swallowed) | Immediate if posted | Re-download safe (GET) | **IDOR check is release-gating (TC-031/094)** | Frontend ✓ · authZ BLOCKED |
| 8 | Bus GPS updates | Transport backend → axes | Only `GET /api/v1/admin/transport/tap-events` (staff tap log) exists here | Backend GPS ingestion (unseen) | Unknown | Unknown | Tenant scoping | **EVIDENCE MISSING** — no live-tracking UI in this repo |
| 9 | Live notifications | Backend → WS → bell/badge + browser Notification | `WS /ws?token=…`; `POST /api/v2/admin/notifications/user/{id}`; preferences GET/PATCH | WS push; poll fallback ≤60 s on some lists; heartbeat banner | ~Seconds (WS) | Reconnect backoff ✓; dedupe unknown (TC-057) | Per-user channels (backend rooms) | Frontend ✓ · WS token QE-002 |
| 10 | Session state (web ↔ board ↔ faculty) | Backend sessions → SmartBoards + dashboards | `GET /api/v2/admin/sessions/active` (15 s poll), `SMARTBOARD_UPDATE_VERIFIED` WS event invalidates smartboards cache (App.tsx:525-541), OTP subscribe | Board verify event → web refresh | ≤15 s poll or WS instant | Poll is the safety net | Axis-scoped boards | Frontend ✓ · board client not in repo |
| 11 | SmartBoard fleet updates | Admin → boards | `POST …/upload-update` (.exe), `trigger-update`, `push-update-all`, `command`, media-push family | Manual push; WS verify events | Board-dependent | `force=true` hard-coded; validation QE-012 | Platform/academic | Frontend ✓ · firmware trust BLOCKED (TC-055) |
| 12 | Platform tenant lifecycle | Platform console → backend → tenant axes | `/api/v1/platform/institutions…`, setup drafts/publish/operators | Wizard publish | Immediate | Draft/preview exists | super_admin only (verify) | Frontend ✓ · TC-050 BLOCKED |

## Required integration test programme (staging, seeded 2 tenants)
1. **AuthZ/IDOR suite first** (TC-031/048/051/094): swapped ids across tenants/axes on every GET-by-id + receipt/export family; `X-Org-Unit` forgery; `institution_id` tampering.
2. **Money consistency:** voucher post ↔ ledger ↔ dashboard totals; deposit ↔ payback ↔ receipts; duplicate-submit probes (A2).
3. **Attendance E2E:** faculty start → OTP on board sim → submit → admin view → correction → student-self view (TC-043/044) — the flagship cross-client flow.
4. **Realtime:** WS disconnect/reconnect, notification fan-out + preference suppression, board emergency dispatch ack (TC-056/057).
5. **Failure injection:** 500/timeout/offline mid-mutation on staging (TC-070/071/072) + duplicate-event replay. (Server repo has `FAILURE-INJECTION-REPORT.md` — review before duplicating.)
6. **Session lifecycle across clients:** logout in web must not strand board sessions incorrectly; board password reset must follow the server's safe-path rule (never purge Firebase account — see server `AGENTS.md` SmartBoard rule; TC-054).

**Missing evidence to collect:** backend OpenAPI spec vs frontend expectations (diff status codes/shapes), gateway webhook verification, parent-app version skew, GPS ingestion latency, push delivery receipts. None asserted in this audit.



---

<!-- ═══ BUG-TRACKER.md ═══ -->

# 📄 BUG-TRACKER.md

# Bug & Finding Tracker

**Severity model:** P0 Critical (unauthorised student/tenant data exposure, auth bypass, payment-integrity compromise, corruption) · P1 High (major feature failure, wrong mapping, broken sync, payment inconsistency, serious a11y barrier) · P2 Medium (partial failure, perf degradation, wrong notifications, important compat) · P3 Low (minor visual/usability/a11y).

**Headline:** **0 confirmed P0** from frontend evidence. **2 P0-path items** (QE-002-adjacent IDOR family QE-007; QE-003 if the dummy-key condition ever ships) remain *unverified backend/artifact questions* — production approval is nevertheless **blocked** (see RELEASE-GATES) because P0-path verification is a gate itself, plus multiple P1s. Suspected issues are never marked confirmed below.

---

### QE-001 — P1 · Auth/session storage
- **Module:** Auth (`src/store/authStore.ts`) · **Evidence:** token/user/role/permissions in `localStorage` (`:84-96,112-135`); live-observed keys; logout leaves `ia_active_org_unit` (`scope.ts:7` vs `authStore.ts:140-144`).
- **Expected:** XSS anywhere ≠ session theft; no cross-account scope bleed. **Actual:** any script reads `ia_admin_token`; stale scope persists to next user.
- **Root cause (confirmed):** manual localStorage mirroring, no persist middleware, incomplete logout cleanup. **Fix:** in-memory token + Firebase persistence only (or httpOnly cookie), clear scope on logout. **Regression:** TC-008/016/017.

### QE-002 — P1 · WebSocket token in URL
- **Module:** Realtime (`websocketService.ts:165-172`) · **Evidence:** `?token=`/`?session_id=&token=` (observed live; redacted). **Expected:** short-lived ticket/subprotocol. **Actual:** long-lived JWT in URLs → logs/history. **Fix:** reuse server `POST /api/v1/websocket/ticket` pattern. **Regression:** TC-007.

### QE-003 — P1-path/P2 · Dummy-key mock bypass in prod paths
- **Module:** Auth (`App.tsx:292-338`, `Login.tsx:101-145`, `mockApi.ts:5` disabled) · **Evidence:** key-contains-`dummy` fabricates admin session. **Expected:** dev bypass impossible in prod builds. **Actual:** condition is env-only. **Fix:** DEV-guard + CI bundle grep. **Regression:** TC-014. *If a deployed artifact ever matches → P0.*

### QE-004 — P2 · Key-shaped values tracked
`.env.example:1`, `docs/operations/CI_CD_DEPLOYMENT_GUIDE.md:37,95` (values redacted). Replace with placeholders; restrict keys; extend gitleaks to docs. Local `.env*` verified git-ignored.

### QE-005 — P2 · No security headers/CSP in repo
No `public/_headers`; `index.html` has no CSP meta. Verify Cloudflare defaults on prod-like deploy; add `_headers` (CSP, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`). Regression: TC-095 header check in CI.

### QE-006 — P1-path · Fail-open client authZ family
ProtectedRoute/Can/sidebar skip checks pre-context-load; admin 404→full-permissions fallback (`App.tsx:415-449`). UI-only is fine **iff** backend enforces independently — unverified. **Fix:** verify backend; make client fail-closed where feasible (don't install hard-coded full lists). Regression: TC-019/020 + API authz suite.

### QE-007 — P0-path · Client-controlled tenant selectors / bare-id downloads
`X-Org-Unit` arbitrary localStorage string; `institution_id` params; hard-coded `'default'`/`'mrcet'` slugs; receipt/ledger/detail GETs by bare id. **P0 iff backend trusts them.** Backend verification (staging, 2 tenants) is release-gating. Regression: TC-031/048/051/094.

### QE-008 — P1 · Monolithic 6.3 MB bundle, no code splitting
`App.tsx` 173 static imports; Suspense inert; lazy island defeated. **Expected:** per-route chunks, heavy libs on demand. **Fix:** lazy routes + dynamic imports + CI budget. Regression: bundle-size CI + Lighthouse prod.

### QE-009 — P3 · Unguarded demo route shipped
`/pageflip-demo` in prod routing/bundle. Remove or env-gate.

### QE-010 — P2 · Tests don't gate anything
17 tests pass locally; CI light=lint+typecheck, heavy=build+gitleaks; tests excluded from `tsc -b`. **Fix:** PR-tier `npm test` job (AUTOMATION-STRATEGY).

### QE-011 — P2 · DOCX/HTML rendering surface
`docx-preview.renderAsync` on presigned DOCX (`ResourcePreview.tsx:333`); PdfFlipBook innerHTML `src` unescaped (safe today). Staging probes TC-093; sanitise/validate library behaviour.

### QE-012 — P1-path · Upload validation gaps
No client size/type on board `.exe` upload, media-push, resources, hostel plan image (comment-only limit), artifacts hook. Backend *must* enforce signature/type/size. Regression: TC-045/055 + API tests. *P1 if backend also lax (firmware trust).*

### QE-013 — P2 · Unlabelled dialogs/icon buttons; heading order
0/193 Dialogs labelled; ~16% IconButtons labelled; Accounts: no `h1`, 27× h5/h6, unnamed progressbar, invalid sidebar list (live). Fix labels/ids/skip-link; add jsx-a11y lint. Regression: axe CI (TC-009/082/083).

### QE-014 — P1-a11y · Keyboard-inoperable interactions
DnD-only timetable moves; clickable Box rows without keyboard semantics; focus `outline:none` sites. Regression: TC-063/081/082 manual + axe.

### QE-015 — P2 · Contrast + reduced-motion
Primary `#14B8A6`+white 2.49:1 (computed + Lighthouse corroboration); success/warning palette fails on white if used as text; `prefers-reduced-motion` 1 site only. Fix palette pairings; gate animations. Regression: TC-085/086.

### QE-016 — P3 · Colour-only connection status on mobile
`DashboardLayout.tsx:881-892` text hidden <sm. Add icon/text state always available.

### QE-017 — P2/P3 · Request lifecycle hygiene
No `signal` cancellation on shared-client calls; WS listeners never removed on disconnect; oversize client fetches (2000/10000); 1 s clock page. Fix: plumb AbortSignal, server pagination, cleanup symmetry. Regression: TC-074/077/096.

### QE-018 — P3 · Lint warning debt (563)
`no-explicit-any` pervasive; `exhaustive-deps` logical-expression patterns in Students/Faculty lists (perf-relevant memo churn). Burn down by module; promote key rules.

### QE-019 — P2 · No browser-support policy
No browserslist/target/polyfills; ES2023 floor; Edge/Firefox/Safari untested. Publish matrix; test per TC-088.

### QE-020 — P2 · Dev proxy defaults to production API
`vite.config.ts:8` fallback prod host when `VITE_PROXY_TARGET` unset → accidental prod calls from dev (mitigated by `.env.example` comments only). Fail-fast locally instead.

### QE-021 — P2 · Raw-fetch bypasses (scope/timeout)
Report export (no `X-Org-Unit`, un-encoded param), login bootstrap (no timeout), board release (mock fallback data). Route through shared client; remove mock fallback. Regression: TC-060.

### QE-022 — P3 · SessionExpiredGuard wrong login for portal
Always `/login` (`SessionExpiredGuard.tsx:39`). Route by portal prefix.

### QE-023 — P3 · Mixed date formats
`17/12/2026`, `2026-12-16`, `12/17/2026` coexisting live. Single `Intl` formatter (en-IN) everywhere.

### QE-024 — P3 · Ungated payload logging (3 sites)
`SlotDefinitions.tsx:516,570-579`; `FacultyResources.tsx:355` (DEV-gate/remove). No token/password logging found anywhere — keep it that way (lint/no-console rule for payloads).

### QE-025 — P3 · `window.open` noopener inconsistency
8/16 sites explicit; 1 JS anchor without `rel` (`VoucherDetail.tsx:150`). Standardise helper.

---
**Counts:** P0 confirmed 0 · P0-path (verify-or-block) 2 families (QE-007, QE-003-conditional) · P1 5 (QE-001, 002, 008, 014, +006/012-path) · P2 11 · P3 7. Every QE item needs a linked TC regression case — cross-references above.

---

## Remediation status — 2026-12-17 (see REMEDIATION-2026-12-17.md for detail)

| QE | Status |
|---|---|
| QE-001 | PARTIALLY FIXED — token memory-only + scope-clear (live-verified); httpOnly cookie + backend revocation checks remain |
| QE-002 | PARTIALLY FIXED — env-gated ticket client, no token fallback in ticket mode; backend role-preserving web tickets required (existing tickets hard-code role=board) |
| QE-003 | FIXED — DEV-gated, eliminated from prod bundle (0 mock strings in dist) + regression test/CI grep |
| QE-004 | FIXED (repo) — placeholders in .env.example + ops doc; key restriction/rotation is owner action |
| QE-005 | PARTIALLY FIXED — public/_headers added; verify on Pages preview |
| QE-006 | NEEDS VERIFICATION — backend authZ confirmation + remove client permissive fallback (backend evidence: no role-404 path exists today) |
| QE-007 | PARTIALLY FIXED (frontend slug/scope) + **CRITICAL BACKEND BLOCKER** — allocation router ignores ctx tenant (verbatim institution_id); staging IDOR suite gates release |
| QE-008 | FIXED (splitting+budget) — entry 6.3MB→1.785MB raw; CWV measurement pending |
| QE-009 | FIXED — dev-only demo, 0 prod chunks |
| QE-010 | FIXED (CI config) — test job added; flip gate after first green PR run |
| QE-011 | PARTIALLY FIXED — src escaped; DOCX sanitisation probe pending |
| QE-012 | PARTIALLY FIXED — client validation mirrors backend limits; **backend firmware validation missing (critical)** |
| QE-013 | PARTIALLY FIXED — 126 icon labels + 162 dialog labels codemodded; shell/accounts fixed; live a11y 100 on Accounts |
| QE-014 | PARTIALLY FIXED — focus-visible, keyboard rows/palettes; full DnD keyboard flow pending |
| QE-015 | PARTIALLY FIXED — palette AA + reduced-motion; hard-coded colour sweep pending |
| QE-016 | PARTIALLY FIXED — text at all viewports + role=status; 360px run pending |
| QE-017 | PARTIALLY FIXED — 401 single-flight refresh/retry, WS listener cleanup; signal plumbing + pagination pending |
| QE-018 | NOT FIXED — lint held at baseline (0 errors / 563 warnings) |
| QE-019 | PARTIALLY FIXED — meta description/theme-color; browser matrix pending |
| QE-020 | FIXED — dev proxy defaults to localhost:8000 |
| QE-021 | PARTIALLY FIXED — shared-client export, login timeouts, mock fallback removed |
| QE-022 | FIXED — portal-aware expiry routing + tests |
| QE-023 | PARTIALLY FIXED — en-IN in touched spots; global sweep pending |
| QE-024 | FIXED — payload logging gated/trimmed |
| QE-025 | FIXED — all window.open noopener,noreferrer |



---

<!-- ═══ RELEASE-GATES.md ═══ -->

# 📄 RELEASE-GATES.md

# Release Gates — Production Readiness Criteria

**Verdict (2026-12-17 snapshot): ⛔ NOT APPROVED for production promotion of this worktree.** No overall percentage is computed (per audit rules, a misleading aggregate is prohibited while P0-path items are unverified). Gates blocked by *unverified* items clear by **evidence**, not by assertion.

## Gate table

| Gate | Criterion | Status | Evidence / blocker |
|---|---|---|---|
| G1 Tenant isolation & IDOR | Staging API suite proves backend rejects cross-tenant/org-unit/id swaps (QE-007) | ⛔ BLOCKED | TC-031/048/051/094 not run; frontend selectors are client-controlled |
| G2 Auth bypass impossible in prod | No dummy-key/mock path in deployed bundle (QE-003) | ⛔ BLOCKED | Code present in prod paths; prod artifact not inspected (TC-014) |
| G3 Session storage | No bearer token in localStorage; WS uses ticket not URL token (QE-001/002) | ⛔ FAIL | Confirmed in source + live |
| G4 Money integrity | Duplicate-submit, correction, export-consistency tests pass on staging (TC-024–031) | ⛔ BLOCKED | Mutating tests not run (read-only audit; needs seeded staging) |
| G5 Upload trust | Server enforces type/size/signature esp. board firmware (QE-012) | ⛔ BLOCKED | Client gaps confirmed; backend unverified (TC-055) |
| G6 Headers/CSP on prod-like deploy | CSP + framing headers present (QE-005) | ⛔ BLOCKED | Absent in repo; prod unverified (TC-095) |
| G7 Performance budget | Prod-build Lighthouse CWV "good"; main chunk budgeted (QE-008) | ⛔ FAIL | 6.3 MB single chunk measured; CWV not measured |
| G8 Accessibility AA (spot gates) | axe clean on key flows; keyboard path for timetable; contrast ≥AA (QE-013/014/015) | ⛔ FAIL | Lighthouse 86 + live defects + computed contrast |
| G9 Browser matrix | Chrome/Edge/Firefox/Safari smoke pass vs published matrix (QE-019) | ⛔ BLOCKED | Matrix doesn't exist; only Chromium observed |
| G10 Automated regression | `npm test` in CI PR gate; Playwright smoke per axis | ⛔ FAIL | Tests exist (17 pass) but run nowhere in CI (QE-010) |
| G11 Type/lint gates | `tsc -b` + lint green | ✅ PASS | tsc exit 0; lint 0 errors / 563 warnings (debt QE-018) |
| G12 Secrets hygiene | No key-shaped values in tracked files; gitleaks on all tiers | ⚠️ PARTIAL | Values present in `.env.example`/docs (QE-004); gitleaks main-tier only |
| G13 Branch discipline | PR-only to `school-main`, deploy guard | ✅ PASS (config) | `ci.yml`/`deploy.yml` guards inspected; audited worktree is uncommitted feature branch — must land via PR to `school-dev` first per AGENTS.md |

## Promotion checklist (exact next steps)
1. Land/commit worktree via PR → `school-dev`; validate against dev backend (`api-stage.*`); re-run this audit's executed cases (TC-001…009) on the merged tree.
2. Stand up seeded 2-tenant staging; execute TC-031/048/051/094 (G1), TC-014 bundle inspection (G2), TC-095 headers on Cloudflare preview (G6).
3. Fix QE-001/002 (storage + WS ticket), QE-008 (code-split + budget), QE-013/014/015 (a11y), QE-010 (CI test gate); re-measure Lighthouse on production build (G7/G8).
4. Publish browser matrix; run TC-087/088; keyboard/SR passes TC-081–084.
5. Only then: PR `school-dev` → `school-main` (merge commit; `#hotfix` only for genuine emergencies, backported immediately).

---

## Addendum — 2026-12-17 remediation (no gate flipped to PASS)

Frontend remediation landed for G2/G3(partial)/G7(partial)/G8(partial)/G10(config)/G12(repo part) — see REMEDIATION-2026-12-17.md. **No gate status changes to PASS in this addendum** because each still requires the external evidence named in the gate (staging IDOR suite, deployed-artifact inspection, Pages header verification, prod-build CWV, first green CI run showing the new test job, 360px/SR passes). G1 remains blocked and is now backed by **confirmed backend evidence** that the allocation router does not tenant-scope by `ctx` (Server repo fix required). G11 remains PASS (tsc + lint re-verified post-remediation: 0 errors).



---

<!-- ═══ IMPLEMENTATION-ROADMAP.md ═══ -->

# 📄 IMPLEMENTATION-ROADMAP.md

# Implementation Roadmap (prioritised, read-only-audit output — no code changed in Phase 1)

Order = risk reduction per unit effort. Owners/dates to be assigned by team; each item lists its regression test.

## Sprint 0 — Verify-or-block (no frontend feature work ahead of these)
| # | Item | Finding | Done when |
|---|---|---|---|
| 0.1 | Staging IDOR/authz API suite, 2 tenants × 9 axes (id swaps, `X-Org-Unit` forgery, `institution_id`) | QE-007 | TC-031/048/051/094 pass; any failure = P0 defect + fix in backend |
| 0.2 | Inspect prod/preview bundle for bypass/mock strings; headers check on Cloudflare preview | QE-003/005 | TC-014 + TC-095 evidence attached to PR |
| 0.3 | `npm audit` baseline + key restriction/placeholder sweep (`.env.example`, ops doc) | QE-004 | Audit report triaged; tracked placeholders only |

## Sprint 1 — Session & transport hardening (frontend)
| # | Item | Finding | Done when |
|---|---|---|---|
| 1.1 | Remove token from localStorage (in-memory/Firebase-only persistence); clear `ia_active_org_unit` on logout | QE-001 | TC-008/016/017 pass |
| 1.2 | WS auth via short-lived ticket (align with server `/websocket/ticket`) | QE-002 | TC-007 pass; no token in any logged URL |
| 1.3 | DEV-guard/remove dummy bypass + disabled mockApi from prod graph | QE-003 | TC-014 bundle grep clean in CI |
| 1.4 | 401 single-flight refresh (Firebase `getIdToken(true)`) before expiry modal; route guard portal-aware (QE-022); plumb `signal` through React Query fns | QE-017/022, API A1/A3 | TC-015/018/074 pass |

## Sprint 2 — Performance
| # | Item | Finding | Done when |
|---|---|---|---|
| 2.1 | Route-level `React.lazy` (all axes); dynamic import jspdf/exceljs/pdfjs/docx-preview at action sites; drop `/pageflip-demo` from prod | QE-008/009 | Main chunk ↓ (set budget, e.g. ≤600 KB raw initial); Lighthouse prod-build recorded |
| 2.2 | Server-side pagination for students/sessions/attendance/fuel (kill limit 2000–10000 fetches); virtualise long lists | QE-017 | TC-061/077 pass |
| 2.3 | Fonts: drop unused families/subset; images WebP + lazy/decoding/width-height; dedupe logo | Perf audit | LCP/CLS budget on prod build |

## Sprint 3 — Accessibility & browsers
| # | Item | Finding | Done when |
|---|---|---|---|
| 3.1 | Label IconButtons + Dialogs (`aria-labelledby`), skip-link, heading order, list semantics, progressbar names; add `jsx-a11y` lint | QE-013 | axe clean on key flows (TC-082/083) |
| 3.2 | Keyboard timetable moves + clickable-row keys; focus-visible; remove outline suppression | QE-014 | TC-063/081 pass manually |
| 3.3 | Contrast fixes (primary pairing), reduced-motion gating, non-colour status | QE-015/016 | TC-085/086 pass |
| 3.4 | Publish browser matrix + browserslist; run Edge/Firefox/Safari smoke | QE-019 | TC-087/088 evidence |

## Sprint 4 — Quality gates & debt burn-down
| # | Item | Finding | Done when |
|---|---|---|---|
| 4.1 | CI PR tier: `npm test` (+ component tests w/ Testing Library), bundle budget, header/key greps; nightly Playwright vs staging | QE-010 | Red suite blocks merge |
| 4.2 | Unify error helpers (adopt kitchen mapper), parse blob errors, `Idempotency-Key` header standard for money mutations | API A2/A6 | TC-024/025 evidence |
| 4.3 | Upload validation uniformly (client + verify server), timeouts on all fetches, remove board mock fallback | QE-012/021 | TC-045/055/060 pass |
| 4.4 | Lint debt by module (any/exhaustive-deps), split `useApi.ts`, de-duplicate `src/pages` vs features, single date formatter | QE-018/023 | Warnings trending to 0 in touched modules |

## Sprint 5 — Cross-platform proof
Attendance flagship E2E (faculty→board sim→admin→student), notification fan-out, board firmware trust test, payment-webhook verification once gateway contract is evidenced (INTEGRATION-TESTING). Re-audit (Phase 2) after Sprints 0–3 land; update scorecard in QA-REPORT.

---

## Addendum — 2026-12-17

Sprint 0: backend evidence gathered (QE-006/007/012 contracts documented in REMEDIATION-2026-12-17.md); staging execution still pending. Sprint 1: DONE (memory-only token, ticket client env-gated, DEV-gated bypass, 401 refresh/retry, scope clear, portal routing). Sprint 2: DONE for splitting/budget/fonts (entry 1.785MB, check:bundle in CI); server pagination pending. Sprint 3: PARTIAL (codemod labels, palette contrast, reduced-motion, focus, keyboard palettes/rows; remaining unwrapped icon buttons + DnD keyboard flow + browser matrix pending). Sprint 4: PARTIAL (CI test job added; error/idempotency mostly pre-existing on voucher entry; upload validation client-side done). Sprint 5: pending staging.



---

<!-- ═══ SESSION-HANDOVER.md ═══ -->

# 📄 SESSION-HANDOVER.md

# Session Handover — Phase 1 Read-Only Audit

## What was done
- Inspected `IntelliAttend-AdminPanel` (branch `feature/accounts-management`, HEAD `b59ef15`, **dirty worktree preserved**) + light corroboration in `IntelliAttend-Server`.
- Executed safely: `npm test` (**17/17 pass**), `npx tsc -b` (**pass**), `npm run lint` (**0 errors / 563 warnings**), live GET-only browser inspection of `/dashboard/accounts` (snapshot, network list, storage-key names, Lighthouse a11y 86/BP 100/SEO 67, console errors = none). **No form submissions, no creates/edits/deletes/payments/messages, no logout of the user's session.**
- Created `docs/quality-engineering/` (15 files listed in QA-REPORT §8). **No source code modified** — verify with `git status` (pre-existing dirty files unchanged by this audit; only `docs/quality-engineering/` is new).

## Headline conclusions (detail in QA-REPORT / BUG-TRACKER)
1. **Production promotion of this snapshot: BLOCKED.** 0 confirmed P0, but QE-007 (client-controlled tenant/id selectors → backend IDOR question) + QE-003 (dummy-key bypass condition) are binary verification gates; QE-001/002 (localStorage + WS-URL tokens), QE-008 (6.3 MB monolith), QE-014 (keyboard-inoperable timetable) are confirmed P1-class issues.
2. Scope correction: this repo is the **staff AdminPanel**, not a guardian/parent portal — parent lookup/linking/bus flows don't exist here (searched). Equivalent staff surfaces were audited instead.
3. Existing tests are real but tiny (3 files/17) and **run nowhere in CI**.

## Unfinished work (by design of Phase 1)
- 87/96 test cases NOT RUN/BLOCKED — all mutating, cross-axis, cross-browser, SR, perf-load, and backend-authz cases need: seeded staging tenant(s), 9 axis test accounts + portal admin, mail trap, board simulator, second tenant for IDOR.
- Backend verification of QE-006/007/012, prod header/TLS inspection, `npm audit`, parent-app + gateway + GPS contract evidence (absent from these repos).
- Re-audit after the dirty worktree is committed/merged (snapshot drift expected; findings carry file:line).

## Limitations & unavailable infrastructure
No staging URL/accounts/seed data were provided beyond the local dev stack; no Firefox/Safari/Edge, no mobile devices, no screen readers; Lighthouse performance not benchmarked on dev server (no CWV claimed); API template total is a counted estimate (724 call-site hits → ≈450–550 templates); secrets/tokens/credentials seen during inspection were redacted everywhere (report contains none).

## Exact next steps (in order)
1. Review `BUG-TRACKER.md` QE-007/QE-003 with backend owner; schedule Sprint 0 verification (IMPLEMENTATION-ROADMAP).
2. Land worktree via PR → `school-dev` (never direct to `school-main`); re-run TC-001…009.
3. Provision staging fixtures (QA-REPORT §7 / AUTOMATION-STRATEGY); execute BLOCKED cases starting TC-014/019/031/048/051/055/094/095.
4. Fix Sprints 1–3; production-build Lighthouse/axe; keyboard + SR passes; browser matrix.
5. Phase 2 re-audit; update scores/gates.

## Files for the next engineer
Start: `QA-REPORT.md` → `BUG-TRACKER.md` → `RELEASE-GATES.md`. Evidence depth: `PROJECT-AUDIT.md`, `SCREEN-INVENTORY.md`, `API-AUDIT.md`, `SECURITY-AUDIT.md`, `PERFORMANCE-AUDIT.md`, `BROWSER-ACCESSIBILITY.md`, `FUNCTIONAL-TEST-CASES.md` (TC-001…096), `INTEGRATION-TESTING.md`, `AUTOMATION-STRATEGY.md`, `IMPLEMENTATION-ROADMAP.md`, `README.md` (safe-run instructions).

