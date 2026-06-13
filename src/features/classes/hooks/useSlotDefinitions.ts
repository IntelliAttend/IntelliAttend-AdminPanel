import { db } from '@shared/lib/firebase'
import { collection, onSnapshot } from 'firebase/firestore'
import { useState, useEffect } from 'react'

export interface SlotDef {
  id: string
  label: string
  start: string
  end: string
  isBreak: boolean
}

export const useSlotDefinitions = () => {
  const [slots, setSlots] = useState<SlotDef[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'slot_definitions'),
      (snapshot) => {
        const all: SlotDef[] = []
        snapshot.docs.forEach((doc) => {
          const data = doc.data()
          const list = (data.slots || []) as SlotDef[]
          all.push(...list.filter((s) => !s.isBreak))
        })
        setSlots(all.sort((a, b) => a.start.localeCompare(b.start)))
        setLoading(false)
      },
      () => setLoading(false),
    )
    return unsub
  }, [])

  return { slots, loading }
}
