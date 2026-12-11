/**
 * Institution setup status — the ordered chain every tenant must complete
 * before it can operate, and the counts behind it.
 *
 * The chain is dependency-ordered: each step references the ones before it
 * (a course needs a department, a section needs a course, an admission
 * needs a section, teaching needs subjects, fee agreement needs a fee
 * structure). Screens use this to guide the operator to the first missing
 * step instead of letting them fail blind inside a form.
 */
import { useTerminology } from '@hooks/useTerminology'
import { useDepartments, useFaculty, useSections } from '@hooks/useApi'
import { useSubjects } from '../../classes/hooks/useSubjects'
import { useFeeStructures } from '../../fees/hooks/useFees'
import { useBatches, useCampuses, usePrograms, useTerms } from './useStructure'

export const SETUP_CHAIN = [
  'campus',
  'department',
  'course',
  'term',
  'batch',
  'section',
  'subject',
  'fee',
  'faculty',
] as const

export type SetupStepKey = (typeof SETUP_CHAIN)[number]

export interface SetupStep {
  key: SetupStepKey
  label: string
  detail: string
  href: string
  count: number
}

/** Steps required before the first admission can be taken and saved. */
export const ADMISSION_READY_STEPS: SetupStepKey[] = ['campus', 'course', 'section', 'fee']

const STRUCTURE = '/dashboard/academic/structure'

export function useInstitutionSetup() {
  const t = useTerminology()
  const campuses = useCampuses()
  const departments = useDepartments()
  const programs = usePrograms()
  const terms = useTerms()
  const batches = useBatches()
  const sections = useSections()
  const { subjects, loading: subjectsLoading } = useSubjects()
  const fees = useFeeStructures()
  const faculty = useFaculty()

  const steps: SetupStep[] = [
    { key: 'campus', label: 'Campus', detail: 'Site(s) your institution operates from', href: `${STRUCTURE}?tab=campuses`, count: campuses.data?.length ?? 0 },
    { key: 'department', label: t.department, detail: 'Departments / wings that own courses and subjects', href: `${STRUCTURE}?tab=departments`, count: departments.data?.length ?? 0 },
    { key: 'course', label: `${t.program} (course)`, detail: 'Courses you offer, grouped under departments', href: `${STRUCTURE}?tab=programs`, count: programs.data?.length ?? 0 },
    { key: 'term', label: 'Academic term', detail: 'Academic years and semesters with real dates', href: `${STRUCTURE}?tab=terms`, count: terms.data?.length ?? 0 },
    { key: 'batch', label: 'Intake batch', detail: 'Admission-year cohorts under a course', href: `${STRUCTURE}?tab=batches`, count: batches.data?.length ?? 0 },
    { key: 'section', label: 'Section (class group)', detail: 'Class groups students are placed into', href: `${STRUCTURE}?tab=sections`, count: sections.data?.length ?? 0 },
    { key: 'subject', label: 'Subjects (curriculum)', detail: 'Subjects taught to enrolled students', href: `${STRUCTURE}?tab=subjects`, count: subjects.length },
    { key: 'fee', label: 'Fee structure', detail: 'Fees configured for a course / batch', href: '/dashboard/academic/fees', count: fees.data?.length ?? 0 },
    { key: 'faculty', label: 'Faculty', detail: 'Teachers mapped to departments, subjects and sections', href: '/dashboard/academic/faculty', count: faculty.data?.length ?? 0 },
  ]

  const loading =
    campuses.isPending || departments.isPending || programs.isPending || terms.isPending ||
    batches.isPending || sections.isPending || subjectsLoading || fees.isPending || faculty.isPending

  const byKey = Object.fromEntries(steps.map((s) => [s.key, s])) as Record<SetupStepKey, SetupStep>

  return { steps, byKey, loading }
}
