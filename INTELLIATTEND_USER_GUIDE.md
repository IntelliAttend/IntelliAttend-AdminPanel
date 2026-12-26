# IntelliAttend — Feature User Guide (Accounts, Stores, Student Expenses)

**Date:** 16 Dec 2026 · For: Accounts users, Stores users, Student Expenses operators, Super Admin (institute setup)

> Every screen shows only what your role is allowed to do. If you don’t see a menu, your role doesn’t have that permission — ask your administrator. All amounts are in INR and stored exactly (2 decimal places). Nothing is ever deleted permanently: cancellations post reversal entries so history always balances.

---

## 1. Signing in and moving around

1. Open the Admin Panel URL (e.g. `http://localhost:5173` local, your institute’s domain in production).
2. Sign in with your email/password. The system sends you to your own dashboard (Accounts users land on Accounts).
3. Left sidebar is always expanded with labels:
   - **Accounts Overview** – dashboard
   - **Vouchers ▸** – Manage Vouchers, Voucher Entry
   - **Ledger Report**
   - **Vehicles & Expenses** – Vehicles, Vehicle Expense Entry
   - **Fuel ▸** – Fuel Register, Fuel Entry, Manage Fuel, Fuel Report, Fuel Masters (where shown)
   - **Cheques ▸** – Cheque Register, To Be Cleared, Sent for Clearance
   - **Reports**, **Settings**, **Audit Trail**
   - Plus **Stores** and **Student Expenses** groups if your role has them.
4. Clicking a menu swaps the page instantly (no full reload). Date fields everywhere use the same branded calendar — click a date box, pick a preset (Today, This Week, This Month…) or a day, then **Done**.
5. **Student Expenses Portal** users sign in at `/student-expenses/login` and see only the portal (see §9).

---

## 2. Accounts Dashboard (`/dashboard/accounts`)

**What it shows:** consolidated cash & bank balances (including opening balances; student wallet accounts are excluded), income/expense totals, voucher counts, pending approvals, recent transactions — all from the posted ledger.

**How to use:**
1. Open **Accounts Overview**.
2. Press **Refresh** to re-read the ledger (data also auto-refreshes).
3. Tiles for Monthly Transactions / vehicle report / stores link through to detail pages.

---

## 3. Chart of Accounts (inside Settings)

Heads of Account (e.g. Assets, Expenses, Income) contain Sub-Accounts/Ledgers (e.g. Cash in Hand, Main Bank, Stationery Expenses) with codes, nature (Debit/Credit) and opening balances. Every voucher posts to a head + account pair.

**How to use:**
1. Go to **Settings → Chart of Accounts** section.
2. **Add head:** Add head → code, name, category, nature → save.
3. **Add account:** Add account → pick head, code, name, type (Cash/Bank/General…), opening balance + nature.
4. If your administrator enabled *“Restrict new Heads to Administrators only”* (Settings), these buttons are disabled for non-admins.

---

## 4. Accounts Settings (`/dashboard/accounts/settings`) — required permission: *Manage Settings*

Configure once; Voucher Entry and the backend enforce these rules automatically.

### 4.1 Financial configuration
- **Financial year starts:** month your FY begins (default April). Voucher sequences reset per FY.
- **Base currency:** INR.
- **INR approval threshold:** `0` = auto-approve everything. If set (e.g. 10,000), any voucher **above** it is saved as *Pending Approval* and cannot post until an admin approves it (see §7).

### 4.2 Voucher numbering & series
- **Format:** tokens `{PREFIX} {TYPE} {FY} {SEQ}` — e.g. `{PREFIX}-{SEQ:5}` → `PV-00001`. `{SEQ:4}` pads to 4 digits.
- **Auto/Manual:** Auto = system generates; Manual = user must type the number every time.
- **Allow manual override:** ON lets users type over the auto number in Auto mode; OFF locks the field to the generated number.
- **Starting sequence:** first number of each new FY (default 1). Changing it later does **not** renumber an existing FY.
- **Prefixes per type:** Payment `PV`, Receipt `RV`, Contra `CV`, Journal `JV`, Debit Note `DN`, Credit Note `CN` — editable.

### 4.3 Date & period controls
- **Allow past-dated vouchers** + **Maximum backdated days** (default 365; 0 = no limit, still bounded by FY).
- **Allow future-dated vouchers:** off by default (future dates blocked in form + server).
- **Period lock date:** vouchers dated **on or before** this date cannot be created, edited, cancelled or posted. Typical use: set it to month-end after closing, then clear/replace next month. Use **Clear lock** to remove.

### 4.4 Payment modes & default accounts
- Mode list editor: **Code** (stable, e.g. `UPI`), **Display label** (e.g. “UPI / GPay”), **Enabled** switch, delete, and **Add payment mode**.
  - Renaming changes only the label — history keeps the code.
  - Disabled modes disappear from new voucher entry and are rejected by the server.
  - Built-ins: Cash, Bank Transfer, Cheque, UPI, NEFT, RTGS, Card, Other.
- **Default Cash / Bank account:** pre-selected in new vouchers for Cash / bank modes.

### 4.5 Validation & mandatory fields
- **Negative Cash/Bank balance:** *Allow* (default) / *Show warning* (save succeeds, warning shown) / *Block save*.
- **Duplicate reference numbers:** *Off* / *Warn only* / *Block save* — for cheque/UTR/reference numbers already used on another voucher.
- **Require Reference No. / Narration / Attachment:** each can be *Not required*, *All vouchers*, or *Only when mode is not Cash*. Enforced on save (drafts exempt).
- **Restrict new Heads/Sub-Accounts to Administrators only:** see §3.

### 4.6 Workflow & printing
- **Default “Print voucher after save” to checked:** the entry form’s print checkbox starts in this state (users can still untick per voucher).

> After changing settings, press **Save all voucher settings** (bottom of the voucher sections) or the section Save buttons. Changes apply immediately to new entries.

---

## 5. Voucher Entry (`/dashboard/accounts/vouchers/entry`)

One form creates a balanced double-entry voucher. You never type debit/credit lines — the system derives them.

**Sections:**
1. **Transaction Information** — type, voucher number (auto preview or manual per §4.2), date, party (Payment To / Received From), **Amount Paid**, **Mode of Payment**, Reference No., cheque details when mode = Cheque.
2. **Transaction Amount** — head of account + ledger account, cash/bank account.
3. **Narration** — purpose of the transaction (required in some settings, §4.5).
4. **Supporting Documents** — attach bills/photos (required in some settings).

**How to create a payment:**
1. Type = **Payment** → Payment To (start typing; suggestions appear), date, amount.
2. Mode of Payment (Cash/UPI/Cheque/NEFT… — only enabled modes you configured) and the matching Cash/Bank account (auto-corrects when you change mode).
3. Head + Ledger account (e.g. Expenses → Stationery).
4. Narration; attach the bill if required/shown.
5. Tick **Print voucher after save** if you want the printable PDF (§10) immediately.
6. **Save voucher** (or Save & Print). Outcomes:
   - Below threshold → **Posted** (ledger updated instantly, green success message).
   - Above approval threshold → **Pending Approval** (amber message) until an admin approves (§7).
   - Drafts (where offered) stay **DRAFT** and are editable.

**Other types:** Receipt (money in: cash/bank debit, income credit), Contra (cash↔bank transfer; mode ignored), Journal (adjustment between accounts), Debit/Credit Notes.

**Rules you’ll see enforced live:** future date blocked (unless enabled), backdate limit, period-locked dates rejected, manual number required/locked per settings, mandatory-field errors under the field, duplicate-reference and negative-balance warnings in the save message.

---

## 6. Manage Vouchers (`/dashboard/accounts/vouchers`) — the register

- **Find:** search + filters (type, date range, party, Head of Account, Mode, status…), **Reset**, **Refresh**.
- **Columns** button: show/hide and reorder columns. Row click → detail.
- **Row actions:** View, **Print** (opens printable PDF), **Download PDF**, Attachments, Cancel.
- **Top actions:** **Voucher Entry**, **Excel Export**, **PDF Register** (printable register on the standard template).
- **Editing:** only **Draft / Pending Approval** vouchers can be edited. Posted vouchers are corrected by **Cancel** (posts a reversal — history is never deleted) and re-entry.
- **Grouping:** group rows (e.g. by date/type) for review; exports respect current filters.

---

## 7. Approvals and posting

1. Voucher above the §4.1 threshold lands in **Pending Approval** (visible in Manage Vouchers filter + dashboard count).
2. An approver opens it → **Approve** → voucher becomes **Approved**.
3. **Post** (approve flow in Manage/Detail) posts it to the ledger. Until then, no ledger entries exist for it.
4. Trying to post a gated voucher without approval returns `APPROVAL_REQUIRED`.
5. Users without approve permission always create Pending vouchers; approvers/admins post immediately (below threshold).

---

## 8. Ledger, Reports, Audit

- **Ledger Report:** pick branch/account + date range → opening balance, every posting, running balance, closing balance. Export Excel/PDF or Print. Click a transaction to trace its voucher.
- **Financial Reports:** summary reports drawn from posted vouchers (same data as the register).
- **Audit Trail:** who created/approved/posted/cancelled what, and when (append-only; cancellations record the reason).

---

## 9. Vehicles, Fuel, Cheques

### Vehicles & Vehicle Expenses
1. **Vehicles:** register vehicles (number, name, type, driver…).
2. **Vehicle Expense Entry:** pick vehicle + expense category (Fuel, Maintenance, Repairs, Insurance, Tax, Other — categories map to seeded heads), amount, payment mode/account. This creates a Payment voucher + linked expense in one save; editing/cancelling there syncs here.

### Fuel
1. **Fuel Masters:** fuel types, stations, categories used by entry.
2. **Fuel Entry:** vehicle, opening/closing readings, litres, rate, station → consumption (km/L) computed; creates the payment voucher.
3. **Fuel Register:** every posted fuel voucher; Print/Excel from here.
4. **Manage Fuel:** search/group/review/export filtered fuel transactions; row View/Edit/Print/Cancel.
5. **Fuel Report:** date/branch fuel reporting with printable/PDF output and paging.

### Cheques
1. **Receive cheque** (Cheque Register → New): student/fee, cheque no, bank, dates, firm → status **To Be Cleared**, linked voucher created.
2. **To Be Cleared:** filter by date/firm, select cheques → **Send for Clearance** (sent date/remarks).
3. **Sent for Clearance:** mark **Cleared** → generates the fee receipt PDF (printable, §10); or **Return** with a reason (configured list, e.g. Insufficient Funds) → reverse handling per workflow.
4. Cheque history per cheque is append-only; cancelling the linked voucher cancels the cheque trail.

---

## 10. Printing (standard template)

Every Print/PDF in Accounts, Stores, Student Expenses and Fees uses one template (landscape A4):

- **Top-left:** your institute’s logo (set by Super Admin, §12) · **Center:** institute name, affiliation board, session (from fiscal month + voucher date), address/contact · **Top-right:** IntelliAttend logo
- **Title pill** (e.g. VOUCHER RECEIVED, PAYMENT VOUCHER, FEE RECEIPT) with voucher details below: Voucher No., Date, Received From/Paid To, Amount, Amount In Words, “For” narration, head/account/mode/reference/status grid, debit-credit table, amount box, signatures
- **Watermark:** faint IntelliAttend logo centre-page · **Bottom:** swoosh bands + “powered by IntelliAttend”
- **PDF Download** saves the same file; **Print** opens it ready to print. If nothing opens, allow popups for this site.

---

## 11. Stores (`/dashboard/stores`) — if your role includes it

- **Masters:** item categories, items, units, locations, suppliers, tax rates.
- **Purchase Entry/View/Returns:** GRN-first buying flow (entry → submit → approve → confirm inward updates FIFO stock batches → accounts posting).
- **Sale Entry/View/Returns, Outward Entry/View:** issue stock to departments/customers with batch/FIFO costing.
- **Manage Inwards, Stock Overview, Low Stock, Stock Transfers, Adjustments:** stock position, movements between locations, corrections (all ledger-backed, no direct edits).
- **Reports / Management Reports:** stock and movement reports with Excel/PDF exports (same print template for PDFs).

Rule of thumb: stock quantities come only from documents (never type a balance); corrections use Adjustment/Return documents so valuation history stays intact.

---

## 12. Student Expenses

### 12.1 Admin Panel module (`/dashboard/student-expenses`)
- **Dashboard:** deposits, cafeteria/hostel/mess expenses, paybacks, wallet balances from live wallet records.
- **Students:** student wallet overview (admission no., balance).
- **Deposits:** record money in (category, mode, reference) → receipt PDF per deposit; filters + Excel/PDF export.
- **Cafeteria / Hostel / Mess Entry & View:** charge a student’s wallet (items/rates or fixed charges; hostel room/bed where relevant). Mess attendance can be marked manually or by QR/barcode/RFID scan and drives mess charges.
- **Paybacks:** refund requests → **Approve** → **Pay** (posts wallet debit + accounts journal). Receipt PDF per payback.
- **Categories:** manage expense/deposit categories.
- **Reports:** register/report exports (Excel/PDF; Print opens the templated PDF).

### 12.2 Student Expenses Portal (`/student-expenses/login`)
Separate sign-in for Student Expenses operators: own dashboard/sidebar, **only** Student Expenses screens (no Accounts/Stores/Admin modules — enforced by role, APIs return 403). Same workflows as §12.1. Accounts for the portal are created by the Super Admin (invite/password-setup link — passwords are never stored or shared).

**Money rule:** wallet balance = deposits (+ opening) − expenses − paybacks, mirrored into Accounts as balanced journals; office cash/bank dashboard excludes student wallet accounts.

---

## 13. Institute branding (Super Admin only)

Institute name, display name, affiliation board, address, contact, fiscal-year start and **logo** are maintained by the Super Admin in **Platform Console → institute → Overview** (Identity / Affiliation / Location & contact). Every printed document reads from there — change it once and all vouchers/receipts/registers update. Logo URL accepts an https URL or a bundled asset filename; leave empty to show the IntelliAttend mark top-left.

---

## 14. Common tasks (recipes)

**Month-end close:** 1) Open Settings → Date & period → set **Period lock date** to the last day of the month → Save. 2) Team works in the new month; locked dates reject create/edit/cancel/post. 3) Next close, move the lock date forward.

**Pay a vendor ₹25,000 by UPI (above ₹10,000 threshold):** Voucher Entry → Payment, vendor, 25000, UPI + bank account, expense head/account, narration, attach bill → Save → status *Pending Approval* → approver opens Manage Vouchers → Approve → Post → Print.

**Fix a wrong posted voucher:** Manage Vouchers → open it → **Cancel** (reason required) → ledger reverses automatically → create the corrected voucher. Never edit a posted voucher.

**Cheque received today:** Cheques → New (receive) → To Be Cleared → select → Send for Clearance → Sent list → Cleared → print fee receipt for the student.

**Fuel fill today:** Fuel Entry → vehicle, readings, litres × rate → Save (voucher posts) → Fuel Register shows it; Manage Fuel for corrections.

**New payment mode (e.g. “Card”):** Settings → Payment modes → Add (code `CARD`, label “Card”, enabled) → Save → it appears in Voucher Entry immediately.

---

## 15. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| “Period locked” error | Voucher date ≤ Settings period lock date (§4.3). Pick a later date or ask admin to move/clear the lock |
| Voucher number field locked | Auto mode + override disabled in Settings (§4.2) — intended; clear manual entry to use auto number, or ask admin |
| “Manual number required” | Settings mode = Manual (§4.2) — type the number |
| Save blocked: duplicate reference | Same reference/UTR already used on a live voucher — check Manage Vouchers search, or change reference / ask admin to set duplicate handling to Warn |
| Negative-balance warning/block | Cash/bank would go below zero — record the deposit/receipt first, or admin sets §4.5 action |
| Stuck in Pending Approval | Amount above §4.1 threshold — needs approver (Approve → Post, §7) |
| Mode missing from dropdown | Mode disabled in Settings (§4.4) — enable it |
| Print doesn’t open | Allow popups/downloads for this site; or use Download PDF |
| Institute logo wrong/missing on prints | Super Admin sets it in Platform Console (§13); empty = IntelliAttend mark |
| Page sits on loading spinner | Wait/reload; if it persists >20 s you’ll see Retry / Go to sign-in — Retry first, then sign in again |
| Menu missing | Your role lacks that capability — ask Super Admin/institution admin |

---

*Related: `INTELLIATTEND_ACCOUNTS_REPORT.md` (architecture + progress), `ACCOUNTS_THOROUGH_TEST_REPORT.md` (test evidence).*
