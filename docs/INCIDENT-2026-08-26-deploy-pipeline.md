# Incident Report: Silent Total Failure of Admin Panel

**Date:** 2026-08-26
**Severity:** Critical — Every screen showed zero data
**Duration:** Unknown (possibly weeks)
**Resolution:** 3 deploy pipeline fixes + runtime guards + build-time assertions

---

## What Happened

Every screen in the IntelliAttend Admin Panel returned zero data. No error messages, no crashes, no visible indication of failure. The dashboard, faculty portal, smartboards, timetable, sessions — all showed empty states or zeros.

## Root Cause

### The Chain of Failure

```
GitHub Actions masks secrets in job outputs
        ↓
resolve-env job forwarded VITE_API_BASE_URL through job output
        ↓
Output was replaced with empty string ""
        ↓
Build step received empty VITE_API_BASE_URL
        ↓
const BASE_URL = "" ?? 'http://localhost:8000'  →  "" (empty string is not null)
        ↓
Axios baseURL became ""
        ↓
All API calls became relative: /api/v2/admin/smartboards
        ↓
Browser sent requests to dashboard.intelliattend.app/api/v2/...
        ↓
Cloudflare Pages SPA catch-all returned index.html for all routes
        ↓
Every API call returned HTML instead of JSON
        ↓
No guards existed → .map() on string silently failed → zeros everywhere
```

### Why It Was Silent

1. **No runtime guards** — `return data` passed the HTML string through
2. **Optional chaining masked errors** — `boards?.forEach()` on a string is `undefined`, not a crash
3. **React Query showed empty state** — `data` was undefined (not an error), so the UI rendered zeros
4. **No build-time validation** — the empty env var was accepted silently
5. **No CI verification** — the built bundle was never checked for correct content

### Two Bugs Compounded

| Bug | Effect |
|---|---|
| **GitHub Actions output masking** | `resolve-env` job lost the secret value when forwarding through outputs |
| **Heredoc indentation** | `cat << EOF` with indented `EOF` caused bash syntax error, so even the fallback path failed |

## What Was Fixed

### Layer 1: Build-Time Assertion (apiClient.ts)

```typescript
const RAW_URL = import.meta.env.VITE_API_BASE_URL;
if (!RAW_URL || RAW_URL.trim() === '') {
  throw new Error(
    '[FATAL] VITE_API_BASE_URL is not set. ' +
    'The admin panel cannot function without a backend URL.',
  );
}
const BASE_URL = RAW_URL;
```

**Effect:** Build fails immediately if the env var is empty. The broken bundle never ships.

### Layer 2: Deploy Pipeline Hardening (deploy.yml)

#### Removed the resolve-env intermediary

```yaml
# BEFORE (broken): secrets passed through job outputs get masked
resolve-env:
  outputs:
    api_base_url: ${{ steps.env.outputs.api_base_url }}  # ← MASKED
build-and-deploy:
  needs: [resolve-env]
  env:
    VITE_API_BASE_URL: ${{ needs.resolve-env.outputs.api_base_url }}  # ← EMPTY

# AFTER (fixed): secrets read directly in the build step
build-and-deploy:
  steps:
    - name: Create .env.production
      run: |
        printf '%s\n' \
          "VITE_API_BASE_URL=${{ secrets.VITE_API_BASE_URL }}" \
          > .env.production
```

#### Added pre-build env verification

```yaml
- name: Verify env before build
  run: |
    if ! grep -q "VITE_API_BASE_URL=http" .env.production; then
      echo "::error::VITE_API_BASE_URL is missing or empty"
      exit 1
    fi
```

#### Added post-build bundle verification

```yaml
- name: Verify built bundle contains API URL
  run: |
    if ! grep -q "api\.intelliattend\.app" dist/assets/*.js; then
      echo "::error::Built bundle does not contain expected API domain"
      exit 1
    fi
```

#### Fixed heredoc indentation

```yaml
# BEFORE (broken): EOF indented → bash syntax error
cat > .env.production << EOF
VITE_API_BASE_URL=${{ secrets.VITE_API_BASE_URL }}
EOF

# AFTER (fixed): printf avoids heredoc entirely
printf '%s\n' \
  "VITE_API_BASE_URL=${{ secrets.VITE_API_BASE_URL }}" \
  > .env.production
```

### Layer 3: Runtime Response Guards (responseGuards.ts)

```typescript
export function assertArray<T>(data: unknown, endpoint: string): T[] {
  if (!Array.isArray(data)) {
    throw new Error(
      `${endpoint} returned ${describe(data)} instead of an array. ` +
      `If this persists you may be pointed at the wrong environment.`
    )
  }
  return data as T[]
}
```

Applied to every array-typed query hook (33+ sites). If the API returns HTML, the error message identifies:
- The data type (string, object, etc.)
- The content (e.g., "an HTML page starting `<!doctype html>`")
- The likely cause (gateway/proxy error)

### Layer 4: CI Pipeline Fix (ci.yml)

Same heredoc bug existed in the CI build job. Fixed with printf.

## Prevention Rules

### Rule 1: Never pass secrets through GitHub Actions job outputs

GitHub Actions automatically masks any job output that matches a secret value. Use `secrets.*` or `vars.*` directly in the step that needs them.

### Rule 2: Always use printf instead of heredocs in shell scripts

Heredocs (`cat << EOF`) require the terminator at column 0. Inside YAML `run: |` blocks with indentation, this is fragile. `printf '%s\n'` avoids the problem entirely.

### Rule 3: Validate env vars before build

```yaml
- name: Verify env before build
  run: |
    if ! grep -q "VITE_API_BASE_URL=http" .env.production; then
      echo "::error::VITE_API_BASE_URL is missing or empty"
      exit 1
    fi
```

### Rule 4: Validate built output after build

```yaml
- name: Verify built bundle
  run: |
    if ! grep -q "expected-domain.com" dist/assets/*.js; then
      echo "::error::Bundle does not contain expected domain"
      exit 1
    fi
```

### Rule 5: Fail fast at build time, not runtime

```typescript
const RAW_URL = import.meta.env.VITE_API_BASE_URL;
if (!RAW_URL) throw new Error('[FATAL] VITE_API_BASE_URL is not set');
```

### Rule 6: Keep runtime guards as the last line of defense

Even with build-time and CI checks, runtime guards catch edge cases (Cloudflare challenges, proxy errors, network issues).

## Files Changed

| File | Change |
|---|---|
| `src/config/apiClient.ts` | Build-time assertion, removed debug logs |
| `src/shared/lib/responseGuards.ts` | `assertArray` / `assertShape` with descriptive errors |
| `src/hooks/useApi.ts` | Applied guards to 33+ hooks, removed debug logs |
| `.github/workflows/deploy.yml` | Removed resolve-env, printf, pre/post-build checks |
| `.github/workflows/ci.yml` | Fixed heredoc with printf |

## Verification

After the fix:
- `api.intelliattend.app` appears in the built bundle (confirmed via curl)
- Build-time assertion is present (tree-shaken when env var is set — correct behavior)
- Deploy pipeline has 3 verification steps (env check, build, bundle check)
- All screens load data correctly
