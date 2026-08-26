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

export const useSlotDefinitions = () => {
  const { data = [], isLoading: loading } = useQuery<SlotDef[]>({
    queryKey: ['admin', 'slot-definitions'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/slot-definitions')
      const slots = Array.isArray(data?.slots) ? data!.slots : []
      return slots.sort((a: SlotDef, b: SlotDef) => a.sort_order - b.sort_order)
    },
  })

  return { slots: data, loading }
}
