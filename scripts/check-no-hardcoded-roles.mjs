#!/usr/bin/env node
// CI guard: no new un-allowlisted hardcoded role checks in src/.
// Scans src/**/*.{ts,tsx} (excluding tests) for hardcoded role equality/membership.
// Maintains a strict allowlist of Category B (entity-type / platform-gate) files.
// Fails on un-allowlisted checks AND on stale allowlist entries.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.argv[2] || 'src';

const ALLOWLIST_FILES = new Set([
  // Platform Tier-1 gate
  'App.tsx',
  'shared/components/ProtectedRoute.tsx',
  'shared/layouts/DashboardLayout.tsx',
  'shared/lib/axis.ts',
  // Entity-type identity (student/faculty/board)
  'features/id-cards/utils/bookingDefaults.ts',
  'features/id-cards/api/viewModel.ts',
  'features/id-cards/api/rfidViewModel.ts',
  'features/profile/pages/Profile.tsx',
  'features/student-expenses-portal/pages/PortalUsersPage.tsx',
  'features/idcard-platform/components/PlatformGuard.tsx',
  'features/idcard-platform/pages/IdCardPlatformUserAccess.tsx',
]);

const PATTERNS = [
  /role\s*===\s*['"][^'"]+['"]/g,
  /role\s*!==\s*['"][^'"]+['"]/g,
  /user\?\.role/g,
  /user\.role/g,
  /claims\.role/g,
];

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === '__tests__') continue;
      files.push(...walk(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.(ts|tsx)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

let violations = [];
const usedFiles = new Set();

for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  const lines = readFileSync(file, 'utf8').split('\n');
  let fileHasFinding = false;
  for (let i = 0; i < lines.length; i++) {
    for (const pat of PATTERNS) {
      pat.lastIndex = 0;
      if (pat.test(lines[i])) {
        fileHasFinding = true;
        if (!ALLOWLIST_FILES.has(rel)) {
          violations.push(`${rel}:${i + 1}: ${lines[i].trim()}`);
        }
        break;
      }
    }
  }
  if (fileHasFinding && ALLOWLIST_FILES.has(rel)) {
    usedFiles.add(rel);
  }
}

// Stale allowlist detection
const stale = [...ALLOWLIST_FILES].filter(f => !usedFiles.has(f));
if (stale.length > 0) {
  for (const s of stale) console.error('Stale allowlist entry: ' + s);
  process.exit(1);
}

if (violations.length > 0) {
  console.error('Un-allowlisted hardcoded role checks found:');
  for (const v of violations) console.error('  ' + v);
  process.exit(1);
} else {
  console.log('check:roles — PASS (0 violations)');
}
