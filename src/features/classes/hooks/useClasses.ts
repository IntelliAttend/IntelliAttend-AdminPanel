/* eslint-disable @typescript-eslint/no-explicit-any */
import { db } from '@shared/lib/firebase'
import { collection, getDocs, query, orderBy, onSnapshot } from 'firebase/firestore'
import { useState, useEffect, useRef, useCallback } from 'react'

export interface ClassData {
  id: string
  department: string
  year?: number
  section: string
  classTeacher: string
  room: string
  studentCount?: number
  subjectName: string
  subjectCode: string
  startTime: string
  endTime: string
  dayOfWeek: string
  slotDefId?: string
}

function docToClassData(doc: any): ClassData {
  const item = doc.data ? doc.data() : doc
  const rawSection = item.section || item.section_id || ''
  let parsedDept = item.department || 'N/A'
  let parsedSec = rawSection || 'N/A'

  if (rawSection && rawSection.includes('-')) {
    const parts = rawSection.split('-')
    if (parts.length > 1) {
      parsedDept = parts.slice(0, -1).join('-')
      parsedSec = parts[parts.length - 1]
    }
  }

  return {
    id: item.id || item.slot_id,
    department: parsedDept,
    section: parsedSec,
    classTeacher: item.faculty_emails?.[0] || item.class_teacher || item.classTeacher || 'Unknown',
    room: item.room || item.room_number || 'N/A',
    studentCount: item.student_count || item.enrollment || 0,
    subjectName: item.subject_name || item.subjectName || 'N/A',
    subjectCode: item.subject_code || item.subjectCode || 'N/A',
    startTime: item.start_time || item.startTime || '--:--',
    endTime: item.end_time || item.endTime || '--:--',
    dayOfWeek: item.day_of_week || item.dayOfWeek || 'N/A',
    year: item.year,
    slotDefId: item.slot_definition_id || item.slotDefId || '',
  }
}

const CACHE_KEY = 'timetable_cache'

function loadFromCache(): ClassData[] {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY)
    return cached ? JSON.parse(cached) : []
  } catch {
    return []
  }
}

function saveToCache(data: ClassData[]) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    /* sessionStorage may be full or unavailable */
  }
}

export const useClasses = () => {
  const [classes, setClasses] = useState<ClassData[]>(loadFromCache)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const mountedRef = useRef(false)
  const unsubRef = useRef<(() => void) | null>(null)

  const fetchClasses = () => {
    const slotsRef = collection(db, 'timetable_slots')
    const q = query(slotsRef, orderBy('day_of_week'))
    getDocs(q)
      .then((snapshot) => {
        const result = snapshot.docs.map(docToClassData)
        if (mountedRef.current) {
          setClasses(result)
          saveToCache(result)
          setLoading(false)
        }
      })
      .catch((err: Error) => {
        if (mountedRef.current) {
          setLoading(false)
          if (classes.length === 0) setError(err)
        }
      })
  }

  useEffect(() => {
    mountedRef.current = true
    fetchClasses()
    const slotsRef = collection(db, 'timetable_slots')
    const q = query(slotsRef, orderBy('day_of_week'))
    unsubRef.current = onSnapshot(
      q,
      (snapshot) => {
        const result = snapshot.docs.map(docToClassData)
        if (mountedRef.current) {
          setClasses(result)
          saveToCache(result)
          setLoading(false)
          setError(null)
        }
      },
      (err) => {
        console.error('Realtime timetable error:', err)
        if (mountedRef.current && classes.length === 0) setError(err)
      },
    )
    return () => {
      mountedRef.current = false
      if (unsubRef.current) unsubRef.current()
    }
  }, [])

  return { classes, loading, error, refetch: fetchClasses }
}
