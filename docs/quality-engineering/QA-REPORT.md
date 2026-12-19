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
