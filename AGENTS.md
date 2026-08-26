# AGENTS.md — IntelliAttend AdminPanel

## Branching & Deployment Discipline (MANDATORY)

Long-lived branches: `school-dev` (development) and `school-main` (production).

- NEVER push directly to `school-main`. Work flows: `feature/*` → PR → `school-dev` → validate against the dev backend (`api-dev.balaseetharamanjaneyulu.com`) → PR → `school-main`.
- The production deploy workflow has a guard job: non-merge pushes to `school-main` are rejected. Genuine emergencies: add `(#hotfix)` to the commit message, then port the fix back into `school-dev` via PR immediately.
- `school-dev` builds deploy as Cloudflare Pages preview deployments pointing at the dev API; `school-main` deploys production with prod URLs.

## Stack Notes

- React + TypeScript + Vite + MUI; React Query for data; path aliases `@features/*`, `@pages`, `@shared/*`.
- `npx tsc -b` is the authoritative typecheck (plain `tsc --noEmit` can be a no-op on the solution config). Clear `node_modules/.tmp/*.tsbuildinfo` if you see stale phantom errors.
- CI runs lint-and-typecheck + build on both branches.
