/**
 * Terminology is an archetype preset PLUS optional tenant overrides.
 * An institution admin can rename any label through institution_settings;
 * labels drive display only, never business logic.
 */
import { useInstitutionSettings } from './useApi'

export interface Terminology {
  archetype: string
  department: string
  departments: string
  program: string
  programs: string
  section: string
  sections: string
  term: string
  terms: string
  /** Institution's word for a class/year level (Class, Standard, Year...). */
  class: string
  classes: string
}

type Preset = Omit<Terminology, 'archetype'>

const PRESETS: Record<string, Preset> = {
  k12_school: {
    department: 'Wing', departments: 'Wings',
    program: 'Class / Grade', programs: 'Classes / Grades',
    section: 'Section', sections: 'Sections',
    term: 'Term', terms: 'Terms', class: 'Class', classes: 'Classes',
  },
  coaching_center: {
    department: 'Wing', departments: 'Wings',
    program: 'Batch / Class', programs: 'Batches / Classes',
    section: 'Section', sections: 'Sections',
    term: 'Term', terms: 'Terms', class: 'Stage', classes: 'Stages',
  },
  engineering_college: {
    department: 'Department', departments: 'Departments',
    program: 'Program / Branch', programs: 'Programs / Branches',
    section: 'Section', sections: 'Sections',
    term: 'Semester', terms: 'Semesters', class: 'Year', classes: 'Years',
  },
  university: {
    department: 'Department', departments: 'Departments',
    program: 'Program', programs: 'Programs',
    section: 'Section', sections: 'Sections',
    term: 'Semester', terms: 'Semesters', class: 'Year', classes: 'Years',
  },
}

function pluralize(word: string): string {
  const trimmed = word.trim()
  if (!trimmed) return trimmed
  if (/(?:s|x|ch|sh)$/i.test(trimmed)) return `${trimmed}es`
  if (/[^aeiou]y$/i.test(trimmed)) return `${trimmed.slice(0, -1)}ies`
  return `${trimmed}s`
}

export function useTerminology(): Terminology {
  const { data } = useInstitutionSettings()
  const settings = data?.values
  const value = (key: string): string =>
    typeof settings?.[key] === 'string' ? (settings[key] as string).trim() : ''
  const archetype = value('archetype')
  const preset = PRESETS[archetype] ?? PRESETS.k12_school
  const override = (key: keyof Preset, fallback: string): string => value(`label_${key}`) || fallback

  return {
    archetype: archetype || 'k12_school',
    department: override('department', preset.department),
    departments: value('label_department') ? pluralize(value('label_department')) : preset.departments,
    program: override('program', preset.program),
    programs: value('label_program') ? pluralize(value('label_program')) : preset.programs,
    section: override('section', preset.section),
    sections: value('label_section') ? pluralize(value('label_section')) : preset.sections,
    term: override('term', preset.term),
    terms: value('label_term') ? pluralize(value('label_term')) : preset.terms,
    class: override('class', preset.class),
    classes: value('label_class') ? pluralize(value('label_class')) : preset.classes,
  }
}
