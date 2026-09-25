# IntelliAttend — Attendance Report Engine

**Document type:** Technical / Quality Assurance specification
**Version:** 2.5.0 · **Status:** Verified · **Owner:** Platform Engineering
**Last updated:** 25 September 2026
**Scope:** Admin, Faculty, and HOD attendance reporting screens; PDF + Excel generation engine; supporting backend report endpoints.

---

## 1. Executive summary

The attendance report engine generates institutional-grade PDF and Excel artifacts for
three roles — **Admin**, **Faculty**, and **HOD** — covering section-level summaries,
student-level dossiers, and institutional exports. This document defines the engine's
contract: what it produces, how multi-day data is represented, the quality standards it
must hold, the audit performed against live data, and the fix log applied in this cycle.

A full QA audit was executed by driving the **real generator code** against **live data**
(15 sections `CSE_AIML_2A–4E`, 2,185 students, 2,247 attendance sessions) across the
complete selection matrix (1/3/7/25/30 dates × 1/3/9 sections × summary/detail/Excel ×
active/detained/all filters × portrait/landscape). **Ten defects** were found and fixed;
every fix was re-verified by regenerating real files and re-running the automated layout
and arithmetic audits.

---

## 2. Scope & capability matrix

| Dimension | Supported options |
|---|---|
| Date selection | Any set of dates via DayPicker (presets: Today, Yesterday, Last 7/30 days, This/Last month; Sunday + holiday auto-disabled). Summary reports allow up to **90** dates. |
| Section selection | Department-grouped section chips, per-section toggle, per-department select-all, global select-all/clear. |
| Student cohort | `active` (Regular), `detained` (Dropped/Condonation), `all` (Enrolled). |
| Report type | **Summary** (section-level) or **Detail** (student-level roster). |
| Output formats | PDF (summary + detailed dossier) and Excel (single-section, multi-section workbook). |
| Roles | Admin (all sections), Faculty (own sections only), HOD (department). |

### Output artifact matrix

| Selection | PDF — Summary | PDF — Detail dossier | Excel |
|---|---|---|---|
| 1 section, 1 date | Section table + day audit + signatures | Roster × 1 day | Roster × 1 day |
| 1 section, 2–7 dates | One table **per day** + day subtotal + consolidated summary + flags + signatures | Roster × N days | Roster × N days |
| 1 section, 8–30 dates | Landscape: consolidated summary + **day-by-day trend chart** + per-day tables | Roster × N days (landscape) | Roster × N days |
| 1 section, 31–90 dates | Landscape: summary + trend + **compact appendix** (all day tables) | Roster × N days (landscape) | Roster × N days |
| Multiple sections | Per-day tables grouped by section; consolidated cross-section summary | One dossier page-block per section | One worksheet **per section** in a shared workbook (aligned date columns) |

---

## 3. Architecture & data flow

```
React screen (Admin / Faculty / HOD)
        │  fetch per-date daily-summary (Promise.all, ≤90 dates)
        ▼
server  GET /api/v2/admin/reports/daily-summary        (admin / HOD)
        GET /api/v1/faculty/reports/daily-summary      (faculty, scoped to own sections)
        │  merge: present summed across days, roster kept constant, recorded-day aware
        ▼
front-end generators (TypeScript, pure functions)
  ├─ generatePdf.ts          → summary PDF (3 layout tiers)
  ├─ pdf/detailedPdf.ts      → student dossier PDF (autoTable)
  └─ excel/generateExcel.ts  → styled Excel (ExcelJS)
        ▼
In-app preview (iframe / virtualized Excel cards)  ·  Copy-to-clipboard summary  ·  Download
```

**Backend endpoints**

| Endpoint | Purpose |
|---|---|
| `GET /api/v2/admin/reports/sections` | All sections (+ roster counts) for the picker |
| `GET /api/v1/faculty/reports/sections` | Faculty's own sections (course, roster count) |
| `GET */reports/daily-summary?target_date&student_filter` | Per-date, per-section aggregates |
| `GET */reports/student-details?section_id&start_date&end_date&student_filter` | Per-student daily P/A grid |
| `GET /api/v2/admin/reports/attendance-export` | Server-side Excel (HOD path) |

**Merge semantics (front-end, all three screens).** Each selected date is fetched
independently; sections are filtered to the selection; `present` is summed across days,
`total_students` is kept constant (class size), and the aggregate rate is computed as
`Σ present / Σ enrolled` over **recorded** days only — identical to the PDF header value.
Days with no submitted session are flagged `recorded: false` and never dilute the rate.

---

## 4. Representation rules (single day vs multi-day)

This is the contractual behaviour the engine enforces, standardised after the audit.

1. **Single day** — one section table, one day-audit block, signatures. A single number
   is unambiguous: `present / enrolled`.
2. **Multi-day, PDF summary** — each day is presented as its own dated table with a
   `Day Subtotal Aggregate`, so per-day anomalies stay auditable. A consolidated audit
   summary and (for ≥8 days) a **day-by-day trend chart** precede the day tables. Every
   header, table, flag, and signature remains on the same page-set; pages flow naturally.
3. **Not-recorded days** — a day with no submitted session renders the section row as
   `Not Recorded` and the day subtotal as **`Attendance Not Recorded`** (italic, muted) —
   it must **never** print as `Enrolled: 0 | Present: 0 | Absent: 0`, nor imply *"all
   absent"* on a day that was simply not recorded.
4. **Multi-day, dossier (PDF) / Excel** — the roster is laid out as a **student × date
   matrix**. Every student receives a `P`/`A` on every session date; `-` appears only on
   dates the section had **no session**. Unmarked students are recorded as `A` (absent),
   consistent with the aggregate counts. Multi-section workbooks share **one aligned date
   axis** across sheets.
5. **Percentage consistency** — on-screen preview, copy-text, Excel, and PDF all use the
   same `Σ present / Σ enrolled (recorded days)` definition. There is exactly **one**
   number per scope, everywhere it is shown.
6. **Names & columns** — fixed column widths prevent the `Index %` header from wrapping,
   and keep the student-name column wide enough that real names (≤42 chars) render on a
   single line in landscape dossiers.

---

## 5. Generated artifact specifications

### 5.1 Summary PDF (`generatePdf.ts`)

- A4, portrait (1–7 days) or landscape (8+ days); branded first-page header, watermark,
  bank-statement border, footer (Report ID, page, confidential) on every page.
- Layout tiers: **short** (per-day tables), **medium** (summary + trend + per-day tables),
  **long** (summary + trend + flags + compact appendix).
- Trailing blocks: Consolidated Audit Summary (metric cards) → Critical Attention &
  Regulatory Compliance flags (<65% and pending recordings) → signature block, with
  whitespace balanced via a flow-based gap distributor.

### 5.2 Detail dossier PDF (`detailedPdf.ts`)

- Portrait ≤6 dates, landscape >6 dates; one page-block per section (multi-section
  dossiers concatenate sections, each with its own roster stats and signatures).
- Student × date matrix: `P` (green), `A` (red), `-` (muted), plus Present/Total/Index %
  columns with threshold colouring (≥75 green, 65–74 amber, <65 red).
- Roster meta strip: eligible / condonation / detained counts.
- Tables stop above the footer (bottom margin enforced); signatures move to a fresh page
  when the page is full.

### 5.3 Styled Excel (`generateExcel.ts`)

- A4 landscape, native **100% scale** print flow (never `fit-to-1-page`), title rows
  (1–6) repeated on every printed page via `Print_Titles`.
- Institutional header block, meta strip (section / cohort / period / generated-at),
  frozen panes (columns 1–3, rows 1–6), per-day P/A colouring, class-aggregate row,
  grand-total % cell, disclaimer row, and sheet protection.
- Single-section file or multi-section workbook with **aligned date columns**.

---

## 6. Quality assurance — audit results

Audit methodology: extracted live DB state through a harness that reproduces the server
aggregation byte-for-byte, drove the **unmodified generator code**, rendered the outputs,
and ran automated PDF layout (span-overlap / margin / page-fill) and Excel arithmetic
(Index % = Present/Total, per-day P-counts, merges, print setup) checks.

| # | Finding | Severity | Verdict after fix |
|---|---|---|---|
| 1 | Excel `fitToWidth=1` **and** `fitToHeight=1` squeezed 70×12 sheets to ~30–40% (unreadable) | High | ✅ Native-scale print + repeated title rows |
| 2 | On-screen multi-day % differed from PDF (÷ #days twice; 0.3% vs correct 8.1%) | High | ✅ Single definition everywhere |
| 3 | Not-recorded day printed `Enrolled: 0` / implied all-absent | High | ✅ `Attendance Not Recorded` label |
| 4 | Header subtitle/accreditation text overlap (all PDFs) | Medium | ✅ Leading corrected |
| 5 | Detail PDF last row ran under the footer | Medium | ✅ Bottom margin enforced |
| 6 | Faculty section picker showed `0 students` | Medium | ✅ Roster count from endpoint |
| 7 | `Index %` header wrap + squeezed name column (landscape) | Low | ✅ Fixed column widths |
| 8 | Dossier grid `-` for unmarked students vs counts treating them absent | Low | ✅ `A` filled on session dates |
| 9 | 31+ day summary unreachable (arbitrary cap) | Low | ✅ Cap raised to 90 |
| 10 | Multi-section workbook had inconsistent date columns | Low | ✅ Aligned date axis |

**Regression gates (all green):** `tsc -b` · `npm run build` · `npm run lint` (0 errors) ·
`ruff check` · `mypy --ignore-missing-imports` · `python -m py_compile`. Generated files
re-audited: header overlap `0`, footer overlap `0`, `Index %` wrap `0`, and
`Attendance Not Recorded` labels present on every not-recorded day.

---

## 7. Security & integrity

- **Access scoping:** Faculty report endpoints restrict results to the faculty's own
  sections (timetable allocations + authored sessions); `student-details` returns
  `403` for sections not assigned to the caller.
- **AuthN/AuthZ:** all report endpoints require a valid token via `authorize()`; the
  AdminPanel attaches credentials at the client layer and strips them on 401.
- **Sheet protection:** generated Excel sheets are protected against accidental edits
  (unlockable by the reviewer via *Review → Unprotect Sheet*).
- **Document integrity:** PDFs carry watermarks, an audit footer (Report ID + generation
  timestamp), and an anti-tamper disclaimer; files are system-generated, never
  user-authored.
- **Output hygiene:** no student records are logged; report payloads are fetched
  per-request and never persisted in the client.

---

## 8. Fix log (this cycle)

| Ref | Component | Change |
|---|---|---|
| FIX-2026-01 | `excel/generateExcel.ts` | Removed one-page fit; added `printTitlesRow`; unified multi-section date axis |
| FIX-2026-02 | `reports/pages/Reports.tsx`, `faculty-self/pages/FacultyReports.tsx`, `hod/pages/DepartmentReports.tsx` | Corrected aggregate-rate definition in preview cards and copy-text (recorded-day aware) |
| FIX-2026-03 | `pdf/tables.ts` | `drawDayTotal` now emits `Attendance Not Recorded` for unrecorded days |
| FIX-2026-04 | `pdf/primitives.ts` | Header Band-A leading increased (no more subtitle/accreditation collision) |
| FIX-2026-05 | `pdf/detailedPdf.ts` | Table bottom margin above the footer; fixed stat/date column widths |
| FIX-2026-06 | Server `reports/attendance_report.py` + AdminPanel `FacultyReports.tsx` | Faculty sections endpoint returns `student_count`; picker displays it |
| FIX-2026-07 | `pdf/detailedPdf.ts` | `Index %` no longer wraps; name column widened (single-line names) |
| FIX-2026-08 | Server admin + faculty `student-details` | Fill `A` for unmarked students on session dates (register-accurate grids) |
| FIX-2026-09 | All three report screens | Summary cap raised 30 → 90 days (unblocks the compact-appendix tier) |
| FIX-2026-10 | `excel/generateExcel.ts` | Multi-section workbooks share one aligned date axis |

---

## 9. Maintenance & testing guide

### Where the code lives (AdminPanel)

- `src/features/reports/pages/Reports.tsx` — admin screen (source of truth for the UI)
- `src/features/faculty-self/pages/FacultyReports.tsx` — faculty copy (own sections)
- `src/features/hod/pages/DepartmentReports.tsx` — HOD screen
- `src/features/reports/utils/generatePdf.ts` — summary PDF generator + layout tiers
- `src/features/reports/utils/pdf/*` — PDF primitives, tables, config, spacing
- `src/features/reports/utils/excel/generateExcel.ts` — Excel generator

### Where the data comes from (IntelliAttend-Server)

- `backend/app/modules/reports/attendance_report.py` — faculty endpoints
- `backend/app/modules/admin_reports/router.py` — admin endpoints
- `backend/app/modules/admin_reports/date_utils.py` — local↔UTC boundary helpers

### Rules of engagement

1. **Keep the three screens in sync.** The admin, faculty, and HOD screens share the same
   merge/preview logic. Any change to rate definitions or date handling must be applied
   to all three (search `filteredTotal` / `fetchAndMergeDailySummaries`).
2. **Never reintroduce one-page fit.** Excel must print at native scale with repeated
   title rows; the roster matrix is intentionally wider than one page.
3. **Never re-add the extra `/days` divisor.** `Σ present / Σ enrolled (recorded days)` is
   the single definition of an aggregate rate; the PDF header, preview card, copy text,
   and Excel must agree.
4. **Representation rules (Section 4) are the contract.** A not-recorded day must say
   *Not Recorded*, never imply all-absent; unmarked students on session dates render `A`.
5. **Run the gates before merging:** `npx tsc -b`, `npm run build`, `npm run lint`
   (AdminPanel) and `ruff check`, `mypy --ignore-missing-imports`, `py_compile`
   (Server). Branch discipline: `feature/* → school-dev → school-main`.

### Verification harness

The QA harness used for this audit lives under the opencode scratch workspace and is
reproducible: (1) extract live DB state with the same aggregation the server uses,
(2) bundle the real generators with `rolldown`, (3) emit real PDF/Excel files across the
matrix, (4) run the PyMuPDF layout audit and openpyxl arithmetic audit. Re-run it after
any generator change.