# Performance & Reliability Audit

**Targets (proposed, not measured):** Core Web Vitals "good" on representative devices/networks; API P95 < 500 ms (server-side, excl. network); no significant CLS; no persistent memory growth over repeated navigation; no uncaught errors/silent data loss. **No CWV/P95 claim is made in this audit** — evidence is static + `dist/` sizes + one dev-server page load (DOMContentLoaded ≈1.13 s on localhost, transfer 1.3 KB HTML — meaningless for production CWV; Lighthouse performance category was not benchmarked by the tool on dev).

## Confirmed findings

### QE-008 — No route-level code splitting: one 6.3 MB entry chunk (P1)
`App.tsx:17-202` statically imports ~180 page components (173 import statements). The `Suspense` scaffolding (`App.tsx:599-601,671-672` comments; `DashboardLayout.tsx:897` wrapper) splits nothing. The only `React.lazy` island (4 SmartBoard sub-views, `SmartBoards.tsx:18-21`) is statically re-imported by `App.tsx:59-62`, defeating it. `vite.config.ts` has no `manualChunks`/target/analyser.

Verified on-disk `dist/` (gitignored build present locally):

| Asset | Size |
|---|---|
| `assets/index-*.js` (main) | **6.3 MB raw / ~1.77 MB gzip** |
| `pdf.worker.min-*.mjs` | 1.2 MB |
| `html2canvas-*.js` | 195 KB |
| `index.es-*.js` | 147 KB |
| `index-*.css` | 47 KB (~9.6 KB gzip) |

Heavy libs therefore ship to every user on every axis: `jspdf(+autotable)`, `exceljs`, `pdfjs-dist`, `docx-preview`, `jszip`, `page-flip`, `recharts`, `framer-motion` (125 refs/27 files). CI uploads `dist/` as advisory artifact (`continue-on-error`, 1-day retention) — **no bundle budget** (QE-010 territory). *Fix:* `React.lazy` per route (Suspense already present), dynamic `import()` for pdf/excel/docx/pdfjs at action time, remove demo route from prod graph, add size budget in CI. *Verify:* TC-096 + Lighthouse on production build.

### QE-009 — Demo route in production bundle (P3, folds into QE-008)
`/pageflip-demo` (`App.tsx:189,665`) unguarded, statically imports PageFlipDemo → page-flip/framer-motion demo into main chunk.

### Polling & background work (mostly disciplined)
14 `refetchInterval` sites: 3 s faculty current-session (state-gated, stops on idle/closed — correct), 10 s media-push active, 15 s active sessions, 30 s lists/heartbeat, 60 s stats/R2. `setInterval` 20 sites; cleanup near-parity (19 `clearInterval`, 31 `clearTimeout`; add/removeEventListener 31/28). WS: ping 25 s, pong watchdog 45 s, jittered backoff 1→30 s, visibility/online reconnect. **Asymmetry:** WS singleton registers `document/window` listeners in constructor (`websocketService.ts:36-38`); `disconnect()` (`:323-335`) never removes them — harmless for app-lifetime singleton, a leak if ever recreated (QE-017, P3). FacultyDashboard 1 s clock re-renders page every second (bounded, but note for low-end devices).

### Rendering / data
- React Query global config sane (5m/10m, retry 1, cache-clear on logout); 76 per-query `staleTime` overrides (5 s–300 s) — tuned, but `refetchOnMount:false` ⇒ stale dashboards after navigation (documented trade-off, API-AUDIT A10).
- `React.memo`: only 4 components/3 files. `useMemo` 534×, `useCallback` 100×. Virtualisation only in 2 Reports pages; elsewhere DataGrid paging over **full fetches up to limit 10000** (API-AUDIT A5) — main-thread + memory risk on large tenants (TC-061/077).
- Images: 9 PNG assets ~330 KB, no WebP/AVIF, exactly **1** `loading="lazy"` in `src`, 0 `decoding=async`/width-height attrs; logo duplicated (117 KB favicon = logo_square). Fonts: 4 Google families render-blocking in `index.html:7-9` though theme uses Inter/Roboto/system (`ThemeContext.tsx:52`); `display=swap` + preconnect present. *Fix:* subset/self-host, drop Playfair/Lora unless used, lazy-load below-fold images.
- Reliability: `ErrorBoundary` per `FeatureLayout`; `responseGuards` vs HTML-as-JSON; heartbeat `/health` 30 s/5 s-timeout with OFFLINE banner. Gaps: no offline queue/SW (by design — document it), no request cancellation (A3), raw-fetch paths without timeout (A7), board-release mock fallback can mislead (A9).

### Live observation (2026-12-17, dev server only)
Accounts page: no console errors; ~30 network requests incl. repeated `/health`; WS failed twice then connected (retry works). DOMContentLoaded ≈1.13 s localhost (dev, unbundled — **not** a production CWV measurement).

## Not assessed
Production CWV/LCP/INP/CLS, API latency percentiles (needs staging+mocks), long-session memory (TC-096 designed, not run), low-end Android/CPU-throttled behaviour, image/font cache headers on Cloudflare Pages.
