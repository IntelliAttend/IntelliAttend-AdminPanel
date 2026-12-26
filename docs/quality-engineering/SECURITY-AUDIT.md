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
