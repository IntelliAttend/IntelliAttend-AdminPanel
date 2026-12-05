import { useMemo } from 'react'
import { useFaculty, useStudents } from '@hooks/useApi'
import type { PersonMock } from '../types'

/**
 * Real tenant directory shared by card booking and RFID assignment.
 * Students and faculty come from the backend; there is no invented staff data.
 */
export function useDirectoryPeople() {
  const { data: dbStudents = [], isLoading: studentsLoading } = useStudents(2000)
  const { data: dbFaculty = [], isLoading: facultyLoading } = useFaculty(500)

  const people = useMemo<PersonMock[]>(() => [
    ...dbStudents.map((s) => ({
      id: s.id,
      name: s.name || s.full_name || s.email,
      email: s.email,
      type: 'student' as const,
      backendRole: 'student',
      rollNumber: s.roll_number,
      className: s.year ? String(s.year) : undefined,
      section: s.section,
      branch: s.department,
      academicYear: s.enrollment_year ? String(s.enrollment_year) : undefined,
      dob: s.dob,
      // Optional fields for the isolated flower_new_one theme. Other themes
      // ignore these, so existing cards render exactly as before.
      photoUrl: s.photo_url,
      admissionNo: s.roll_number,
      fatherName: s.father_name,
      village: s.village,
      phone: s.phone,
      category: s.category,
      address: s.permanent_address,
    })),
    ...dbFaculty.map((f) => ({
      id: f.id,
      name: f.name,
      email: f.email,
      type: 'faculty' as const,
      backendRole: 'faculty',
      rollNumber: f.employee_id,
      department: f.department,
      designation: f.designation,
    })),
  ], [dbStudents, dbFaculty])

  return { people, loading: studentsLoading || facultyLoading }
}
