import { describe, expect, it } from 'vitest'
import { safeSheetName, usedSheetNames } from './sheetName'

describe('UI-023 Excel sheet titles', () => {
  it('removes characters Excel rejects', () => {
    const used = new Set<string>()
    expect(safeSheetName('CSE:II-A', used)).toBe('CSE-II-A')
    expect(safeSheetName('A/B\\C?D*E[F]', used)).not.toMatch(/[:\\/?*[\]]/)
  })

  it('de-duplicates case-insensitively', () => {
    const used = new Set<string>()
    expect(safeSheetName('CSE-A', used)).toBe('CSE-A')
    expect(safeSheetName('cse-a', used)).toBe('cse-a (2)')
    expect(safeSheetName('CSE-A', used)).toBe('CSE-A (3)')
    expect([...used]).toHaveLength(3)
  })

  it('caps length at 31 characters', () => {
    const used = new Set<string>()
    expect(safeSheetName('x'.repeat(60), used).length).toBeLessThanOrEqual(31)
  })

  it('reads existing workbook sheet names', () => {
    expect(usedSheetNames({ worksheets: [{ name: 'One' }, { name: 'Two' }] })).toEqual(
      new Set(['one', 'two']),
    )
  })
})
