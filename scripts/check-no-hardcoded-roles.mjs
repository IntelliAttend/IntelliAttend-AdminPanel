#!/usr/bin/env node
// CI guard: no new un-allowlisted hardcoded role checks in src/.
// Occurrence-level allowlist: each entry pins an exact (file, snippet, count)
// tuple so a new role check inside an allowlisted file still fails.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.argv[2] || 'src';

// Occurrence-level allowlist. `count` must equal the number of times the
// exact `snippet` appears in `file`. Tag documents Category B justification.
const ALLOWLIST = [
  // App.tsx — platform-gate (super_admin routing) + schema field (claims.role)
  { file: 'App.tsx', snippet: "let role = (claims.role as string) || ''", count: 1, tag: 'schema-field' },
  { file: 'App.tsx', snippet: "if (role === 'super_admin') navigate('/dashboard/infrastructure/platform')", count: 1, tag: 'platform-gate' },
  { file: 'App.tsx', snippet: "else if (axis === 'infra') navigate(role === 'super_admin' ? '/dashboard/infrastructure/platform' : '/dashboard/infrastructure')", count: 1, tag: 'platform-gate' },
  { file: 'App.tsx', snippet: "if (role === 'super_admin') return <Navigate to=\"/dashboard/infrastructure/platform\" replace />", count: 1, tag: 'platform-gate' },
  { file: 'App.tsx', snippet: "role === 'super_admin' &&", count: 1, tag: 'platform-gate' },
  { file: 'App.tsx', snippet: "if (role === 'super_admin') return <Navigate to=\"platform\" replace />;", count: 1, tag: 'platform-gate' },
  // PlatformGuard — platform-gate
  { file: 'features/idcard-platform/components/PlatformGuard.tsx', snippet: "if (role !== 'super_admin') return <Navigate to=\"/403\" replace />", count: 1, tag: 'platform-gate' },
  // ProtectedRoute — platform-gate (super_admin bypass)
  { file: 'shared/components/ProtectedRoute.tsx', snippet: "if (allowedRoles?.length && role !== 'super_admin' && !allowedRoles.includes(role ?? '')) {", count: 1, tag: 'platform-gate' },
  { file: 'shared/components/ProtectedRoute.tsx', snippet: "if (role !== 'super_admin' && !allowed.includes(userAxis)) {", count: 2, tag: 'platform-gate' },
  { file: 'shared/components/ProtectedRoute.tsx', snippet: "if (role !== 'super_admin') {", count: 1, tag: 'platform-gate' },
  // DashboardLayout — platform-gate
  { file: 'shared/layouts/DashboardLayout.tsx', snippet: "const isPlatformOperator = role === 'super_admin'", count: 1, tag: 'platform-gate' },
  { file: 'shared/layouts/DashboardLayout.tsx', snippet: "const supportSessions = useActiveSupportSessions(role === 'super_admin')", count: 1, tag: 'platform-gate' },
  // axis — platform-gate
  { file: 'shared/lib/axis.ts', snippet: "if (role === 'super_admin') return 'infra'", count: 1, tag: 'platform-gate' },
  // entity-identity: student/faculty/staff template selection
  { file: 'features/id-cards/api/rfidViewModel.ts', snippet: "if (role === 'faculty') return 'faculty'", count: 1, tag: 'entity-identity:faculty' },
  { file: 'features/id-cards/api/rfidViewModel.ts', snippet: "if (role === 'student') return 'student'", count: 1, tag: 'entity-identity:student' },
  { file: 'features/id-cards/api/viewModel.ts', snippet: "if (role === 'faculty') return 'faculty'", count: 1, tag: 'entity-identity:faculty' },
  { file: 'features/id-cards/api/viewModel.ts', snippet: "if (role === 'student') return 'student'", count: 1, tag: 'entity-identity:student' },
  { file: 'features/id-cards/utils/bookingDefaults.ts', snippet: "const professional = role === 'faculty' || role === 'staff'", count: 1, tag: 'entity-identity:faculty/staff' },
  { file: 'features/id-cards/utils/bookingDefaults.ts', snippet: "role === 'student'", count: 1, tag: 'entity-identity:student' },
  // display-label
  { file: 'features/idcard-platform/pages/IdCardPlatformUserAccess.tsx', snippet: "<MenuItem key={user.id} value={user.id}>{user.name} · {user.role} · {user.email}</MenuItem>", count: 1, tag: 'display-label' },
  { file: 'features/profile/pages/Profile.tsx', snippet: ": role === 'faculty'", count: 1, tag: 'display-label' },
  { file: 'features/profile/pages/Profile.tsx', snippet: ": role === 'student'", count: 1, tag: 'display-label' },
  // UserDetail — display role badge
  { file: 'features/access/pages/UserDetail.tsx', snippet: '<Chip size="small" label={user.role} variant="outlined" />', count: 1, tag: 'display-label' },
];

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

// Collect findings grouped by (file, snippet) with occurrence count.
const groups = new Map(); // key -> {file, snippet, count}
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  const lines = readFileSync(file, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    for (const pat of PATTERNS) {
      pat.lastIndex = 0;
      if (pat.test(lines[i])) {
        const snip = lines[i].trim();
        const key = rel + '\u0000' + snip;
        if (!groups.has(key)) groups.set(key, { file: rel, snippet: snip, count: 0 });
        groups.get(key).count += 1;
        break;
      }
    }
  }
}

const groupList = [...groups.values()];

// Match findings against allowlist.
const violations = [];
for (const g of groupList) {
  const match = ALLOWLIST.find(e => e.file === g.file && e.snippet === g.snippet && e.count === g.count);
  if (!match) {
    violations.push(`${g.file}: (unallowlisted) ${g.snippet} (occurrences=${g.count})`);
  }
}

// Stale detection: every allowlist entry must match a finding group.
const stale = [];
for (const e of ALLOWLIST) {
  const match = groupList.find(g => g.file === e.file && g.snippet === e.snippet && g.count === e.count);
  if (!match) stale.push(`${e.file}: ${e.snippet} (expected ${e.count})`);
}

if (stale.length > 0) {
  console.error('Stale allowlist entries:');
  for (const s of stale) console.error('  ' + s);
}
if (violations.length > 0) {
  console.error('Un-allowlisted hardcoded role checks found:');
  for (const v of violations) console.error('  ' + v);
}
if (stale.length > 0 || violations.length > 0) {
  process.exit(1);
} else {
  console.log(`check:roles — PASS (0 violations, ${ALLOWLIST.length} allowlisted occurrences)`);
}
