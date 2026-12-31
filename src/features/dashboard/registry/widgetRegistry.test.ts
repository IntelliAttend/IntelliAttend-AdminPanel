import { describe, it, expect } from 'vitest'
import { visibleWidgetIds, WIDGET_REGISTRY } from './widgetRegistry'

describe('widgetRegistry', () => {
  it('returns only widgets whose module and permissions are granted', () => {
    const ids = visibleWidgetIds(['admission:view', 'admission:submit'], ['admissions'])
    expect(ids).toEqual(['admissions.summary_kpis'])
  })
  it('merges widgets for multi-role users', () => {
    const ids = visibleWidgetIds(['admission:view', 'fee:view'], ['admissions', 'fees'])
    expect(ids).toContain('admissions.summary_kpis')
    expect(ids).toContain('fees.collection_snapshot')
  })
  it('never leaks a widget for a disabled module', () => {
    const ids = visibleWidgetIds(['fee:view'], ['admissions'])
    expect(ids).not.toContain('fees.collection_snapshot')
  })
  it('all registry entries declare zone and priority', () => {
    for (const w of WIDGET_REGISTRY) {
      expect(w.zone).toBeTruthy()
      expect(typeof w.priority).toBe('number')
    }
  })
})
