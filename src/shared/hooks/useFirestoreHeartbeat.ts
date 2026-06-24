import { useEffect, useState } from 'react'
import { db } from '@shared/lib/firebase'
import { doc, onSnapshot } from 'firebase/firestore'

export const useFirestoreHeartbeat = () => {
  const [connected, setConnected] = useState(true)

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, '_heartbeat', 'health'),
      () => setConnected(true),
      () => setConnected(false),
    )
    return () => unsub()
  }, [])

  return connected
}
