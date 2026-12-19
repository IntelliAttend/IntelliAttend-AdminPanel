# Release Gates — Production Readiness Criteria

**Verdict (2026-12-17 snapshot): ⛔ NOT APPROVED for production promotion of this worktree.** No overall percentage is computed (per audit rules, a misleading aggregate is prohibited while P0-path items are unverified). Gates blocked by *unverified* items clear by **evidence**, not by assertion.

## Gate table

| Gate | Criterion | Status | Evidence / blocker |
|---|---|---|---|
| G1 Tenant isolation & IDOR | Staging API suite proves backend rejects cross-tenant/org-unit/id swaps (QE-007) | ⛔ BLOCKED | TC-031/048/051/094 not run; frontend selectors are client-controlled |
| G2 Auth bypass impossible in prod | No dummy-key/mock path in deployed bundle (QE-003) | ⛔ BLOCKED | Code present in prod paths; prod artifact not inspected (TC-014) |
| G3 Session storage | No bearer token in localStorage; WS uses ticket not URL token (QE-001/002) | ⛔ FAIL | Confirmed in source + live |
| G4 Money integrity | Duplicate-submit, correction, export-consistency tests pass on staging (TC-024–031) | ⛔ BLOCKED | Mutating tests not run (read-only audit; needs seeded staging) |
| G5 Upload trust | Server enforces type/size/signature esp. board firmware (QE-012) | ⛔ BLOCKED | Client gaps confirmed; backend unverified (TC-055) |
| G6 Headers/CSP on prod-like deploy | CSP + framing headers present (QE-005) | ⛔ BLOCKED | Absent in repo; prod unverified (TC-095) |
| G7 Performance budget | Prod-build Lighthouse CWV "good"; main chunk budgeted (QE-008) | ⛔ FAIL | 6.3 MB single chunk measured; CWV not measured |
| G8 Accessibility AA (spot gates) | axe clean on key flows; keyboard path for timetable; contrast ≥AA (QE-013/014/015) | ⛔ FAIL | Lighthouse 86 + live defects + computed contrast |
| G9 Browser matrix | Chrome/Edge/Firefox/Safari smoke pass vs published matrix (QE-019) | ⛔ BLOCKED | Matrix doesn't exist; only Chromium observed |
| G10 Automated regression | `npm test` in CI PR gate; Playwright smoke per axis | ⛔ FAIL | Tests exist (17 pass) but run nowhere in CI (QE-010) |
| G11 Type/lint gates | `tsc -b` + lint green | ✅ PASS | tsc exit 0; lint 0 errors / 563 warnings (debt QE-018) |
| G12 Secrets hygiene | No key-shaped values in tracked files; gitleaks on all tiers | ⚠️ PARTIAL | Values present in `.env.example`/docs (QE-004); gitleaks main-tier only |
| G13 Branch discipline | PR-only to `school-main`, deploy guard | ✅ PASS (config) | `ci.yml`/`deploy.yml` guards inspected; audited worktree is uncommitted feature branch — must land via PR to `school-dev` first per AGENTS.md |

## Promotion checklist (exact next steps)
1. Land/commit worktree via PR → `school-dev`; validate against dev backend (`api-stage.*`); re-run this audit's executed cases (TC-001…009) on the merged tree.
2. Stand up seeded 2-tenant staging; execute TC-031/048/051/094 (G1), TC-014 bundle inspection (G2), TC-095 headers on Cloudflare preview (G6).
3. Fix QE-001/002 (storage + WS ticket), QE-008 (code-split + budget), QE-013/014/015 (a11y), QE-010 (CI test gate); re-measure Lighthouse on production build (G7/G8).
4. Publish browser matrix; run TC-087/088; keyboard/SR passes TC-081–084.
5. Only then: PR `school-dev` → `school-main` (merge commit; `#hotfix` only for genuine emergencies, backported immediately).

---

## Addendum — 2026-12-17 remediation (no gate flipped to PASS)

Frontend remediation landed for G2/G3(partial)/G7(partial)/G8(partial)/G10(config)/G12(repo part) — see REMEDIATION-2026-12-17.md. **No gate status changes to PASS in this addendum** because each still requires the external evidence named in the gate (staging IDOR suite, deployed-artifact inspection, Pages header verification, prod-build CWV, first green CI run showing the new test job, 360px/SR passes). G1 remains blocked and is now backed by **confirmed backend evidence** that the allocation router does not tenant-scope by `ctx` (Server repo fix required). G11 remains PASS (tsc + lint re-verified post-remediation: 0 errors).
