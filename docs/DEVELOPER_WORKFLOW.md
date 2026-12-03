# Developer Workflow — IntelliAttend-AdminPanel

Read this before you write code. It is the exact path from your laptop to production.

> AdminPanel-specific guide. Cross-repo rules:
> `~/IntelliAttend/CTO/02 Standards & Workflow/README.md`.
> Server guide: `~/Dev/IntelliAttend-Codebase/IntelliAttend-Server/docs/DEVELOPER_WORKFLOW.md`.
> Tracked work: **INT-73** (CI/CD trust repair) — link to it, do not duplicate it.

## 1. Branch map

```
laptop --local_ci.sh GREEN--> feature/<name> --PR--> school-dev
      --merge + dev deploy + validate--> DEV/STAGING (preview, dev API)
      --PR + heavy CI GREEN--> school-main --> PRODUCTION (Cloudflare Pages)
```

| Branch | Meaning | Direct push? |
|---|---|---|
| `school-dev` | integration; all work lands here first | No — PR only |
| `school-main` | production | No — PR only, except `(#hotfix)` |

Staging is a deployment, not a branch. Never create a `staging` branch.

## 2. Golden rule and local gate

**Nothing leaves your computer until `./scripts/local_ci.sh` is green.**
GitHub Actions is currently blocked by a billing/spending-limit problem (jobs fail
in seconds with a payment message). The local script is the only real gate.

```bash
./scripts/local_ci.sh          # strict: all checks must run and pass
./scripts/local_ci.sh --fast   # iteration ONLY — prints NOT A GREEN GATE
```

Never report a fast run as passed. Checks: npm ci → `.env.example` preflight →
lint → `npx tsc -b` → build → gitleaks → env audit (only if a script exists).

## 3. First-time setup

```bash
cd ~/Dev/IntelliAttend-Codebase/IntelliAttend-AdminPanel
nvm use                       # Node 22, see .nvmrc
npm ci
cp .env.example .env.local    # local values; never commit
brew install gitleaks
```

CI writes `.env.production` from secrets; locally the build uses `.env.local`.
`.gitleaks.toml` allows public Firebase web keys, never service-account keys.

## 4. Daily feature steps (in order)

1. Refresh base:
   ```bash
   git fetch origin && git switch school-dev && git pull --ff-only origin school-dev
   ```
2. Branch: `git switch -c feature/<short-name>` (e.g. `feature/calendar-authority-admin`).
3. Write code in small commits: `feat: ...`, `fix: ...`, `docs: ...`, `chore: ...`.
4. Gate: `./scripts/local_ci.sh` — GREEN → continue; RED/INCOMPLETE → fix, do not push.
5. Push: `git push -u origin feature/<short-name>`.
6. Open a PR into `school-dev`. Never push there directly; `integration-guard`
   rejects direct pushes when Actions works.
7. Review: at least one other contributor approves before merge.
8. Merge to `school-dev`; the dev deploy publishes a preview against the dev API.
   Validate there before promoting.

## 5. Promote to production

1. Confirm dev validation is green.
2. PR: **base `school-main` ← compare `school-dev`**.
3. Heavy CI (build from secrets + gitleaks) must be green; production deploy is
   chained by `workflow_run` to a successful CI run on `school-main`.
4. Merge only after green; deploy follows automatically.

While Actions is down: strict local gate green + dev validation, then ask the release owner to deploy and record the SHA in the checklist / INT-73.

## 6. Hotfix (production broken, cannot wait)

```bash
git fetch origin school-main
git switch -c hotfix/<short-name> origin/school-main
git commit -m "fix: ... (#hotfix)"
```

PR into `school-main`; the guard accepts only a single-parent commit with `(#hotfix)` in the subject. Port back the same day; CI opens a reconciliation PR, or do it manually:

```bash
git fetch origin school-dev && git switch school-dev
git pull --ff-only origin school-dev && git cherry-pick <hotfix-sha>
git push origin school-dev
```

## 7. Never do these

| Never | Why |
|---|---|
| Push directly to `school-dev` | No review or guard; broken code reaches dev |
| Push directly to `school-main` | Production integrity; only `(#hotfix)` is excepted |
| Create a `staging` branch | Staging is a deployment, not a branch |
| Commit `.env`, keys, dumps or credentials | Secrets must never enter Git history |
| Copy a production key or dump into dev | Environment separation rule |
| Branch from a stale local branch | It is behind `origin/school-dev` |
| Report `--fast` as "CI green" | It skipped the secret gate |
| Use `wrangler@latest` | Deploy toolchain must stay pinned (4.86.0) |

## 8. Failures and quick card

| Failure | What to do |
|---|---|
| `local_ci.sh` red | Fix locally; do not push and hope GitHub is kinder. |
| `RESULT: INCOMPLETE` | Install the missing tool (`brew install gitleaks`); fast is not a gate. |
| Build fails on env vars | Copy `.env.example` to `.env.local` and set dev values. |
| Dev validation red | Fix on a new branch off `school-dev`; promote again. |
| `integration-guard` red | You pushed directly to `school-dev`; open a PR. |
| Production guard red | Direct push to `school-main` without `(#hotfix)`. |
| Billing message in CI | Billing, not code; use the manual path and report it. |

```bash
git fetch origin && git switch school-dev && git pull --ff-only origin school-dev
git switch -c feature/<name>
./scripts/local_ci.sh                    # before every push
git push -u origin feature/<name>        # PR -> school-dev
# PR school-dev -> school-main (dev validation green first)
git switch -c hotfix/<name> origin/school-main
git commit -m "fix: ... (#hotfix)"
```
