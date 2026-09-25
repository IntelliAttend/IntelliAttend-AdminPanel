import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface SlotDef {
  id: number
  period_number: number
  period_name: string
  start: string
  end: string
  is_break: boolean
  slot_type: string
  sort_order: number
}

// Canonical full-day blueprint — Period 1-6 plus BIO BREAK + LUNCH BREAK. Used
// whenever the /api/v1/admin/slot-definitions endpoint is unavailable to the
// current role (e.g. faculty/student accounts that can't call the admin API and
// get an empty list back). Every timetable grid in the app already renders the
// complete period structure from slotDefs, so returning this set lets the Admin
// Session Detail "Timetable Slot" grid draw ALL columns (and highlight the
// session's exact period) for every role — it never falls back to the single
// stretched "PERIOD 1" cell. Admins still get the real backend definitions.
export const FALLBACK_SLOT_DEFS: SlotDef[] = [
  { id: 9001, period_number: 1, period_name: 'Period 1', start: '09:30', end: '10:20', is_break: false, slot_type: 'theory', sort_order: 1 },
  { id: 9002, period_number: 2, period_name: 'Period 2', start: '10:20', end: '11:10', is_break: false, slot_type: 'theory', sort_order: 2 },
  { id: 9003, period_number: 0, period_name: 'BIO BREAK', start: '11:10', end: '11:20', is_break: true, slot_type: 'break', sort_order: 3 },
  { id: 9004, period_number: 3, period_name: 'Period 3', start: '11:20', end: '12:10', is_break: false, slot_type: 'theory', sort_order: 4 },
  { id: 9005, period_number: 0, period_name: 'LUNCH BREAK', start: '12:10', end: '12:50', is_break: true, slot_type: 'break', sort_order: 5 },
  { id: 9006, period_number: 4, period_name: 'Period 4', start: '12:50', end: '13:50', is_break: false, slot_type: 'theory', sort_order: 6 },
  { id: 9007, period_number: 5, period_name: 'Period 5', start: '13:50', end: '14:50', is_break: false, slot_type: 'theory', sort_order: 7 },
  { id: 9008, period_number: 6, period_name: 'Period 6', start: '14:50', end: '15:50', is_break: false, slot_type: 'theory', sort_order: 8 },
]

export const useSlotDefinitions = () => {
  const { data, isLoading: loading } = useQuery<SlotDef[]>({
    queryKey: ['admin', 'slot-definitions'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/slot-definitions')
      const slots = Array.isArray(data?.slots) ? data!.slots : []
      return slots.sort((a: SlotDef, b: SlotDef) => a.sort_order - b.sort_order)
    },
  })

  // If the admin endpoint returns nothing for this role, default to the canonical
  // blueprint so timetable grids always render the full DAY/HR row.
  const slots = data && data.length > 0 ? data : FALLBACK_SLOT_DEFS
  return { slots, loading }
}
