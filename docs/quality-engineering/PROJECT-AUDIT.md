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
