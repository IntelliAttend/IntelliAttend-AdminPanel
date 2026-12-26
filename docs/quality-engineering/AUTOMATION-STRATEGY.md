# Automation Strategy & Readiness

## Current state [SRC + executed]
- **Unit:** Vitest 5, **3 files / 17 tests** — `axis.test.ts` (4), `csv.test.ts` (3, untracked new), `pageSmoke.test.tsx` (10, SSR `renderToString` smoke with mocked hooks). **Executed here: all 17 PASS (3.26 s).**
- **No runner config:** no `vitest.config.*`, no setup file, no `test:` block in/vite config, Node environment (no DOM), **no Testing Library/jsdom**, **no Playwright/Cypress**, no coverage script. Tests **excluded from `tsc -b`** (`tsconfig.app.json:41`).
- **CI never runs tests:** `ci.yml` light tier = lint + typecheck (PR/`school-dev`); heavy tier (`school-main`) = build + gitleaks. `scripts/local_ci.sh:18-19` states this explicitly. Deploy (`deploy.yml`, Cloudflare Pages) gates on CI success but CI doesn't include tests → **a red suite blocks nothing** (QE-010).
- Lint: ESLint 9 flat, 0 errors/563 warnings today (measured). No `jsx-a11y`, Prettier, bundle-size, or header checks.
- Existing manual artefacts: root `*_TEST_REPORT.md` files (incl. untracked accounts reports) — useful history, not automation. `axios-mock-adapter` used only by disabled `mockApi.ts`.

## Gaps by layer
| Layer | Have | Missing |
|---|---|---|
| Unit (logic/utils) | axis mapping, csv | fee/voucher math, payload builders, error helpers, rbac/scope logic, date/money formatting — the money paths are untested |
| Component | SSR heading smoke (10 pages) | Interaction tests (dialogs, forms validation, DnD fallback), Testing Library + jsdom |
| Integration (page+API boundary) | `responseGuards` (runtime) | MSW/axios-mock contract tests per typed module; pagination mapping; 401/403 handling tests |
| E2E | — | Playwright per axis (9 personas), auth/session/storage, WS, uploads, exports; visual/responsive snapshots |
| API contract | backend `ui_contract.json` fixture exists (server repo) | Postman/Newman or Playwright-API IDOR/authz suite vs staging (TC-031/051/094) |
| A11y | Lighthouse manual (this audit) | axe-core in E2E + CI Lighthouse on prod build |
| Perf | — | Bundle budget CI check; Lighthouse CI; heap/navigation perf test |
| Security | gitleaks (main only) | `npm audit` gate, bundle secret/bypass grep (TC-014), header check (TC-095), ZAP baseline vs staging |
| CI/CD | lint+typecheck+build+gitleaks, branch guards | test job on PR tier; coverage threshold later; nightly full E2E vs staging |

## Target architecture (recommendation, not implemented — audit phase installs nothing)
```
PR (light, self-hosted runner):
  npm ci → lint → tsc -b → vitest run (unit+component) → build → bundle-budget check → gitleaks → npm audit (report)
Nightly / pre-promotion (staging backend + seeded tenant):
  Playwright axes matrix (auth, accounts money flows, stores/stock, hostel, kitchen,
  faculty session+OTP sim, student/hod/principal reads, platform) + axe + API authz suite
Manual scheduled:
  SR passes (NVDA+VoiceOver), device/browser matrix, ZAP baseline, perf trace (Lighthouse prod build)
```
Fixtures needed: 1 user/axis (9) + portal admin + second tenant for IDOR tests; seeded chart-of-accounts/heads, students, stock; mail trap for reset; board simulator for OTP/WS; data-reset endpoint/job per run. Mocking: MSW for component tests (avoid disabled in-app `mockApi` pattern); never mock in prod builds.

## Untestable-today areas
Auth bootstrap duplicated in `App.tsx`/`Login.tsx` with fetch+store coupling (extract a testable `sessionService`); god-hook `useApi.ts` (2100 lines, direct axios+state) — split by domain before meaningful coverage; generic `write(path)` helpers need contract tests per instantiation; money rounding in client PDF generators untested.

## Flakiness risks to design around
Time-based polling/heartbeats in E2E (freeze clocks or await states), WS reconnect timing, `localStorage` leakage between tests (clear per project), dev-proxy target variance (pin `VITE_PROXY_TARGET` in CI env).
