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
