> **📋 Team Protocol:** Before contributing, read the [TEAM_PROTOCOL.md](../../TEAM_PROTOCOL.md) for the complete development workflow, coding standards, and PR process.

---

# Contributing to IntelliAttend Admin Panel

## Branch Model

```
feature/* ──PR──▶ school-dev ─────────────▶ DEVELOPMENT
                       │                    · dev backend: api-dev.balaseetharamanjaneyulu.com
                       │ (validate on dev)
                       ▼
                 PR + green CI ──▶ school-main ──▶ PRODUCTION (Cloudflare Pages, prod API)
```

- `school-dev` — long-lived integration branch. Pushes deploy a **preview build pointing at the dev backend**.
- `school-main` — production. Protected by a guard job: direct non-merge pushes are rejected.
- Legacy branches (`main`, `teja-dev`) have been deleted.

## How to Contribute

0. **Use Node 22** — CI builds with Node 22 (`.nvmrc`): with nvm/nodenv installed, `nvm use` (or `nodenv install`) in the repo root switches to it. Other Node majors may pass locally but behave differently in CI.

1. **Create a feature branch** from `school-dev`:
   ```bash
   git checkout school-dev && git pull
   git checkout -b feat/your-feature-name
   ```

2. **Push your branch** and open a **Pull Request targeting `school-dev`**
   - CI runs lint + typecheck + build automatically
   - **Never push directly to `school-dev`.** The integration guard checks every push: a commit only counts if it belongs to a merged PR, so a direct push turns CI red on your own branch — feature branch + PR is the only path through

3. **Validate on dev** after merge — the preview deployment hits `api-dev…`; verify your change against the dev database

4. **Promote to production**: open a PR from `school-dev` → `school-main`
   - Green CI is required; the guard job blocks anything that isn't a merge-style commit

## Emergencies (#hotfix)

If production is broken and you cannot wait for the dev loop:

1. Branch off `school-main`, apply the minimal fix
2. Commit with `(#hotfix)` in the message and push to `school-main`
3. **Immediately** port the same fix into `school-dev` via PR so environments don't drift

## Environments & URLs

| Branch | API | WebSocket | Pages target |
|---|---|---|---|
| `school-dev` | `https://api-dev.balaseetharamanjaneyulu.com` | `wss://api-dev.balaseetharamanjaneyulu.com/ws` | preview deployment |
| `school-main` | `https://api.intelliattend.app` | `wss://api.intelliattend.app/ws` | **production** |

URL selection is automatic by branch (`resolve-env` job). Dev URLs come from repo variables `VITE_API_BASE_URL_DEV` / `VITE_WS_URL_DEV`.

## Rules

- Never push directly to `school-main` — the guard will reject it anyway
- All changes go through `school-dev` first; validate on the dev environment before promoting
- Feature branches branch from `school-dev`, never from `school-main`
- Run `npx tsc -b && npm run build` locally before pushing
- Use Node 22 (`.nvmrc`) — it is what CI and the deploy pipeline run
- Keep commit messages clear and concise
