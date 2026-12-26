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
