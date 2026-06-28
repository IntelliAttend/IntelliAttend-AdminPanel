# CI/CD — Cloudflare Pages Deployment Guide

## Overview

Every push to `school-main` triggers an automated build + deploy to Cloudflare Pages.

```
Push to school-main (GitHub)
    │
    ▼
GitHub Actions workflow
    ├── Checkout code
    ├── Install deps (npm ci)
    ├── Create .env.production from secrets
    ├── npm run build (tsc -b + vite build)
    └── npx wrangler pages deploy dist/
            │
            ▼
    Cloudflare Pages → dashboard.intelliattend.app
```

---

## 1. GitHub Secrets

The workflow reads environment variables from **GitHub Secrets** (not `.env` files).

### Location

GitHub repo → **Settings** → **Secrets and variables** → **Actions**

### Required Secrets

| Secret name                       | Value                                                        |
|-----------------------------------|--------------------------------------------------------------|
| `VITE_API_BASE_URL`               | `https://api-dev.balaseetharamanjaneyulu.com`                |
| `VITE_FIREBASE_API_KEY`           | `AIzaSyBazEmYqABDjU9627m5AaVH47piSsB78G8`                  |
| `VITE_FIREBASE_AUTH_DOMAIN`       | `intelliattend-a2564.firebaseapp.com`                        |
| `VITE_FIREBASE_PROJECT_ID`        | `intelliattend-a2564`                                        |
| `VITE_FIREBASE_STORAGE_BUCKET`    | `intelliattend-a2564.firebasestorage.app`                    |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `738499328288`                                             |
| `VITE_FIREBASE_APP_ID`            | `1:738499328288:web:7a4c7b8c9d0e1f2a3b4c5d`                |
| `CLOUDFLARE_API_TOKEN`            | *(see §2 below)*                                             |

### How it works

The workflow writes these secrets into `.env.production` at build time, so Vite embeds them into the production JS bundle. The `.env` file (local dev) remains gitignored and unchanged.

---

## 2. Cloudflare API Token

### Required Permissions

| Permission                   | Level          |
|------------------------------|----------------|
| Cloudflare Pages → Edit     | Account        |
| User Details → Read         | User           |

### Steps to Create

1. Open https://dash.cloudflare.com/profile/api-tokens
2. Click **Create Token** → **Create Custom Token**
3. Name: `intelliattend-dashboard-github-actions`
4. Add permissions:
   - Account → Cloudflare Pages → **Edit**
   - User → User Details → **Read**
5. Account Resources: **All accounts**
6. **Create Token** and copy the value immediately
7. Add as `CLOUDFLARE_API_TOKEN` in GitHub Secrets

### How Cloudflare Pages was set up

```bash
# Project creation (done once)
npx wrangler pages project create intelliattend-admin \
  --production-branch school-main

# Custom domain (done in Cloudflare dashboard)
# Pages → intelliattend-admin → Domains → Add custom domain
# → dashboard.intelliattend.app
# DNS record is auto-managed by Cloudflare (CNAME → intelliattend-admin.pages.dev)
```

---

## 3. Environment — Local Development

### `.env` file (gitignored)

Create `.env` in the project root for local development:

```
VITE_API_BASE_URL=http://localhost:8000
VITE_FIREBASE_API_KEY=AIzaSyBazEmYqABDjU9627m5AaVH47piSsB78G8
VITE_FIREBASE_AUTH_DOMAIN=intelliattend-a2564.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=intelliattend-a2564
VITE_FIREBASE_STORAGE_BUCKET=intelliattend-a2564.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=738499328288
VITE_FIREBASE_APP_ID=1:738499328288:web:7a4c7b8c9d0e1f2a3b4c5d
```

### Running locally

```bash
npm run dev       # Vite dev server at localhost:5173
npm run build     # Production build (simulates what CI does)
```

### Local vs Production API URL

| Mode    | API Base URL                                         |
|---------|------------------------------------------------------|
| Local   | `http://localhost:8000` (from `.env`)                |
| CI/CD   | `https://api-dev.balaseetharamanjaneyulu.com` (secret) |

The production API runs on your Mac behind a Cloudflare tunnel:

```
dashboard.intelliattend.app (browser)
        │
        ▼  (API calls)
api-dev.balaseetharamanjaneyulu.com
        │
        ▼  (Cloudflare Tunnel — intelliattend-dev)
localhost:8000 (uvicorn — your Mac)
```

The tunnel and backend must be running for the admin panel to show data.

---

## 4. Workflow File

**Location:** `.github/workflows/deploy.yml`

```yaml
name: Deploy to Cloudflare Pages

on:
  push:
    branches: [school-main]

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      deployments: write

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci

      - name: Create .env.production from secrets
        run: |
          cat > .env.production << 'EOF'
          VITE_API_BASE_URL=${{ secrets.VITE_API_BASE_URL }}
          VITE_FIREBASE_API_KEY=${{ secrets.VITE_FIREBASE_API_KEY }}
          VITE_FIREBASE_AUTH_DOMAIN=${{ secrets.VITE_FIREBASE_AUTH_DOMAIN }}
          VITE_FIREBASE_PROJECT_ID=${{ secrets.VITE_FIREBASE_PROJECT_ID }}
          VITE_FIREBASE_STORAGE_BUCKET=${{ secrets.VITE_FIREBASE_STORAGE_BUCKET }}
          VITE_FIREBASE_MESSAGING_SENDER_ID=${{ secrets.VITE_FIREBASE_MESSAGING_SENDER_ID }}
          VITE_FIREBASE_APP_ID=${{ secrets.VITE_FIREBASE_APP_ID }}
          EOF

      - run: npm run build

      - name: Deploy to Cloudflare Pages
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: fc8a21dba62ac64063637a1bb41ad974
        run: npx --yes wrangler@latest pages deploy dist/ --project-name=intelliattend-admin --branch=school-main
```

---

## 5. Troubleshooting

### Build fails with TS errors

```bash
npm run build    # test locally first
npm run lint     # check for unused imports/vars
```

The CI runs `tsc -b` (strict mode). Common failures:
- Unused imports (set `_` prefix or remove)
- Type mismatches (add proper types)
- Missing imports (check the import statement)

### Deploy fails — "Authentication error"

1. Verify the token has **User Details → Read** permission
2. Verify `CLOUDFLARE_ACCOUNT_ID` env var is set
3. Run `npx wrangler whoami` locally to confirm logged in

### Deploy fails — "npx canceled due to missing packages"

The workflow uses `npx --yes wrangler@latest`. If npm version < 10, `--yes` may not work. The CI runner (Ubuntu latest) has npm 10+.

### Dashboard shows blank / no data

1. Check that the local backend is running: `curl http://localhost:8000/api/v1/health`
2. Check the Cloudflare tunnel is active: `cloudflared tunnel info intelliattend-dev`
3. Check browser console for CORS errors
4. Verify `VITE_API_BASE_URL` in the deployed page (build output search)

---

## 6. Branch Strategy

| Branch       | Deploy target                  | Use                          |
|--------------|--------------------------------|------------------------------|
| `school-main` | `dashboard.intelliattend.app`  | Production — auto deployed   |
| `school-dev`  | Localhost:5173                 | Development — manual testing |

### Workflow

1. Work in `school-dev` — test locally, push frequently
2. When stable, merge to `school-main`:
   ```bash
   git checkout school-main
   git merge school-dev
   git push origin school-main
   ```
3. Push to `school-main` triggers GitHub Actions → auto-deploys
4. Verify at `https://dashboard.intelliattend.app`

### Important

- Never push directly to `school-main` — always go through `school-dev`
- `school-main` stays clean — no docs, no examples, only production code
- All documentation belongs on `school-dev` only
