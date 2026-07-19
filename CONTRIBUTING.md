# Contributing to IntelliAttend Admin Panel

## Branch Model

```
school-main  ← production (auto-deploys to Cloudflare Pages)
school-dev   ← staging (CI builds, no deploy)
main         ← legacy (unused)
```

## How to Contribute

1. **Create a feature branch** from `school-dev`:
   ```bash
   git checkout school-dev
   git pull
   git checkout -b feat/your-feature-name
   ```

2. **Push your branch** — CI builds automatically

3. **Create a Pull Request** targeting `school-dev`

4. **After review and merge** to `school-dev`, the project owner promotes to `school-main`

## Push to `school-main` = Production Deploy

When code is pushed to `school-main`, the following happens **automatically**:

1. CI builds the React app
2. Deploys to Cloudflare Pages
3. Live at https://dashboard.intelliattend.app

**Only the project owner should push to `school-main`.**

## Rules

- Never push directly to `school-main` without review
- All changes go through `school-dev` first
- Feature branches must branch from `school-dev`
- Keep commit messages clear and concise
- Run `npm run build` locally before pushing to verify no errors

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `VITE_API_BASE_URL` | Backend API URL (default: https://api.intelliattend.app) |
| `VITE_WS_URL` | WebSocket URL (wss://api.intelliattend.app/ws) |
