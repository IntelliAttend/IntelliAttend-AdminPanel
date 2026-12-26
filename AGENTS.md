# AGENTS.md — IntelliAttend AdminPanel

> **MANDATORY:** Every coding agent MUST read this file and `TODO.md` before starting any task in this repo. After finishing, update `TODO.md` with the exact PR link, commit hash, and verification status.

## Branching & Deployment Discipline (MANDATORY)

Long-lived branches: `school-dev` (development) and `school-main` (production).

- **NEVER touch `school-main` or production without explicit user sign-off.** Work flows: `feature/*` → PR → `school-dev` → validate against the dev backend (`api-stage.intelliattend.app`) → PR → `school-main`.
- The production deploy workflow has a guard job: non-merge pushes to `school-main` are rejected. Genuine emergencies: add `(#hotfix)` to the commit message, then port the fix back into `school-dev` via PR immediately.
- `school-dev` builds deploy as Cloudflare Pages preview deployments pointing at the dev API; `school-main` deploys production with prod URLs.
- Keep PRs small and single-purpose. Never mix shell/UX fixes with unrelated fee or accounts refactors.

## Architecture Rules

- **One persistent shell:** mount `<DashboardShell />` once as the parent of all `/dashboard/*` routes. NEVER remount `DashboardLayout` per axis (that resets sidebar scroll, `/me/context` observers and layout width). `FeatureLayout` only applies `<ProtectedRoute requiredAxis requiredCapabilities><Outlet /></ProtectedRoute>`. Preserve the `super_admin` redirect and `/platform/id-cards` `PlatformGuard` mount.
- **Server-owned capabilities:** use dot-namespaced capability codes from `/api/v1/me/context` (`accounts.fuel.view`, `admissions.verify`, …) together with `modules`, `capability_denied`, `feature_flags` and `permissions`. NEVER invent parallel role/colon vocabularies in React or hardcode `if (role === ...)` gates; features are permanent, roles and dashboards are dynamic views over them.
- **Cache policy:** `useMeContext` inherits the 5-minute `staleTime` (`5 * 60_000`) and `refetchOnWindowFocus: false`. NEVER set `staleTime: 0` on global/navigation queries. `ProtectedRoute` waits with a content-area loader while `/me/context` loads rather than redirecting to `/403` on undefined capabilities.
- **Error containment:** wrap `<Outlet />` with `<ErrorBoundary resetKeys={[location.pathname]}>`. NEVER call `window.location.reload()` on a single widget or page crash — render a contained inline recovery card so the shell survives.

## UI / UX & Design Language ("No AI Slop")

- **Scoped loading only:** always use `<CardSkeleton>` / `<TableSkeleton>` from `@shared/components/CardSkeleton` inside the affected widget or table. NEVER use full-pane `80vh` / `100vh` `<CircularProgress>` spinners for page data.
- **Instant route transitions:** no `AnimatePresence mode="wait"` or keyed full-pane fade around `<Outlet />`; scroll the main content pane to top on pathname change, never the sidebar.
- **Crisp micro-interactions:** subtle hover, active and pulse states only; no noisy gratuitous animation, bounce or decorative motion.
- **Consistent visual system:** one typography and spacing scale, IntelliAttend navy/blue/teal palette, equal edges, shape-matched placeholders and aligned columns.
- **Honest empty states:** show clean empty states (e.g. "No notifications right now."). NEVER hardcode fake fallback notifications, mock rows or placeholder data.

## Code & Bundle Quality

- Lazy-load feature pages with `lazyPage(() => import(...))`; convert static `@features/*` imports in `App.tsx` rather than growing the entry chunk.
- One `localStorage` key per concern across desktop and mobile (`navUserId = user?.uid || user?.email || 'anonymous'` for `ia.nav.sections.*` and `ia.nav.recents.*`); never duplicate keys keyed by a different identifier.
- Zero unused imports/variables; keep `eslint` clean (0 errors) and `tsc -b` passing before opening a PR.
- Canonical routes: one route per feature, with `<Navigate>` aliases where legacy paths existed.

## Security & Safety

- Never touch `school-main` or production without explicit user sign-off.
- Never commit secrets, `.env` files, tokens, or PII (DB dumps, student/employee records).
- Never bypass `ProtectedRoute`, `requiredAxis` or `requiredCapabilities` checks; client gates are UX only — the backend remains authoritative on every read and write.
- Never introduce a global 401/403 redirect loop through `apiClient` interceptors.

## Workflow Rule

1. Before starting any task, read `TODO.md`.
2. Implement the smallest complete change on a clean branch off `origin/school-dev`.
3. Verify locally (`eslint` on touched files, `tsc -b`, `git diff --check`, relevant tests), push, open a PR targeting `school-dev`, and report CI status. Do not merge unless explicitly asked.
4. After completing a task, update `TODO.md` with the exact PR link, commit hash, and verification status.

## Stack Notes

- React + TypeScript + Vite + MUI; React Query for data; path aliases `@`, `@features/*`, `@pages`, `@shared/*`, `@assets`, `@config`, `@store`, `@hooks`.
- `npx tsc -b` is the authoritative typecheck (plain `tsc --noEmit` can be a no-op on the solution config). Clear `node_modules/.tmp/*.tsbuildinfo` if you see stale phantom errors.
- CI runs `npm run lint` (`eslint .`) and `npm run build` (`tsc -b && vite build`); `school-dev` pushes also trigger Cloudflare Pages deployment. Use `npm ci` in a clean worktree so local ESLint/plugin versions match CI.

## Recommended Skills & Micro-Interaction References

Consult these workspace skills (`/Users/balaseetharamanjaneyulu/Dev/IntelliAttend-Codebase/.agents/skills/`) and harness skills when polishing dashboard UI or reviewing work:

- **Dashboard polish / anti-slop UX:** `design-taste-frontend` (especially `references/cards.md`, `references/motion.md`, `references/moments.md`, `references/layout-v4.md`, `references/system.md`, `scripts/gate.mjs` and `scripts/consistency.mjs`) — quiet micro-interactions, card/spacing discipline, browser finish gate.
- **Design tokens & responsive interaction rules:** `web-design` (`references/interaction-patterns.md`, `references/motion-library.md`, `references/quality-checklist.md`, `references/design-md-template.md`); `awesome-design-md` when aligning to an established brand design system.
- **Self-review & quality gate:** `code-review` (standards + spec review), `ponytail-review` (logic, safety, load, necessity), `ponytail-audit` (whole-repo audit), `diagnosing-bugs` (hard bugs/regressions), `security-audit` (auth, tenancy, secrets).
- **Motion polish:** `design-taste-frontend/references/motion.md` and `web-design/references/motion-library.md` for restrained transitions; never reintroduce `AnimatePresence mode="wait"` on route changes.
- **Architecture & docs:** `codebase-design` (deep-module seams), `improve-codebase-architecture`, `perfect-docs` (docs structure), `writing-for-agents` (editing this file or `AGENTS.md` elsewhere), `git-guardrails-claude-code` (dangerous git command hooks).
