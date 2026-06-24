import { useState, useEffect } from 'react'
import { collection, query, onSnapshot } from 'firebase/firestore'
import { db } from '@config/firebase'

export interface FacultyMember {
  id: string
  full_name: string
  email: string
  department_id?: string
  status?: string
}

export const useFaculty = () => {
  const [faculty, setFaculty] = useState<FacultyMember[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(collection(db, 'faculty'))
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const result = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as FacultyMember[]
        setFaculty(result)
        setLoading(false)
      },
      () => setLoading(false),
    )
    return () => unsub()
  }, [])

  return { faculty, loading }
}
