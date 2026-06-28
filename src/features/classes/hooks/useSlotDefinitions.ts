import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface SlotDef {
  id: string
  label: string
  start: string
  end: string
  isBreak: boolean
}

export const useSlotDefinitions = () => {
  const { data = [], isLoading: loading } = useQuery<SlotDef[]>({
    queryKey: ['admin', 'slot-definitions'],
    queryFn: async () => {
      // Timetable slots from backend contain time info usable as slot definitions
      const { data } = await apiClient.get('/api/v2/admin/timetable-slots')
      const seen = new Set<string>()
      const slots: SlotDef[] = []
      ;(data as Record<string, unknown>[]).forEach((item) => {
        const key = `${item.start_time}-${item.end_time}`
        if (!seen.has(key)) {
          seen.add(key)
          slots.push({
            id: key,
            label: `${item.start_time} – ${item.end_time}`,
            start: item.start_time as string,
            end: item.end_time as string,
            isBreak: false,
          })
        }
      })
      return slots.sort((a, b) => a.start.localeCompare(b.start))
    },
  })

  return { slots: data, loading }
}
