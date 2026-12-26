# Implementation Roadmap (prioritised, read-only-audit output — no code changed in Phase 1)

Order = risk reduction per unit effort. Owners/dates to be assigned by team; each item lists its regression test.

## Sprint 0 — Verify-or-block (no frontend feature work ahead of these)
| # | Item | Finding | Done when |
|---|---|---|---|
| 0.1 | Staging IDOR/authz API suite, 2 tenants × 9 axes (id swaps, `X-Org-Unit` forgery, `institution_id`) | QE-007 | TC-031/048/051/094 pass; any failure = P0 defect + fix in backend |
| 0.2 | Inspect prod/preview bundle for bypass/mock strings; headers check on Cloudflare preview | QE-003/005 | TC-014 + TC-095 evidence attached to PR |
| 0.3 | `npm audit` baseline + key restriction/placeholder sweep (`.env.example`, ops doc) | QE-004 | Audit report triaged; tracked placeholders only |

## Sprint 1 — Session & transport hardening (frontend)
| # | Item | Finding | Done when |
|---|---|---|---|
| 1.1 | Remove token from localStorage (in-memory/Firebase-only persistence); clear `ia_active_org_unit` on logout | QE-001 | TC-008/016/017 pass |
| 1.2 | WS auth via short-lived ticket (align with server `/websocket/ticket`) | QE-002 | TC-007 pass; no token in any logged URL |
| 1.3 | DEV-guard/remove dummy bypass + disabled mockApi from prod graph | QE-003 | TC-014 bundle grep clean in CI |
| 1.4 | 401 single-flight refresh (Firebase `getIdToken(true)`) before expiry modal; route guard portal-aware (QE-022); plumb `signal` through React Query fns | QE-017/022, API A1/A3 | TC-015/018/074 pass |

## Sprint 2 — Performance
| # | Item | Finding | Done when |
|---|---|---|---|
| 2.1 | Route-level `React.lazy` (all axes); dynamic import jspdf/exceljs/pdfjs/docx-preview at action sites; drop `/pageflip-demo` from prod | QE-008/009 | Main chunk ↓ (set budget, e.g. ≤600 KB raw initial); Lighthouse prod-build recorded |
| 2.2 | Server-side pagination for students/sessions/attendance/fuel (kill limit 2000–10000 fetches); virtualise long lists | QE-017 | TC-061/077 pass |
| 2.3 | Fonts: drop unused families/subset; images WebP + lazy/decoding/width-height; dedupe logo | Perf audit | LCP/CLS budget on prod build |

## Sprint 3 — Accessibility & browsers
| # | Item | Finding | Done when |
|---|---|---|---|
| 3.1 | Label IconButtons + Dialogs (`aria-labelledby`), skip-link, heading order, list semantics, progressbar names; add `jsx-a11y` lint | QE-013 | axe clean on key flows (TC-082/083) |
| 3.2 | Keyboard timetable moves + clickable-row keys; focus-visible; remove outline suppression | QE-014 | TC-063/081 pass manually |
| 3.3 | Contrast fixes (primary pairing), reduced-motion gating, non-colour status | QE-015/016 | TC-085/086 pass |
| 3.4 | Publish browser matrix + browserslist; run Edge/Firefox/Safari smoke | QE-019 | TC-087/088 evidence |

## Sprint 4 — Quality gates & debt burn-down
| # | Item | Finding | Done when |
|---|---|---|---|
| 4.1 | CI PR tier: `npm test` (+ component tests w/ Testing Library), bundle budget, header/key greps; nightly Playwright vs staging | QE-010 | Red suite blocks merge |
| 4.2 | Unify error helpers (adopt kitchen mapper), parse blob errors, `Idempotency-Key` header standard for money mutations | API A2/A6 | TC-024/025 evidence |
| 4.3 | Upload validation uniformly (client + verify server), timeouts on all fetches, remove board mock fallback | QE-012/021 | TC-045/055/060 pass |
| 4.4 | Lint debt by module (any/exhaustive-deps), split `useApi.ts`, de-duplicate `src/pages` vs features, single date formatter | QE-018/023 | Warnings trending to 0 in touched modules |

## Sprint 5 — Cross-platform proof
Attendance flagship E2E (faculty→board sim→admin→student), notification fan-out, board firmware trust test, payment-webhook verification once gateway contract is evidenced (INTEGRATION-TESTING). Re-audit (Phase 2) after Sprints 0–3 land; update scorecard in QA-REPORT.

---

## Addendum — 2026-12-17

Sprint 0: backend evidence gathered (QE-006/007/012 contracts documented in REMEDIATION-2026-12-17.md); staging execution still pending. Sprint 1: DONE (memory-only token, ticket client env-gated, DEV-gated bypass, 401 refresh/retry, scope clear, portal routing). Sprint 2: DONE for splitting/budget/fonts (entry 1.785MB, check:bundle in CI); server pagination pending. Sprint 3: PARTIAL (codemod labels, palette contrast, reduced-motion, focus, keyboard palettes/rows; remaining unwrapped icon buttons + DnD keyboard flow + browser matrix pending). Sprint 4: PARTIAL (CI test job added; error/idempotency mostly pre-existing on voucher entry; upload validation client-side done). Sprint 5: pending staging.
