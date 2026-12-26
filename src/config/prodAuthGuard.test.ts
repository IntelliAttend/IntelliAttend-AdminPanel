import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * QE-003 regression guard: the dummy-key dev bypass must be unreachable in
 * production builds. Vite statically replaces `import.meta.env.DEV` with
 * `false` for `npm run build`, so requiring `DEV &&` in the condition makes
 * Rollup eliminate the branch (verified additionally by grepping dist/).
 * This source-level test fails loudly if someone removes the DEV gate.
 */
const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8')

describe('QE-003 dummy bypass is dev-only', () => {
  it('App.tsx bootloader bypass requires a dev build', () => {
    const src = read('src/App.tsx')
    expect(src).toContain("import.meta.env.DEV && import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')")
    expect(src).not.toMatch(/if \(import\.meta\.env\.VITE_FIREBASE_API_KEY\?\.includes\('dummy'\)\)/)
  })

  it('Login.tsx bypass requires a dev build', () => {
    const src = read('src/pages/Login.tsx')
    expect(src).toContain("import.meta.env.DEV && import.meta.env.VITE_FIREBASE_API_KEY?.includes('dummy')")
    expect(src).not.toMatch(/if \(import\.meta\.env\.VITE_FIREBASE_API_KEY\?\.includes\('dummy'\)\)/)
  })

  it('mockApi is DEV-gated and not imported by main.tsx', () => {
    const main = read('src/main.tsx')
    expect(main).not.toMatch(/^\s*import '\.\/config\/mockApi'/m)
    const mock = read('src/config/mockApi.ts')
    expect(mock).toContain('import.meta.env.DEV')
  })
})
