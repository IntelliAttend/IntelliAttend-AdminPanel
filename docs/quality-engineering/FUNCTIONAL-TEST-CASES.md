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
