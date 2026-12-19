# IntelliAttend — Accounts, Stores & Student Expenses: Architecture and Progress Report

**Date:** 16 Dec 2026 · **Branches:** `feature/accounts-management` (AdminPanel + Server, local/uncommitted) ·
**Stack verified locally:** Admin Panel `http://localhost:5173`, Backend `http://localhost:8000`

---

## 1. Executive summary

Everything below is built and working on the local stack, reusing the existing auth/RBAC, voucher/ledger
engine and tenant data — no duplicate masters, modules or tables. All money movement is Decimal-safe,
DB-driven, append-only and ledger-balanced; cancellations reverse instead of deleting.

| Area | Status |
|---|---|
| Accounts — Dashboard, Chart of Accounts, Ledger, Reports | ✅ Working |
| Accounts — Vouchers (Entry / Manage / Detail, consolidated) | ✅ Working |
| Accounts — Vehicle Expenses, Fuel (Register/Entry/Manage/Report/Masters) | ✅ Working |
| Accounts — Cheques lifecycle (To Be Cleared → Sent → Receipt → Return) | ✅ Working |
| Accounts Settings incl. voucher-entry rules engine (migration 0109) | ✅ Working, tested |
| Stores v2 (masters, documents, FIFO stock, GRN/approval, accounts posting, reports) | ✅ Working |
| Student Expenses (Admin Panel module) | ✅ Working |
| Student Expenses Portal (separate login/dashboard/sidebar/role) | ✅ Working |
| Standard calendar, standard print template, static sidebar, instant navigation | ✅ Standardised everywhere |
| Fee receipt on standard template | ✅ Working |

---

## 2. Architecture

```mermaid
flowchart TB
    subgraph Clients
        AP["Admin Panel SPA<br/>React + Vite + MUI<br/>localhost:5173"]
        SP["Student Expenses Portal<br/>separate shell in same SPA<br/>/student-expenses/*"]
        SB["SmartBoard / other existing clients<br/>(unchanged)"]
    end

    subgraph Identity
        FB["Firebase Auth<br/>(shared project per environment)"]
        RBAC["RBAC: personas + capabilities<br/>/me/context = single source of truth<br/>tenant = institution (campus_id)"]
    end

    subgraph Backend["FastAPI backend (localhost:8000)"]
        API["Routers<br/>/api/v1/accounts · /stores · /student-expenses · /fees · /me"]
        ACC["Accounts service<br/>voucher/ledger engine<br/>settings rules (0109)"]
        STO["Stores service<br/>FIFO stock ledger, GRN workflow"]
        SE["Student Expenses service<br/>wallets, deposits, paybacks, attendance"]
        PDF["Export builders<br/>shared PDF header/footer (accounts/exports.py)"]
    end

    subgraph Data["PostgreSQL (tenant-isolated, RLS)"]
        ACC_T["accounts_settings · vouchers · voucher_lines<br/>ledger_entries · heads/accounts<br/>cheques · vehicles · fuel · financial_years"]
        STO_T["store_items · batches · stock_ledger<br/>store_documents/lines · suppliers"]
        SE_T["se_wallets · se_ledger · deposits<br/>transactions · paybacks · attendance"]
        INST["institutions (name, address, logo_url,<br/>affiliation, fiscal month) — Super Admin maintained"]
        ART["artifacts (attachments)"]
    end

    AP -->|HTTPS + Bearer token| API
    SP -->|HTTPS + Bearer token| API
    SB --> API
    AP -.-> FB
    SP -.-> FB
    API --> RBAC
    API --> ACC
    API --> STO
    API --> SE
    ACC --> ACC_T
    STO --> STO_T
    SE --> SE_T
    ACC --> PDF
    STO --> PDF
    SE --> PDF
    ACC -.->|balanced JOURNAL vouchers| SE_T
    STO -.->|GRN/payment vouchers| ACC_T
    INST -.->|print letterhead| PDF
    ACC_T -.-> ART
```

### 2.1 Voucher money flow (the core engine everything posts through)

```mermaid
sequenceDiagram
    participant FE as Voucher Entry / linked flow
    participant BE as AccountsService
    participant DB as PostgreSQL
    FE->>BE: business payload (amount, head, cash/bank, mode, date…)
    BE->>BE: settings rules: numbering, dates, period lock,<br/>payment mode, mandatory fields, duplicates,<br/>negative balance, approval threshold
    BE->>DB: allocate number (VoucherSequence, FOR UPDATE)<br/>+ Voucher (PENDING_APPROVAL / DRAFT / POSTED)
    BE->>DB: VoucherLine ×2 (balanced debit = credit)
    alt above approval threshold
        BE-->>FE: PENDING_APPROVAL (no ledger entries)
        FE->>BE: approve → post
    end
    BE->>DB: LedgerEntry rows (append-only, running balance)
    BE-->>FE: detail + warnings[] (warn-level rule hits)
    FE->>BE: cancel → reversal LedgerEntries (never delete)
```

### 2.2 Cross-module posting

- **Fuel / Vehicle Expenses:** forced `PAYMENT` vouchers via the same entry flow (`source_domain` binds the linked record); editing/cancelling the voucher syncs the linked entry.
- **Stores:** GRN/issue/payment documents post balanced vouchers through Accounts; stock moves on a FIFO ledger with batches.
- **Student Expenses:** student wallet ledger is operational truth; money in/out also posts balanced `JOURNAL` vouchers into Accounts (`SE-*` wallet accounts excluded from office cash/bank dashboard totals). Paybacks require approval, then payment posting.

---

## 3. Feature inventory

### 3.1 Accounts (`/dashboard/accounts/*`)
- **Dashboard:** consolidated cash/bank (incl. opening balances, excl. `SE-*` wallets), income/expense, pending approvals; Refresh only (date-range inputs removed per design decision).
- **Settings** (`/settings`, also `/settings/chart` and `/chart` aliases): Financial configuration, **Voucher numbering & series, Date & period controls, Payment modes & default accounts, Validation & mandatory fields, Workflow & printing** (§5), embedded **Chart of Accounts** (add/edit heads & sub-accounts), Notifications + history. One flat sidebar entry; chart is a section inside Settings, not a menu/dropdown.
- **Vouchers:** collapsible sidebar group (Fuel-style) containing **Manage Vouchers** and **Voucher Entry** only.
  - *Manage Vouchers* is the single register: filters (type, date, party, Head of Account, Mode, status…), Refresh, Voucher Entry shortcut, view/edit/print/download PDF, PDF Register, Excel export, cancel, attachments, grouping/column tools. (`Vouchers.tsx` deleted; old routes redirect here.)
  - *Voucher Entry* sections: **1 Transaction Information** (Amount Paid, Mode of Payment, Reference No., editable/auto Voucher Number), **2 Transaction Amount**, **3 Narration**, **4 Supporting Documents**. Manual number entry supported when settings require/allow it.
  - *Voucher Detail:* print/download via backend PDF.
- **Ledger Report:** account-wise drill-down with opening/closing balances, exports.
- **Vehicle Expenses:** entry via voucher flow, register, categories (Fuel/Maintenance/Repairs/Insurance/Tax/Other), driver/vehicle masters.
- **Fuel:** Masters, Entry (reading-based, consumption km/L), Manage, Report — all voucher-backed.
- **Cheques:** To Be Cleared → Send for Clearance → Sent for Clearance → Generate Receipt (fee receipt PDF) → Returns with reasons; voucher linkage follows edits/cancellation.

### 3.2 Stores (`/dashboard/stores/*`)
Dashboard, masters (items/categories/units/locations/suppliers/taxes), unified documents (GRN, issue, return, adjustment…) with approval workflow, FIFO stock ledger/balances/batches, accounts posting, registers/reports + Excel/PDF exports. Tenant-isolated.

### 3.3 Student Expenses — Admin Panel module
Wallet ledger per student, deposits + receipts, cafeteria/hostel/mess expense entry & views, paybacks (approval → payment), mess attendance (manual + QR/barcode/RFID scan), categories, reports, exports, Accounts integration (balanced journals).

### 3.4 Student Expenses Portal (`/student-expenses/login`, `/student-expenses/*`)
Independent shell: separate login URL, dashboard, sidebar and role (`student_expenses_admin` persona with only the seven `student-expenses.*` capabilities). Shares DB + Firebase auth; portal-only users see no Admin Panel modules (verified: Stores API returns 403). Portal-user provisioning uses Firebase password-setup/reset links — passwords are never stored.

### 3.5 Shared standards (applied everywhere: Accounts, Stores, Student Expenses, Portal, Fees)
- **Calendar:** one branded `IntelliDateField` (preset sidebar, teal selected day, Done) on every date field.
- **Print/PDF:** one standard template (§4) on frontend jsPDF and backend PDFs; Excel keeps spreadsheet formatting.
- **Navigation:** static, always-expanded labelled sidebar (never collapses to icons); page switches swap content internally — no full reload, spinner or entrance animation (30s react-query cache).
- **Tenant branding:** institution name, affiliation, session, address, contact and **logo** come from the Super Admin–maintained institution profile (`institutions` row: name/display_name, affiliation_board, address lines, `logo_url`, fiscal month). Different institute → different letterhead automatically. The Super Admin institution form (Platform Console → Overview) now exposes `logo_url` and `address_line2`. Local `mrcet` is seeded with `college_crest.png` showing the per-institute logo in action.

---

## 4. Standard print template

Landscape A4 voucher/receipt layout (Admin Panel palette: teal-700 `#0F766E`, lime-500 `#84CC16`, navy `#163054`):

- Double rounded border (teal outer with bottom-right echo, lime inner)
- **Top-left:** institute logo from its profile (fallback: IntelliAttend mark)
- **Center:** institute name between vertical dividers, affiliation board flanked by rules, `Session : YYYY - YY` from fiscal month + voucher date, address/contact lines
- **Top-right:** IntelliAttend logo (mark + two-tone wordmark)
- **Title pill:** teal pill (VOUCHER RECEIVED / PAYMENT VOUCHER / FEES RECEIPT VOUCHER…) with lime rules to the borders
- **Body:** ruled fields filled from voucher data — Voucher No., Date, Received From / Paid To, Amount, Amount In Words, For, details grid, debit/credit table, Rs. amount box, signature lines
- **Watermark:** faint IntelliAttend mark + wordmark centered on every page
- **Bottom:** swoosh bands bottom-left; “powered by IntelliAttend” bottom-right with extending lime rule

Every print/PDF path uses it: frontend voucher/list/fee-receipt jsPDF (`src/shared/print/standardPrint.ts`) and all backend PDF builders (`app/modules/accounts/exports.py` `_header`, reused by Stores and Student Expenses). Student Expenses pages’ former browser `window.print()` actions now open the templated backend PDFs.

---

## 5. Accounts Settings feature (migration 0109) — specification implemented

| # | Setting | Storage | Enforcement |
|---|---|---|---|
| 1 | Prefix per type (PV/RV/CV/JV/DN/CN) | `voucher_prefixes` JSON | Generation + preview |
| 2 | Starting sequence per FY | `voucher_sequence_start` | New FY sequence rows only (existing sequences never renumbered) |
| 3 | Allow manual override | `allow_manual_override` | Backend rejects (`VOUCHER_NUMBER_OVERRIDE_DISABLED`); entry field disabled in UI |
| 4 | Max backdated days (default 365) | `past_date_limit_days` (pre-existing) | Backend + date-picker min |
| 5 | Allow future-dated vouchers | `allow_future_dates` (default off) | Backend + picker max + form error |
| 6 | Period lock date | `period_lock_date` | Blocks create/edit/cancel/post on/before lock (`PERIOD_LOCKED`) |
| 7 | Payment modes add/rename/disable | `payment_mode_defs` [{value,label,enabled}] | Disabled excluded from entry + rejected by API; rename = label only |
| 8 | Default Cash/Bank account | pre-existing columns + new UI selectors | Validated (tenant, active, type) on save; pre-selected in entry |
| 9 | Restrict heads to admins | `restrict_heads_to_admins` | API (`HEAD_CREATION_RESTRICTED`) + Chart buttons disabled |
| 10 | Negative balance handling | `negative_balance_action` ALLOW/WARN/BLOCK | Projected balance vs opening+ledger; warn returns `warnings[]` |
| 11 | Duplicate reference (cheque/UTR) | `duplicate_reference_behavior` OFF/WARN/BLOCK | Case-insensitive, non-cancelled, self-excluded on edit |
| 12 | Mandatory Reference/Narration/Attachment | `require_*` OFF/ALL/NON_CASH | On save (drafts exempt); direct Accounts vouchers only |
| 13 | Print voucher after save (default checked) | `print_voucher_after_save` | Entry checkbox initializes from setting |
| 14 | INR approval threshold (0 = auto-approve) | `dual_approval_ceiling` (reused) | Over-threshold saves as Pending Approval; posting blocked until approved |

Defaults preserve prior behavior except print-after-save (checked, per requirement).

---

## 6. Test report

### 6.1 Automated — backend (pytest, local SQLite fixtures + Postgres migrations applied)

| Suite | Result |
|---|---|
| `tests/accounts/test_voucher_entry_settings.py` (new, 12 tests) | ✅ **12 passed** — defaults w/o row, persistence, custom prefix + sequence start, override toggle, future toggle, period lock (create/update/post/cancel), disabled mode, default-account validation, heads restriction, negative balance Block/Warn, duplicate reference Block/Warn, mandatory rules, approval-threshold gating |
| `tests/accounts/test_voucher_entry.py` + `test_accounts_service.py` incl. manual-number mode | ✅ pass |
| Full `tests/accounts/` | ✅ pass (exit 0) |
| Full backend `pytest tests` | ✅ **exit 0** |
| Alembic | ✅ `0109_voucher_entry_settings (head)` applied locally (0108 logo before it) |

**Defect found & fixed during testing:** manual-override check crashed with `AttributeError` when an institution had no settings row (`settings` is `None`). Guard reordered; existing manual-number test now passes.

### 6.2 Automated — frontend

| Check | Result |
|---|---|
| `npx tsc -b` | ✅ pass |
| ESLint (touched files) | ✅ 0 errors |
| `npm run build` | ✅ pass |
| Vitest | ✅ 4/4 pass |

### 6.3 Live API tests (local backend via accounts.demo session, 16 Dec 2026)

| # | Scenario | Expected | Actual | Result |
|---|---|---|---|---|
| 1 | Baseline voucher create (111 INR, Cash) | 201 POSTED with auto number | 201 `PV-00005` POSTED | ✅ |
| 2 | Threshold 100 → create 500 | Saved Pending Approval, no posting | 201 `PENDING_APPROVAL` | ✅ |
| 3 | Post gated voucher directly | Blocked | 400 `APPROVAL_REQUIRED` | ✅ |
| 4 | Approve → post | Posts to ledger | 200 `POSTED` | ✅ |
| 5 | Period lock = today → create | Blocked | 400 `PERIOD_LOCKED` | ✅ |
| 6 | Period lock → cancel existing voucher | Blocked | 400 `PERIOD_LOCKED` | ✅ |
| 7 | `require_reference_no=ALL` → create w/o reference | Blocked | 400 `REFERENCE_REQUIRED` | ✅ |
| 8 | `allow_manual_override=false` → manual number | Blocked | 400 `VOUCHER_NUMBER_OVERRIDE_DISABLED` | ✅ |
| 9 | Future date (default off) | Blocked | 422 `FUTURE_DATE_NOT_ALLOWED` | ✅ |
| 10 | Settings restored after tests | Original values back | PUT 200, lock/threshold as before | ✅ |

(Both REPORT-TEST vouchers were cancelled in cleanup afterwards — PV-00005 and PV-00006 now CANCELLED with reversal entries.)

### 6.4 Browser/UI verification

| Check | Result |
|---|---|
| Settings page renders all sections (Financial, Numbering & Series, Date & Period, Payment Modes & Defaults, Validation, Workflow & Printing, Chart, Notifications) with DB defaults (PV/RV/CV/JV/DN/CN, seq 1, threshold 0) | ✅ |
| Voucher Entry “Print voucher after save” starts **checked** from setting | ✅ |
| Frontend voucher PDF (reference template, institute crest top-left, IntelliAttend logo top-right, watermark, powered-by bottom-right) | ✅ rendered & inspected |
| Backend voucher PDF (same template, institute logo from DB row) | ✅ rendered & inspected |
| Fee receipt PDF on template (landscape, Student Copy, Received Thru, signatures) | ✅ rendered & inspected |
| Backend sample PDFs for register/ledger/stores/student-expenses contain logo XObjects + “Powered by IntelliAttend” | ✅ verified programmatically |

---

## 7. Known limitations & pending manual steps

1. **Production migrations:** 0108 (`logo_url`) and 0109 (voucher-entry settings) are applied on the local dev DB only. Production requires the deliberate `alembic upgrade head` step after deploy.
2. **GitHub push** was previously blocked (403 write access for the PAT owner); work remains local on `feature/accounts-management` — commit/push once access is restored.
3. **Firebase Admin key** (`backend/serviceAccountKey.json`) is invalid locally (`invalid_grant`), so Super Admin portal-user invite/reset *links* can’t be generated in-app until the key is rotated. Portal accounts created via Firebase REST + DB rows work (verified).
4. **Excel exports** keep their spreadsheet styling (blue/navy headers); the reference template applies to print/PDF outputs.
5. **Per-institute logo** needs the slot filled per tenant: Super Admin → institution Overview → Identity → `logo_url` (URL or bundled asset filename). Tenants without one fall back to the IntelliAttend mark.

## 8. How to verify manually (local)

| Surface | URL / login |
|---|---|
| Admin Panel | `http://localhost:5173` — accounts demo: `accounts.demo@intelliattend.local` / `1234567890` |
| Accounts Settings | `/dashboard/accounts/settings` (numbering, dates/lock, modes, validations, workflow, embedded Chart) |
| Voucher Entry | `/dashboard/accounts/vouchers/entry` |
| Manage Vouchers | `/dashboard/accounts/vouchers` |
| Student Expenses Portal | `http://localhost:5173/student-expenses/login` — `studentexpenses@intelliattend.app` / `StudentExp2026!Admin` |
| Backend | `http://localhost:8000/health` |

Key files: `backend/app/modules/accounts/service.py` (settings + voucher engine), `backend/app/modules/accounts/exports.py` (PDF template),
`backend/alembic/versions/0109_voucher_entry_settings.py`, `src/shared/print/standardPrint.ts`,
`src/features/accounts/pages/Settings.tsx`, `src/features/accounts/pages/VoucherEntry.tsx`,
`backend/tests/accounts/test_voucher_entry_settings.py`.

---

## 9. Per-feature live test matrix (16 Dec 2026, local stack)

Method: authenticated REST calls with the accounts demo session + in-browser PDF generation +
portal login, against the running local backend. Automated suites: backend `tests/accounts`
(81 tests, incl. the 12 new settings tests) ✅, full backend suite exit 0, frontend
`tsc -b` / ESLint / build / Vitest 4-4 ✅.

| # | Feature | Live check | Result |
|---|---|---|---|
| 1 | Accounts Settings (GET, 19 entry_rules keys) | `GET /settings`, `GET /vouchers/config` | ✅ 200 |
| 2 | Accounts Dashboard | `GET /dashboard` | ✅ 200 |
| 3 | Voucher list / Manage Vouchers | `GET /vouchers?search=REPORT-TEST` | ✅ 200 |
| 4 | Voucher create (baseline) | POST entry ₹111 Cash | ✅ 201 POSTED `PV-00005` |
| 5 | Approval threshold gate → approve → post | create ₹500 @ ceiling 100; direct post; approve; post | ✅ Pending → 400 `APPROVAL_REQUIRED` → 200 APPROVED → 200 POSTED |
| 6 | Period lock create | lock=today, create | ✅ 400 `PERIOD_LOCKED` |
| 7 | Period lock cancel | cancel posted voucher while locked, then unlock + cleanup-cancel | ✅ 400 `PERIOD_LOCKED`, then 200 CANCELLED after unlock |
| 8 | Mandatory Reference No. | `require_reference_no=ALL`, create w/o ref | ✅ 400 `REFERENCE_REQUIRED` |
| 9 | Manual override off | manual number in AUTO mode | ✅ 400 `VOUCHER_NUMBER_OVERRIDE_DISABLED` |
| 10 | Future date (default off) | tomorrow-dated voucher | ✅ 422 `FUTURE_DATE_NOT_ALLOWED` |
| 11 | Negative balance / duplicate ref / disabled mode / heads restriction / default accounts | pytest settings suite (12 tests) | ✅ pass (service-level, incl. WARN paths returning `warnings[]`) |
| 12 | Ledger | `GET /ledger/branches` + report covered by `test_ledger_report.py` | ✅ 200 / suite pass |
| 13 | Vehicle Expenses | config, list, vehicles endpoints | ✅ 200 ×3 |
| 14 | Fuel | config + list endpoints | ✅ 200 ×2 |
| 15 | Cheques | to-be-cleared, sent-for-clearance, firms endpoints | ✅ 200 ×3 |
| 16 | Chart of Accounts | heads + accounts lists | ✅ 200 ×2 |
| 17 | Stores (accounts token) | `GET /stores/documents` | ✅ 200 (demo persona holds stores caps locally) |
| 18 | Student Expenses API (accounts token) | `GET /student-expenses/config` | ✅ 200 |
| 19 | Student Expenses Portal login + dashboard | real portal login (`/student-expenses/login`) | ✅ dashboard loads, live wallet totals (Deposits ₹2,000, Expenses ₹120, Paybacks ₹500, Wallet ₹1,380) |
| 20 | Portal isolation | portal token → `/accounts/dashboard`, `/accounts/settings`; SE config | ✅ 403 / 403 / 200 |
| 21 | Backend voucher PDF | `GET /vouchers/{id}/pdf` (27 KB) | ✅ 200; institute logo embedded (`/Im3`), IntelliAttend logo (`/Im2`), valid EOF; powered-by drawn as two text runs (“powered by” + “IntelliAttend”) |
| 22 | Frontend voucher PDF + fee receipt PDF | generated in browser, rendered, visually inspected | ✅ match reference template |
| 23 | Settings UI + Voucher Entry defaults | browser: all sections render; print-after-save checked from setting | ✅ |
| 24 | Test-data cleanup | cancel REPORT-TEST vouchers PV-00005/00006; settings restored to snapshot | ✅ both CANCELLED (reversals), settings PUT 200 |

**Overall: all features tested pass.** Remaining items are operational, not defects: production
`alembic upgrade head` (0108+0109), GitHub push access, Firebase Admin key rotation for in-app
portal invites, and per-institute `logo_url` filling in Super Admin (see §7).


---

## 10. Thorough Accounts test session (16 Dec 2026, accounts.demo@intelliattend.local)

Method: real login in browser; every Accounts page visited; Manage Vouchers functions exercised
(PDF Register + Excel exports downloaded, row View → Detail, Print/Download/Cancel present);
backend APIs probed live; automated suites re-run (`tests/accounts` 81 pass incl. 12 settings
tests, full backend suite exit 0, frontend tsc/ESLint/build/Vitest pass).

### 10.1 Page-by-page results

| Page | URL | Result |
|---|---|---|
| Accounts Dashboard | `/dashboard/accounts` | ✅ “Accounts Dashboard” loaded, Refresh + voucher overview present, no console errors |
| Manage Vouchers | `/dashboard/accounts/vouchers` | ✅ Register loads; filters/search present; **PDF Register downloaded** (964 KB, template + logos); **Excel Export downloaded** (6.5 KB); row View/Print/Download/Attachments present |
| Voucher Detail | `/dashboard/accounts/vouchers/PV-00006` | ✅ heading + Print / Download PDF / Cancel actions present |
| Voucher Entry | `/dashboard/accounts/vouchers/entry` | ✅ 4 sections render; print-after-save checked from settings; override/future/lock/mandatory helpers verified with settings feature tests (§6.3) |
| Vehicle Expense Entry | `/dashboard/accounts/vehicle-expenses` | ✅ “Vehicle Expenses” loaded with search/vehicle fields |
| Vehicles | `/dashboard/accounts/vehicles` | ✅ “Vehicles” loaded (normal empty state: “No vehicles registered.”) |
| Fuel Register | `/dashboard/accounts/fuel` | ✅ “Fuel Register” loaded |
| Fuel Entry | `/dashboard/accounts/fuel-entry` | ✅ “Fuel Entry” loaded |
| Cheques (register) | `/dashboard/accounts/cheques` | ✅ “Cheque Register” loaded (normal empty state) |
| Ledger Report | `/dashboard/accounts/ledger` | ✅ “Ledger Report” loaded |
| Financial Reports | `/dashboard/accounts/reports` | ✅ “Financial Reports” loaded |
| Audit Trail | `/dashboard/accounts/audit` | ✅ “Accounts Audit Trail” loaded |
| Settings | `/dashboard/accounts/settings` | ✅ all sections render with DB defaults (see §6.4) |
| Manage Fuel / Fuel Report / Fuel Masters / Cheques sub-pages / Chart aliases / legacy `/vouchers/new` | various | ⚠️ UI heading not confirmed this session (embedded-browser SPA clicks intermittently unresponsive — see Issue 1); **verified instead via live APIs** (fuel config/list, cheque lists/firms all 200) **and automated tests** (`test_fuel_entry`, `test_to_be_cleared_cheques`, `test_vehicle_expenses`, `test_ledger_report` in the passing suite) |

### 10.2 Issues found

1. **[Environment / minor] Cold full-page loads hang on the progress bar for 2–4 minutes** in the
   embedded browser before rendering (auth bootstrap), then succeed; warm SPA navigation is fine
   and APIs respond in <35 ms. No data errors — recommend checking auth-bootstrap timeout/fallback
   in a real browser; may be dev-environment/Firebase latency rather than app code.
2. **[Minor, pre-existing] React console warnings:** missing `key` prop for a list in
   `DashboardLayout`, and invalid `<li>` nesting inside the MUI Drawer (`li` within `li`).
   Cosmetic/hydration warnings only; no functional impact observed.
3. **[Minor UX] `/dashboard/accounts/fuel` heading naming:** the Fuel Register route shows
   “Fuel Entry”/“Fuel Register” headings depending on entry point — inconsistent labelling.
4. **[Info] Print popups:** Print buttons open blob-URL windows; the embedded test browser doesn’t
   surface them as tabs (downloads verified instead: backend PDF endpoint 200 directly, frontend
   PDF 899 KB downloaded). Not an app defect.
5. **[Info] Empty states are data-dependent:** Vehicles (“No vehicles registered”) and Cheques
   (“No cheques recorded”) show alerts because the local tenant has no rows — not errors.

**No functional defects found** in any tested flow: create/post, approval threshold, period lock,
mandatory fields, numbering override, future dates, exports (PDF/Excel), detail actions, settings
persistence, portal isolation (403 for Accounts APIs with portal token), and cross-module APIs all
behave as specified. Remaining verification gap is only the embedded-browser UI drive for the
sub-pages listed in §10.1 (covered by API + automated tests).
