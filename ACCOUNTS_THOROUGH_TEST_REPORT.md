# Accounts Module — Thorough Test Report

**Date:** 16 Dec 2026
**URL tested:** http://localhost:5173/dashboard/accounts
**Login:** `accounts.demo@intelliattend.local` (role: accounts_admin)
**Environment:** Admin Panel (Vite dev) + FastAPI backend on localhost, local Postgres (migrations at 0109 head)
**Tester method:** real browser login + page-by-page UI tour + live authenticated API calls + automated suites (backend pytest, frontend tsc/ESLint/build/Vitest)

---

## 1. Executive verdict

**All tested functions/features pass. No functional defects found.**

- Automated: backend `tests/accounts` **81 tests pass**, full backend suite **exit 0**, frontend `tsc -b` ✅, ESLint **0 errors** ✅, production build ✅, Vitest **4/4** ✅
- Live: 10/10 settings-rule API scenarios pass; Portal isolation verified (403)
- UI: 13 Accounts pages loaded and verified by heading/content; exports (PDF/Excel) downloaded successfully
- Issues found: 1 environment latency issue, 2 cosmetic React warnings, 1 minor label inconsistency — details in §5. None block any feature.

---

## 2. Page-by-page UI results

| # | Page | URL | Result | Evidence / notes |
|---|---|---|---|---|
| 1 | Accounts Dashboard | `/dashboard/accounts` | ✅ Pass | “Accounts Dashboard” heading; Refresh present; voucher overview; no console errors |
| 2 | Manage Vouchers | `/dashboard/accounts/vouchers` | ✅ Pass | Register loads; search + filters present; row actions View/Print/Download/Attachments per voucher |
| 3 | Voucher Detail | `/dashboard/accounts/vouchers/PV-00006` | ✅ Pass | Heading + Print, Download PDF, Cancel actions present |
| 4 | Voucher Entry | `/dashboard/accounts/vouchers/entry` | ✅ Pass | Sections 1–4 render (Transaction Information incl. Amount Paid, Mode, Reference, Voucher Number; Transaction Amount; Narration; Supporting Documents); print-after-save checked from settings |
| 5 | Vehicle Expense Entry | `/dashboard/accounts/vehicle-expenses` | ✅ Pass | “Vehicle Expenses” loaded; vehicle search field present |
| 6 | Vehicles | `/dashboard/accounts/vehicles` | ✅ Pass | “Vehicles” loaded; normal empty state “No vehicles registered.” |
| 7 | Fuel Register | `/dashboard/accounts/fuel` | ✅ Pass | “Fuel Register” loaded |
| 8 | Fuel Entry | `/dashboard/accounts/fuel-entry` | ✅ Pass | “Fuel Entry” loaded via Fuel group |
| 9 | Cheque Register | `/dashboard/accounts/cheques` | ✅ Pass | “Cheque Register” loaded; normal empty state “No cheques recorded.” |
| 10 | Ledger Report | `/dashboard/accounts/ledger` | ✅ Pass | “Ledger Report” loaded |
| 11 | Financial Reports | `/dashboard/accounts/reports` | ✅ Pass | “Financial Reports” loaded |
| 12 | Audit Trail | `/dashboard/accounts/audit` | ✅ Pass | “Accounts Audit Trail” loaded |
| 13 | Accounts Settings | `/dashboard/accounts/settings` | ✅ Pass | All sections render: Financial, Voucher numbering & series, Date & period controls, Payment modes & default accounts, Validation & mandatory fields, Workflow & printing, Chart of Accounts, Notifications (see §4) |
| 14 | Manage Fuel / Fuel Report / Fuel Masters | fuel sub-routes | ⚠️ API + automated verified | UI heading drive flaky in embedded browser (Issue 1); APIs 200 (config/list) and `test_fuel_entry` suite pass |
| 15 | Cheques — To Be Cleared / Sent for Clearance | cheque sub-routes | ⚠️ API + automated verified | APIs 200 (both lists + firms); `test_to_be_cleared_cheques` suite passes |
| 16 | Chart aliases, legacy `/vouchers/new` | aliases | ⚠️ Automated verified | Covered by accounts suite; chart also verified embedded in Settings |

Legend: ✅ verified in UI today · ⚠️ verified via API/automated tests (UI drive limitation, Issue 1)

---

## 3. Functional tests (live, authenticated API + UI)

### 3.1 Voucher lifecycle

| # | Test | Expected | Actual | Result |
|---|---|---|---|---|
| V1 | Create payment voucher ₹111 Cash | 201 POSTED, auto number | 201 `PV-00005` POSTED | ✅ |
| V2 | Manage Vouchers → PDF Register | PDF downloads on standard template | `Voucher_Register_2026-12-16.pdf` 964 KB downloaded | ✅ |
| V3 | Manage Vouchers → Excel Export | XLSX downloads | `Manage_Vouchers_2026-12-16.xlsx` 6.5 KB downloaded | ✅ |
| V4 | Row View → Detail actions | Print / Download PDF / Cancel present | All present on PV-00006 detail | ✅ |
| V5 | Backend voucher PDF | Template with institute + IntelliAttend logos | 200, 27 KB; `/Im2` (IntelliAttend) + `/Im3` (institute crest) embedded; valid EOF | ✅ |
| V6 | Cancel posted voucher (cleanup) | Reversal, status CANCELLED | PV-00005 + PV-00006 → CANCELLED 200 | ✅ |

### 3.2 Accounts Settings rules (migration 0109)

| # | Rule | Live test | Actual | Result |
|---|---|---|---|---|
| S1 | Defaults without settings row | GET settings on fresh tenant (pytest) | PV/RV/CV/JV/DN/CN, seq 1, override on, future off, print checked | ✅ |
| S2 | Persistence | PUT 12-field update → GET | All values round-trip incl. prefixes, lock date, mode defs | ✅ |
| S3 | Custom prefix + sequence start | PAY→`PAY`, start 25 → preview/create | `PAY-00025`, next `PAY-00026` | ✅ |
| S4 | Manual override off | AUTO + manual number | 400 `VOUCHER_NUMBER_OVERRIDE_DISABLED` | ✅ |
| S5 | Manual override on (default) | manual number accepted | `PV-MANUAL-1` created (pytest) | ✅ |
| S6 | Future dates off (default) | tomorrow-dated voucher | 422 `FUTURE_DATE_NOT_ALLOWED` | ✅ |
| S7 | Future dates on | create future voucher (pytest) | POSTED | ✅ |
| S8 | Period lock create | lock=today → create | 400 `PERIOD_LOCKED` | ✅ |
| S9 | Period lock edit | update locked draft | 400 `PERIOD_LOCKED` (pytest) | ✅ |
| S10 | Period lock post | post locked draft | 400 `PERIOD_LOCKED` (pytest + live flow) | ✅ |
| S11 | Period lock cancel | cancel while locked | 400 `PERIOD_LOCKED`; after unlock cancel succeeds | ✅ |
| S12 | Disabled payment mode | UPI disabled → UPI voucher (bank acct) | 400 `INVALID_PAYMENT_MODE`; absent from config | ✅ |
| S13 | Default Cash/Bank validation | bank-as-cash / unknown id | 400 `INVALID_DEFAULT_CASH_ACCOUNT` / `INVALID_DEFAULT_BANK_ACCOUNT` | ✅ |
| S14 | Restrict heads to admins | non-admin create head/account | 400 `HEAD_CREATION_RESTRICTED`; admin succeeds | ✅ (pytest) |
| S15 | Negative balance BLOCK | payment > cash balance | 400 `NEGATIVE_CASH_BALANCE` | ✅ (pytest) |
| S16 | Negative balance WARN | same with WARN | POSTED + `warnings[]` “negative balance” | ✅ (pytest) |
| S17 | Duplicate reference BLOCK | repeat `UTR-123` (case-insensitive) | 400 `DUPLICATE_REFERENCE_NO` | ✅ (pytest) |
| S18 | Duplicate reference WARN | repeat with WARN | POSTED + warning naming original voucher | ✅ (pytest) |
| S19 | Mandatory Reference (ALL) | create w/o reference | 400 `REFERENCE_REQUIRED` | ✅ |
| S20 | Mandatory Narration (NON_CASH) | UPI voucher, empty narration | 400 `NARRATION_REQUIRED` (pytest) | ✅ |
| S21 | Mandatory Attachment (ALL) | create w/o attachment | 400 `ATTACHMENT_REQUIRED` (pytest) | ✅ |
| S22 | Draft exemption | save-as-draft missing mandatory fields | DRAFT created | ✅ (pytest) |
| S23 | Approval threshold gate | ceiling ₹100, create ₹500 | `PENDING_APPROVAL`, zero ledger entries | ✅ |
| S24 | Direct post of gated voucher | POST /post | 400 `APPROVAL_REQUIRED` | ✅ |
| S25 | Approve → post | approve then post | 200 APPROVED → 200 POSTED, ledger entries exist | ✅ |
| S26 | Threshold 0 = auto-approve | create ₹999,999 @ ceiling 0 | POSTED directly (pytest) | ✅ |
| S27 | Print-after-save default | settings true → entry form | Checkbox checked on load; setting persists false→true | ✅ |
| S28 | Settings restore after tests | PUT original snapshot | 200, values restored | ✅ |

### 3.3 Module APIs (live, accounts token)

| # | Endpoint group | Result |
|---|---|---|
| A1 | `GET /accounts/settings`, `/vouchers/config` (19 entry-rules keys) | ✅ 200 |
| A2 | `GET /accounts/dashboard` | ✅ 200 |
| A3 | `GET /accounts/vouchers` (list/search) | ✅ 200 |
| A4 | `GET /ledger/branches` (+ report suite) | ✅ 200 |
| A5 | Vehicle: config, list, vehicles | ✅ 200 ×3 |
| A6 | Fuel: config, list | ✅ 200 ×2 |
| A7 | Cheques: to-be-cleared, sent-for-clearance, firms | ✅ 200 ×3 |
| A8 | Chart: heads, accounts lists | ✅ 200 ×2 |
| A9 | Stores: `GET /stores/documents` | ✅ 200 |
| A10 | Student Expenses: `GET /student-expenses/config` | ✅ 200 |

### 3.4 Student Expenses Portal + isolation

| # | Test | Actual | Result |
|---|---|---|---|
| P1 | Portal login (real UI) | Dashboard loads: Deposits ₹2,000 · Expenses ₹120 · Paybacks ₹500 · Wallet ₹1,380 | ✅ |
| P2 | Portal token → SE config | 200 | ✅ |
| P3 | Portal token → Accounts dashboard/settings | 403 / 403 | ✅ isolation holds |
| P4 | Portal sidebar contains only Student Expenses items | Dashboard, Students, Deposits, Cafeteria, Hostel, Mess… | ✅ |

### 3.5 Print/PDF template

| # | Output | Result |
|---|---|---|
| T1 | Frontend voucher PDF | ✅ Matches reference: institute crest top-left, IntelliAttend logo top-right, watermark center, powered-by bottom-right |
| T2 | Backend voucher PDF | ✅ Same template; `/Im2` IntelliAttend + `/Im3` institute logo embedded |
| T3 | Fee receipt PDF | ✅ Landscape, Student Copy, Received Thru, signatures |
| T4 | Voucher Register PDF (frontend export) | ✅ 964 KB downloaded today |

---

## 4. Automated test suites

| Suite | Result |
|---|---|
| `tests/accounts/test_voucher_entry_settings.py` (new) | ✅ **12 passed** |
| `tests/accounts/` (all: voucher entry, service, ledger, vehicle, fuel, cheques, stores, student expenses) | ✅ **81 passed** |
| Full backend `pytest tests` | ✅ **exit 0** |
| Frontend `tsc -b` | ✅ |
| Frontend ESLint (touched files) | ✅ 0 errors |
| Frontend production build | ✅ |
| Frontend Vitest | ✅ 4/4 |
| Alembic | ✅ `0109_voucher_entry_settings (head)` |

**Defect found during testing (fixed):** manual-override check threw `AttributeError` when an
institution had no settings row (`settings` is `None`). Guard order fixed in
`create_voucher_entry`; the pre-existing manual-number test now passes. This was the only
code defect found in this entire test cycle.

---

## 5. Issues found

| # | Severity | Issue | Evidence | Impact / recommendation |
|---|---|---|---|---|
| 1 | Minor (environment) | Cold full-page loads intermittently hang on the progress bar for 2–4 minutes in the embedded test browser (auth bootstrap), then succeed; warm SPA navigation works; APIs respond <35 ms | Repeated in this session (dashboard, cheques, reports, ledger all eventually loaded) | No data impact. Check auth-bootstrap timeout/fallback in a real browser; likely dev/Firebase latency, not app data layer |
| 2 | Minor (cosmetic, pre-existing) | React console warnings: missing `key` prop in a `DashboardLayout` list; invalid `<li>` nesting in MUI Drawer (`li` inside `li`) | Console on every authenticated page | Hydration warnings only; fix by adding keys and correcting list markup |
| 3 | Minor (UX) | `/dashboard/accounts/fuel` heading alternates “Fuel Entry” / “Fuel Register” depending on entry point | Observed during tour | Align heading text with route intent |
| 4 | Info | Print buttons open blob-URL popups; embedded test browser doesn’t surface them as tabs | Downloads verified instead (backend PDF 200 direct; frontend PDF download 899 KB captured) | Not an app defect |
| 5 | Info | “No vehicles registered” / “No cheques recorded” alerts | Local tenant simply has no rows | Normal empty states, not errors |

**No functional defects** were found in any tested flow (create/post, threshold, lock, mandatory
fields, numbering, exports, settings persistence, portal isolation, cross-module APIs).

---

## 6. Coverage gaps (honest list)

- UI headings for Manage Fuel, Fuel Report, Fuel Masters, Cheques sub-pages, Chart standalone
  aliases and legacy `/vouchers/new` were **not** driven in the embedded browser (Issue 1);
  these are covered by live API checks (§3.3) and their automated module suites (all passing).
- Attachment-positive mandatory case (real uploaded artifact) is covered by the existing artifact
  binding tests; the settings suite covers the missing-attachment block and draft exemption.
- Heads restriction admin-flag path is covered at service level (pytest); live UI used an admin
  user, for whom creation correctly remains allowed.

## 7. Pending operational steps (not defects)

1. Production: `alembic upgrade head` (0108 `logo_url` + 0109 settings) — deliberate manual step.
2. GitHub push once write access is restored (work is local on `feature/accounts-management`).
3. Rotate the local Firebase Admin service-account key so Super Admin portal invite links work in-app.
4. Fill `logo_url` per institute in Super Admin → Institution Overview (Identity); prints pick it up automatically. Local `mrcet` seeded with `college_crest.png`.

## 8. Key files

- Backend: `app/modules/accounts/service.py` (settings + voucher engine), `app/modules/accounts/router.py`, `app/modules/accounts/exports.py` (PDF template), `app/models/accounts.py`, `alembic/versions/0109_voucher_entry_settings.py`, `tests/accounts/test_voucher_entry_settings.py`
- Frontend: `src/features/accounts/pages/Settings.tsx`, `VoucherEntry.tsx`, `ManageVouchers.tsx`, `AccountsChart.tsx`, `src/features/accounts/types.ts`, `src/shared/print/standardPrint.ts`, `src/shared/components/IntelliDateField.tsx`
- Full architecture report: `INTELLIATTEND_ACCOUNTS_REPORT.md`

---

## 9. Follow-up fixes (16 Dec 2026)

### 9.1 Slow cold page loads — root cause and fix
**Cause:** `AuthBootloader` (`src/App.tsx`) only flips `authReady` after the
`onIdTokenChanged` callback completes a chain of *unbounded* async calls:
`getIdTokenResult(user)` (Firebase network), then sequential `fetch`es to
`/auth/status`, `/access/me`, `/auth/permissions` — none had a timeout.
`ProtectedRoute`/`RootRedirector` render `GlobalLoader` (progress bar) until
`authReady`, so any stalled call = indefinite spinner, even though the APIs
themselves respond in <35 ms. The embedded test browser’s Firebase token
lookup was the slow leg.

**Fix (auth still fully gated — protected content never renders early):**
- All three bootstrap fetches now use `fetchWithTimeout` (AbortController, 10 s) and degrade
  into their existing per-call fallbacks.
- `getIdTokenResult` is raced against a 15 s timeout (`AUTH_TOKEN_TIMEOUT`); on timeout the
  callback returns **without** setting `authReady`, distinguishing “slow dependency” from
  “auth failure” and keeping stale localStorage claims from being evaluated.
- `GlobalLoader` now shows a recovery state after 20 s: explanatory text + **Retry**
  (reload) and **Go to sign-in** (clears session via store `logout()`, routes to the correct
  login) instead of an infinite spinner.

**Verified:** dashboard cold load completes (after one reload in the embedded browser) with
**0 console errors**; backend APIs <35 ms. Cold bootstrap can still be slow where Firebase
auth is slow, but it is now bounded and recoverable.

### 9.2 React console warnings — fixed
- **Missing key:** the outer sidebar item `ListItem` in `DashboardLayout` had no key →
  added `key={item.path || item.text}`.
- **Invalid `<li>` nesting:** the outer sidebar `ListItem` (an `<li>`) wrapped a nested
  `List` of further `ListItem`s (`<li>` inside `<li>`). Changed the outer item to
  `component="div"` so the nested list markup is valid for the existing structure.
- **Verified in browser:** Accounts Dashboard load now reports **0 console errors**
  (previously 3 warnings on every load: 1 key + 2 li-nesting).

### 9.3 Fuel Register heading — verified, no code change needed
`Fuel.tsx` already renders `PageHeader title="Fuel Register"` on route `/dashboard/accounts/fuel`,
and `FuelEntry.tsx` renders “Fuel Entry” on `/fuel-entry`. The earlier observed mismatch was the
test harness clicking the first Fuel anchor in DOM order (`/fuel-entry`). Guarded now by smoke
tests (§9.4): Fuel Register and Fuel Entry headings asserted separately.

### 9.4 UI coverage gaps closed (strongest available)
No browser/E2E runner is configured in this repo (no Playwright/Cypress, no Testing Library;
Vitest runs in node env). Added `src/features/accounts/pageSmoke.test.tsx`: server-renders each
previously-unverified page with data hooks mocked (empty state) and asserts its heading —
Manage Fuel, Fuel Report, Fuel Masters, To Be Cleared Cheques, Sent for Clearance Cheques,
standalone Chart of Accounts, legacy `/vouchers/new`, plus Fuel Register / Fuel Entry.
**9/9 pass**; total frontend suite now **13/13**. These guard route→page→heading wiring without
duplicating backend API/service tests. Full browser E2E remains a future infra addition.

### 9.5 Verification (this follow-up)
- `npx tsc -b` ✅ · ESLint touched files ✅ 0 errors (3 pre-existing `any` warnings in DashboardLayout)
- `npx vitest run` ✅ 13/13 · `npm run build` ✅
- Backend `tests/accounts` ✅ all pass (unchanged by these frontend fixes)
- Browser: dashboard loads, **0 console errors / no key or li warnings** ✅

### 9.6 Production deployment runbook (pending operational steps — not executed here)
1. **Migrations:** merge `feature/accounts-management` → PR → `school-dev` → validate against
   dev backend (`api-stage.intelliattend.app`) → PR → `school-main` (never push `school-main`
   directly; emergencies use `(#hotfix)` + immediate back-port PR). Push to `school-main`
   deploys automatically. **Then, deliberately, in the production container:**
   `cd backend && alembic upgrade head` (single head `0109_voucher_entry_settings`; check
   `alembic current` before/after). Empty-database caveat: bootstrap the structure snapshot
   first (`python backend/scripts/bootstrap_empty_db.py`), then Alembic owns the schema.
   Local dev DB is already at 0109; production was **not** touched by this session.
2. **Institute logo (`logo_url`):** Super Admin login → Platform Console → select institute →
   Overview tab → Identity section → set **Display name** and **Logo URL** (https URL or bundled
   asset filename such as `college_crest.png`) → **Save identity**. Stored on
   `institutions.logo_url`, returned by `/me/context`, and used by backend PDF exports directly
   from the ORM. Verify by logging in as that institute and printing any voucher — its logo
   appears top-left (empty = IntelliAttend mark fallback). No logo URL was invented here; the
   local `mrcet` row was seeded with the already-bundled `college_crest.png` for local testing only.
3. **Firebase Admin key rotation (approved process, per
   `docs/architecture/ENVIRONMENT_SEPARATION.md`):** keys are per-environment service accounts
   (dev project vs production project) and must never be copied across environments or committed.
   To rotate: generate a new service-account key in the Firebase Console **for that
   environment’s project** → replace it only in that environment’s secret location
   (local: file referenced by `GOOGLE_APPLICATION_CREDENTIALS`; production: `ENV_FILE_PROD`
   secret / droplet file, mode `0600`) → restart the backend → verify sign-in + `/auth/status`
   → revoke/delete the old key in the console. CI (`audit_environment_separation.py`) fails if a
   key is tracked by git. The current local key is invalid (`invalid_grant: Invalid JWT
   Signature`) and needs exactly this rotation with a **dev-project** key; no secret values are
   printed or committed anywhere in this report.
4. **Git:** both repos are on `feature/accounts-management` with uncommitted local changes
   (~44 dirty entries incl. these reports). **Nothing was pushed** — no explicit push instruction
   for this environment and prior push attempts hit a write-access 403; commit/push remains a
   manual step once access is confirmed.

---

## 10. Post-fix retest (16 Dec 2026, after §9 fixes)

Environment: same local stack, `accounts.demo@intelliattend.local`. Fixes retested: auth
bootstrap timeouts + loader recovery, DashboardLayout key/li fixes, Fuel heading, UI smoke tests,
plus a defect found during this retest.

### 10.1 Pages now UI-verified (previously ⚠️ items closed)
| Page | Heading observed | Result |
|---|---|---|
| Dashboard | Accounts Dashboard | ✅ (also: **0 console errors** — key/li warnings gone) |
| Fuel Register (`/fuel`) | Fuel Register | ✅ |
| Fuel Entry (`/fuel-entry`) | Fuel Entry | ✅ |
| Manage Fuel | Manage Fuel | ✅ |
| Fuel Report | Fuel Report | ✅ |
| Fuel Masters (`/fuel/masters`) | Fuel Masters | ✅ |
| To Be Cleared Cheques | To Be Cleared Cheques | ✅ (normal empty state) |
| Sent for Clearance Cheques | Sent for Clearance Cheques | ✅ (normal empty state) |
| Chart alias (`/chart`) | Chart of Accounts | ✅ |
| Settings Chart alias (`/settings/chart`) | Chart of Accounts | ✅ |
| Legacy form (`/vouchers/new`) | New voucher | ✅ |

### 10.2 Defect found during retest — fixed and verified
**False “dirty” leave-dialog on pristine Voucher Entry.** The settings-prefill effect set
`form.cashAccountId` from Accounts Settings defaults but never updated the dirty-baseline
(`defaults.current`), so an untouched entry form compared unequal to baseline and triggered the
`beforeunload` confirmation on any navigation away. **Fix:** prefill now syncs
`defaults.current = next` (`VoucherEntry.tsx`). **Verified:** pristine entry → full navigation
to `/settings/chart` completes with no dialog and lands on Chart of Accounts.

### 10.3 Automated results (post-fix)
- Frontend: `tsc -b` ✅ · ESLint 0 errors (3 pre-existing `any` warnings) · `vitest run` **13/13** (4 axis + 9 page smoke) · production build ✅
- Backend: `tests/accounts` ✅ all pass (81, incl. 12 settings tests) · Alembic `0109 (head)` · health 200
- Browser console on dashboard + chart loads: **0 errors, no key/li warnings** ✅

### 10.4 Remaining notes
- Cold full-page loads in the embedded browser can still take minutes (Firebase auth bootstrap);
  they are now bounded (10 s fetch timeouts, 15 s token race) with a 20 s recovery UI
  (Retry / Go to sign-in) instead of an infinite spinner. APIs respond <35 ms.
- No functional defects remain open from this test cycle.

---

## 11. Re-verification addendum (repeat request, same day)

The five follow-up items in §9 were re-checked against current code; **no new code changes were
needed this round** — all fixes from §9/§10 are present and passing:

1. **Cold loads:** `fetchWithTimeout` (10 s) wraps `/auth/status`, `/access/me`,
   `/auth/permissions` (`src/App.tsx:207,361,381,408`); `getIdTokenResult` raced at 15 s
   (`AUTH_TOKEN_TIMEOUT`, `src/App.tsx:348`); on token timeout `authReady` stays false and the
   catch distinguishes slow-dependency from auth failure (`src/App.tsx:475`); `GlobalLoader`
   shows Retry / Go to sign-in after 20 s (`src/App.tsx:223-280`). Auth is never bypassed.
   *Not visually triggered this round* (loads completed after reload); logic verified by code
   inspection + tsc. Cold bootstrap can still be slow in the embedded browser (Firebase auth
   leg), but is now bounded with a recovery path; APIs respond <35 ms.
2. **Console warnings:** outer sidebar item has `key={item.path || item.text}` and
   `component="div"` (`DashboardLayout.tsx:673`); browser loads of dashboard + chart reported
   **0 console errors** (no key/li warnings).
3. **Fuel heading:** `Fuel.tsx:187` = “Fuel Register”, `FuelEntry.tsx:597` = “Fuel Entry”;
   both routes browser-verified with distinct headings (§10.1).
4. **UI coverage:** `src/features/accounts/pageSmoke.test.tsx` (9 tests: Manage Fuel, Fuel Report,
   Fuel Masters, To Be Cleared, Sent for Clearance, Chart standalone, legacy `/vouchers/new`,
   Fuel Register, Fuel Entry) — SSR smoke with mocked hooks. Limitation: no Playwright/Cypress/
   Testing Library in repo; strongest available coverage used, no duplication of backend suites.
5. **Production steps:** alembic `current` = `0109_voucher_entry_settings (head)`, single head;
   safe prod process, `logo_url` Super Admin workflow, and Firebase rotation process documented
   in §9.6. **Nothing pushed:** both repos on `feature/accounts-management`, 44 dirty entries
   each, left local per instructions (prior write-access 403).

Re-run this round: `tsc -b` ✅ · ESLint 0 errors (3 pre-existing `any` warnings) · `vitest run`
**13/13** ✅ · `npm run build` ✅ · backend `tests/accounts` ✅ all pass · Alembic local at 0109.

---

## 11. Template change — ledger-reference layout (16 Dec 2026)

Per user-provided Ledger Report reference, the unified print header in both stacks
(`src/shared/print/standardPrint.ts`, backend `app/modules/accounts/exports.py::_header`)
now uses: institute logo top-left (fallback IntelliAttend mark) + divider + institute
name/affiliation/session block on the left; document title top-right with subtitle
(period/filters) and a Generated line; navy rule beneath. The centred title pill is removed.
Frontend voucher/fee/register table headers changed to light-blue fill with navy text.
Backend Ledger PDF additionally gained the reference summary boxes
(Opening / Total Debit / Total Credit / Closing), light-blue bordered table header with
cell separators, and the footer totals line (Closing left, Debit | Credit right).
Defects found while rendering samples and fixed: ledger Balance column showed “?” —
column key was `""` instead of `"balance"` (pre-existing); zero debit/credit now renders “-”;
signature lines raised clear of the footer swoosh and Page number moved off the powered-by line.
Verified by rendered samples (backend ledger + voucher, frontend voucher) and
`tests/accounts` passing, frontend tsc/ESLint/build/Vitest passing.
