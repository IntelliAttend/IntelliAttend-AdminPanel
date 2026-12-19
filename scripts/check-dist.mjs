#!/usr/bin/env node
/**
 * Release-artifact guard (RC-01a / QE-003 / QE-009).
 *
 * Fails the build if the production artifact contains:
 *  - any source map (*.map)
 *  - mock-auth strings (mock-token / mock-user)
 *  - localhost:8000 (developer backend baked into a release build)
 *  - the legacy bearer-in-URL WebSocket construction (`?token=` / `token_type`)
 *
 * Patterns were calibrated against a known-good release build: `?token=`
 * and `token_type` each occurred exactly once (the app's legacy code) before
 * the RC-01a fix and must occur zero times after it. `token=` alone is NOT
 * used (too many library false positives).
 *
 * Usage: node scripts/check-dist.mjs [distDir]   (default: ./dist)
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const DIST = process.argv[2] ?? join(process.cwd(), 'dist')
const ASSETS = join(DIST, 'assets')

if (!existsSync(ASSETS)) {
  console.error(`check-dist: ${ASSETS} not found — run the production build first.`)
  process.exit(1)
}

const failures = []

// Source maps anywhere under dist/
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name.endsWith('.map')) failures.push(`source map present: ${relative(DIST, full)}`)
  }
}
walk(DIST)

const CHECKS = [
  { label: 'mock-auth string', needle: 'mock-token' },
  { label: 'mock-auth string', needle: 'mock-user' },
  { label: 'developer backend host', needle: 'localhost:8000' },
  { label: 'legacy WS token URL (?token=)', needle: '?token=' },
  { label: 'legacy WS token param (token_type)', needle: 'token_type' },
]

let scanned = 0
for (const file of readdirSync(ASSETS).filter((f) => f.endsWith('.js'))) {
  const content = readFileSync(join(ASSETS, file), 'utf8')
  scanned += statSync(join(ASSETS, file)).size
  for (const { label, needle } of CHECKS) {
    if (content.includes(needle)) {
      failures.push(`${label} "${needle}" found in ${file}`)
    }
  }
}

if (failures.length > 0) {
  console.error(`check-dist: FAILED (${failures.length} hit(s) in ${DIST}):`)
  for (const f of failures) console.error(`  - ${f}`)
  process.exit(1)
}
console.log(`check-dist: OK — scanned ${(scanned / 1024 / 1024).toFixed(2)} MB JS in ${DIST}; no source maps, mock paths, localhost backend, or legacy token URL found.`)
