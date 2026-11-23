/**
 * Human-facing grouping for the commercial catalog and client surfaces.
 *
 * Presentation metadata only. Module/client/function codes, switch logic and
 * backend gates are untouched. Every known code belongs to exactly one group;
 * unknown codes fall into "Other" so a new catalog entry can never disappear
 * from the console just because nobody updated this file.
 */

export interface CatalogGroup {
  id: string
  label: string
  description?: string
  codes: readonly string[]
}

export const MODULE_GROUPS: readonly CatalogGroup[] = [
  {
    id: 'foundation',
    label: 'Foundation & Administration',
    description: 'Core academic graph and the operator console',
    codes: ['admin_console', 'attendance_core'],
  },
  {
    id: 'academics',
    label: 'Academics',
    description: 'Admissions, curriculum and examinations',
    codes: ['admissions', 'syllabus', 'examinations'],
  },
  {
    id: 'finance',
    label: 'Accounts & Finance',
    description: 'Fee catalogue, collection, refunds and ledger',
    codes: ['fees'],
  },
  {
    id: 'people',
    label: 'People & Workflow',
    description: 'Leave requests and approvals',
    codes: ['leaves'],
  },
  {
    id: 'communication',
    label: 'Communication',
    description: 'Parent and faculty notifications',
    codes: ['notifications'],
  },
  {
    id: 'classroom',
    label: 'Classroom & Displays',
    description: 'Room boards and pushed media',
    codes: ['smartboard', 'media_push'],
  },
  {
    id: 'apps',
    label: 'Student & Parent Apps',
    description: 'Phone surfaces issued to families',
    codes: ['student_app'],
  },
  {
    id: 'operations',
    label: 'Operations & Logistics',
    description: 'Transport, perimeter and shared resources',
    codes: ['transport', 'campus_perimeter', 'resources'],
  },
]

export const CLIENT_GROUPS: readonly CatalogGroup[] = [
  {
    id: 'web',
    label: 'Web consoles',
    description: 'Browser surfaces',
    codes: ['admin_web', 'public_web'],
  },
  {
    id: 'mobile',
    label: 'Mobile applications',
    description: 'Phone apps for staff, students, parents and field staff',
    codes: ['faculty_mobile', 'student_mobile', 'parent_mobile', 'watchman_mobile'],
  },
  {
    id: 'classroom',
    label: 'Classroom devices',
    description: 'In-room displays',
    codes: ['smartboard'],
  },
  {
    id: 'fleet',
    label: 'Fleet & field devices',
    description: 'Vehicle units',
    codes: ['bus_unit'],
  },
]

export interface ItemGroup<T> {
  id: string
  label: string
  description?: string
  items: T[]
}

/** Put items into their declared groups, preserving group and item order. */
export function groupBy<T>(
  items: readonly T[],
  codeOf: (item: T) => string,
  groups: readonly CatalogGroup[],
): Array<ItemGroup<T>> {
  const claimed = new Set<string>()
  const result: Array<ItemGroup<T>> = groups
    .map((group) => ({
      id: group.id,
      label: group.label,
      description: group.description,
      items: items.filter((item) => {
        const code = codeOf(item)
        if (group.codes.includes(code)) {
          claimed.add(code)
          return true
        }
        return false
      }),
    }))
    .filter((group) => group.items.length > 0)

  const leftovers = items.filter((item) => !claimed.has(codeOf(item)))
  if (leftovers.length) {
    result.push({ id: 'other', label: 'Other', items: leftovers })
  }
  return result
}
