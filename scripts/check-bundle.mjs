#!/usr/bin/env node
/**
 * Bundle budget check (QE-008).
 *
 * Baseline measured 2026-12-17 after route-level code splitting:
 *   entry chunk (dist/index.html script)  1,785,101 B raw / ~529 kB gzip
 *   (pre-splitting monolith was 6.3 MB raw / ~1.77 MB gzip)
 * Budget: entry chunk and every individual chunk must stay ≤ 1.9 MB raw.
 * Heavy route chunks (excel/pdf) load on demand and are allowed up to the
 * same per-chunk cap. Tighten as the shell shrinks.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, basename } from 'node:path'

const DIST = join(process.cwd(), 'dist')
const ASSETS = join(DIST, 'assets')
const MAX_CHUNK_BYTES = 1_900_000

if (!existsSync(ASSETS)) {
  console.error('check-bundle: dist/assets not found — run `npm run build` first.')
  process.exit(1)
}

const html = readFileSync(join(DIST, 'index.html'), 'utf8')
const entryMatch = html.match(/src="([^"]*index-[^"]+\.js)"/)
const entryName = entryMatch ? basename(entryMatch[1]) : null

let failed = false
let total = 0

// QE-003/QE-009: production bundle must never contain mock-auth artifacts
// or the dev-only demo route code.
for (const file of readdirSync(ASSETS).filter((f) => f.endsWith('.js'))) {
  const content = readFileSync(join(ASSETS, file), 'utf8')
  if (content.includes('mock-token') || content.includes('mock-user')) {
    console.error(`check-bundle: FAILED — mock-auth artifact string found in ${file} (QE-003)`)
    process.exit(1)
  }
}
if (readdirSync(ASSETS).some((f) => f.toLowerCase().includes('pageflipdemo') || f.toLowerCase().includes('page-flip'))) {
  console.error('check-bundle: FAILED — dev-only PageFlipDemo chunk present in production build (QE-009)')
  process.exit(1)
}
const rows = []
for (const file of readdirSync(ASSETS).filter((f) => f.endsWith('.js')).sort()) {
  const size = statSync(join(ASSETS, file)).size
  total += size
  const isEntry = file === entryName
  const over = size > MAX_CHUNK_BYTES
  if (over) failed = true
  rows.push({ file, size, isEntry, over })
}
rows.sort((a, b) => b.size - a.size)
for (const r of rows.slice(0, 10)) {
  console.log(`${(r.size / 1024).toFixed(0).padStart(6)} kB  ${r.isEntry ? '[entry] ' : ''}${r.file}${r.over ? '  OVER BUDGET' : ''}`)
}
console.log(`entry chunk: ${entryName ?? 'not found'}; total JS: ${(total / 1024 / 1024).toFixed(2)} MB; budget per chunk: ${(MAX_CHUNK_BYTES / 1024).toFixed(0)} kB`)
if (!entryName) {
  console.error('check-bundle: could not identify entry chunk in dist/index.html')
  process.exit(1)
}
if (failed) {
  console.error('check-bundle: FAILED — a chunk exceeds the bundle budget (QE-008).')
  process.exit(1)
}
console.log('check-bundle: OK')
