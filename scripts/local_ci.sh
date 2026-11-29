#!/usr/bin/env bash
# IntelliAttend-AdminPanel — LOCAL CI gate.
#
# Mirrors the checks that .github/workflows/ci.yml runs on GitHub. Run it
# BEFORE you push any branch. Green here means GitHub should be green;
# red here means do not push.
#
#   ./scripts/local_ci.sh            # strict: every check must run and pass
#   ./scripts/local_ci.sh --fast     # quick iteration ONLY; NOT a green gate
#   ./scripts/local_ci.sh --help     # this help
#
# Strict mode needs:
#   - Node 22 (see .nvmrc) and npm
#   - .env.example (copy it to .env.local with local values; never commit it)
#   - gitleaks for the secret scan: brew install gitleaks
#
# The repo has no environment-audit script; that step reports INFO and is not
# counted as a skip. There is no test suite wired into this gate (LIGHT CI runs
# lint + typecheck; HEAVY CI runs build + secret scan).
#
# In fast mode the secret scan is skipped and the final line prints
# "NOT A GREEN GATE". Never report a fast run as passed CI.

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

FAST=0
case "${1:-}" in
  --fast) FAST=1 ;;
  -h|--help)
    sed -n '2,23p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
  "") ;;
  *)
    printf 'Unknown option: %s\n' "$1" >&2
    printf 'Usage: %s [--fast|--help]\n' "$0" >&2
    exit 2
    ;;
esac

PASS=0
FAIL=0
SKIP=0

section() { printf '\n== %s ==\n' "$1"; }
ok()      { printf '  [OK]   %s\n' "$1"; PASS=$((PASS + 1)); }
bad()     { printf '  [FAIL] %s\n' "$1"; FAIL=$((FAIL + 1)); }
skip()    { printf '  [SKIP] %s\n' "$1"; SKIP=$((SKIP + 1)); }
info()    { printf '  [INFO] %s\n' "$1"; }

section "1/7 Dependencies (npm ci)"
if npm ci; then ok "npm ci"; else bad "npm ci"; fi

section "2/7 Environment template (.env.example required)"
if [[ -f .env.example ]]; then
  ok ".env.example present"
  if [[ -f .env.local ]]; then
    info ".env.local found — build will use local values (never commit it)"
  else
    info "no .env.local — copy .env.example to .env.local and set dev values"
  fi
else
  bad ".env.example missing — restore it from school-dev; CI builds need these keys"
fi

section "3/7 Lint (eslint .)"
if npm run lint; then ok "npm run lint"; else bad "npm run lint"; fi

section "4/7 Type check (npx tsc -b)"
if npx tsc -b; then ok "npx tsc -b"; else bad "npx tsc -b"; fi

section "5/7 Build (tsc -b && vite build)"
if npm run build; then ok "npm run build"; else bad "npm run build"; fi

section "6/7 Secret scan (gitleaks, full history)"
if [[ $FAST -eq 1 ]]; then
  skip "gitleaks (fast mode always skips the secret scan)"
elif ! command -v gitleaks >/dev/null 2>&1; then
  bad "gitleaks not run — install with 'brew install gitleaks', or use --fast (not a gate)"
elif gitleaks detect --source . --config .gitleaks.toml --redact --no-banner; then
  ok "gitleaks detect"
else
  bad "gitleaks detect"
fi

section "7/7 Environment audit (only if a script exists)"
AUDIT=""
for candidate in scripts/audit_environment_separation.py scripts/audit_env.py scripts/audit_environment_separation.sh; do
  if [[ -f "$candidate" ]]; then AUDIT="$candidate"; break; fi
done
if [[ -z "$AUDIT" ]]; then
  info "no environment audit script in this repo — nothing to run"
elif [[ $FAST -eq 1 ]]; then
  skip "$AUDIT (fast mode)"
elif [[ "$AUDIT" == *.py ]]; then
  if python3 "$AUDIT"; then ok "$AUDIT"; else bad "$AUDIT"; fi
else
  if bash "$AUDIT"; then ok "$AUDIT"; else bad "$AUDIT"; fi
fi

printf '\n================ LOCAL CI SUMMARY ================\n'
printf '  PASS: %d   FAIL: %d   SKIP: %d\n' "$PASS" "$FAIL" "$SKIP"

if [[ $FAIL -gt 0 ]]; then
  printf '  RESULT: RED — fix the failures before pushing.\n'
  exit 1
fi
if [[ $FAST -eq 1 ]]; then
  printf '  RESULT: FAST MODE ONLY — NOT A GREEN GATE. Do not claim CI passed.\n'
  exit 0
fi
if [[ $SKIP -gt 0 ]]; then
  printf '  RESULT: INCOMPLETE — skipped checks are not a green gate.\n'
  exit 1
fi
printf '  RESULT: GREEN — local gate passed.\n'
exit 0
