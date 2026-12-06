/**
 * Terminology is driven by the tenant's archetype, not by role names or
 * hardcoded labels. A K-12 school sees Wing / Class-Grade / Term; a degree
 * college sees Department / Program-Branch / Semester.
 */
import { useMeContext } from './useMeContext'

export interface Terminology {
  archetype: string
  department: string
  program: string
  section: string
  term: string
}

const MAP: Record<string, Terminology> = {
  k12_school: {
    archetype: 'k12_school',
    department: 'Wing',
    program: 'Class / Grade',
    section: 'Section',
    term: 'Term',
  },
  coaching_center: {
    archetype: 'coaching_center',
    department: 'Wing',
    program: 'Batch / Class',
    section: 'Section',
    term: 'Term',
  },
  engineering_college: {
    archetype: 'engineering_college',
    department: 'Department',
    program: 'Program / Branch',
    section: 'Section',
    term: 'Semester',
  },
  university: {
    archetype: 'university',
    department: 'Department',
    program: 'Program',
    section: 'Section',
    term: 'Semester',
  },
}

export function useTerminology(): Terminology {
  const { data } = useMeContext()
  const archetype = String(data?.institution?.archetype ?? '')
  return MAP[archetype] ?? MAP[data?.institution?.institution_type === 'college'
    ? 'engineering_college'
    : 'k12_school']
}
