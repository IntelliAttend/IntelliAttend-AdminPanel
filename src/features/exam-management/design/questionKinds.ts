/**
 * Pure question-kind lookups shared by the editor, preview and serialiser.
 *
 * This module deliberately has no dependency on `paperContent.ts` so the two
 * can import each other's types without a runtime cycle. The catalogue data
 * lives in `questionTypes.catalog.ts`; factories live in `questionTypes.ts`.
 */
import type { PaperQuestionTypeApi } from '../types'
import {
  EDUCATION_LEVEL_ORDER,
  QUESTION_CATEGORY_ORDER,
  QUESTION_TYPE_CATALOGUE,
  type EducationLevel,
  type QuestionCategory,
  type QuestionFeatures,
  type QuestionTypeCatalogueEntry,
} from './questionTypes.catalog'

/** Every authorable question kind. Keep in sync with the catalogue. */
export type QuestionKindId =
  | 'mcq_single'
  | 'mcq_multi'
  | 'true_false'
  | 'assertion_reason'
  | 'one_word'
  | 'fill_blanks'
  | 'matching'
  | 'sequencing'
  | 'odd_one_out'
  | 'picture_identification'
  | 'picture_matching'
  | 'picture_grid'
  | 'label_diagram'
  | 'short_answer'
  | 'descriptive'
  | 'long_answer'
  | 'numerical'
  | 'practical'
  // Phase C
  | 'trace_write'
  | 'colour_draw'
  | 'count_and_write'
  | 'pattern_completion'
  | 'essay'
  | 'letter_writing'
  | 'story_writing'
  | 'derivation'
  | 'graph_work'
  | 'data_interpretation'
  | 'table_completion'
  | 'technical_diagram'
  | 'formula_based'
  | 'code_output'
  | 'sql_query'
  | 'comprehension'
  | 'case_study'
  | 'source_based'
  | 'data_case'
  | 'observation'
  | 'project'
  | 'viva'

export const DEFAULT_QUESTION_KIND: QuestionKindId = 'descriptive'

/** Values written by Phase A (and earlier) that are no longer registry ids. */
export const LEGACY_KIND_MAP: Record<string, QuestionKindId> = {
  mcq: 'mcq_single',
}

const CATALOGUE_BY_ID = new Map<string, QuestionTypeCatalogueEntry>(
  QUESTION_TYPE_CATALOGUE.map((entry) => [entry.id, entry]),
)

export const QUESTION_KIND_IDS: QuestionKindId[] = QUESTION_TYPE_CATALOGUE.map(
  (entry) => entry.id as QuestionKindId,
)

export const QUESTION_KIND_OPTIONS: {
  value: QuestionKindId
  label: string
  api: PaperQuestionTypeApi
  category: QuestionCategory
}[] = QUESTION_TYPE_CATALOGUE.map((entry) => ({
  value: entry.id as QuestionKindId,
  label: entry.label,
  api: entry.apiType,
  category: entry.category,
}))

export function isQuestionKind(value: unknown): value is QuestionKindId {
  return typeof value === 'string' && CATALOGUE_BY_ID.has(value)
}

export function questionDef(kind: string | null | undefined): QuestionTypeCatalogueEntry {
  if (kind) {
    const direct = CATALOGUE_BY_ID.get(kind)
    if (direct) return direct
    const legacy = LEGACY_KIND_MAP[kind]
    if (legacy) return CATALOGUE_BY_ID.get(legacy) ?? fallbackDef()
  }
  return CATALOGUE_BY_ID.get(DEFAULT_QUESTION_KIND) ?? fallbackDef()
}

function fallbackDef(): QuestionTypeCatalogueEntry {
  return {
    id: DEFAULT_QUESTION_KIND,
    label: 'Descriptive answer',
    description: 'A written answer.',
    category: 'descriptive',
    levels: [...EDUCATION_LEVEL_ORDER],
    apiType: 'descriptive',
    defaultMarks: 5,
    keywords: [],
    node: null,
    features: {},
  }
}

/** Normalise a stored `_ia.kind`, or derive one from the legacy API fields. */
export function normaliseKind(
  rawKind: unknown,
  apiType?: string | null,
  format?: string | null,
): QuestionKindId {
  if (typeof rawKind === 'string' && rawKind) {
    if (isQuestionKind(rawKind)) return rawKind
    const legacy = LEGACY_KIND_MAP[rawKind]
    if (legacy) return legacy
  }
  return deriveKindFromApi(apiType, format)
}

/** The pre-registry mapping from `question_type` (+ `_ia.format`). */
export function deriveKindFromApi(
  apiType?: string | null,
  format?: string | null,
): QuestionKindId {
  if (format === 'practical') return 'practical'
  switch (apiType) {
    case 'mcq':
      return 'mcq_single'
    case 'numerical':
      return 'numerical'
    case 'short_answer':
      return 'short_answer'
    case 'long_answer':
      return 'long_answer'
    case 'descriptive':
    default:
      return 'descriptive'
  }
}

export function apiTypeForKind(kind: string | null | undefined): PaperQuestionTypeApi {
  return questionDef(kind).apiType
}

export function defaultMarksForKind(kind: string | null | undefined): number {
  return questionDef(kind).defaultMarks
}

export function kindLabel(kind: string | null | undefined): string {
  return questionDef(kind).label
}

export function kindFeatures(kind: string | null | undefined): QuestionFeatures {
  return questionDef(kind).features
}

export function kindHasOptions(kind: string | null | undefined): boolean {
  return Boolean(questionDef(kind).features.options)
}

export function optionsMode(
  kind: string | null | undefined,
): QuestionFeatures['options'] | undefined {
  return questionDef(kind).features.options
}

export function kindHasFeature(
  kind: string | null | undefined,
  feature: keyof QuestionFeatures,
): boolean {
  return Boolean(questionDef(kind).features[feature])
}

export function kindsForCategory(category: QuestionCategory | 'all'): QuestionTypeCatalogueEntry[] {
  if (category === 'all') return [...QUESTION_TYPE_CATALOGUE]
  return QUESTION_TYPE_CATALOGUE.filter((entry) => entry.category === category)
}

export function kindsForLevel(level: EducationLevel | 'all'): QuestionTypeCatalogueEntry[] {
  if (level === 'all') return [...QUESTION_TYPE_CATALOGUE]
  return QUESTION_TYPE_CATALOGUE.filter((entry) => entry.levels.includes(level))
}

export interface PaletteSearchOptions {
  query?: string
  category?: QuestionCategory | 'all'
  level?: EducationLevel | 'all'
  hidden?: readonly string[]
}

/** Search label, id, description and keywords; filters category/level/hidden. */
export function searchQuestionTypes({
  query = '',
  category = 'all',
  level = 'all',
  hidden = [],
}: PaletteSearchOptions = {}): QuestionTypeCatalogueEntry[] {
  const hiddenSet = new Set(hidden)
  const needle = query.trim().toLowerCase()
  return QUESTION_TYPE_CATALOGUE.filter((entry) => {
    if (hiddenSet.has(entry.id)) return false
    if (category !== 'all' && entry.category !== category) return false
    if (level !== 'all' && !entry.levels.includes(level)) return false
    if (!needle) return true
    const haystack = [
      entry.id,
      entry.label,
      entry.description,
      entry.category,
      ...entry.keywords,
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(needle)
  })
}

export { EDUCATION_LEVEL_ORDER, QUESTION_CATEGORY_ORDER }
export type { EducationLevel, QuestionCategory, QuestionFeatures, QuestionTypeCatalogueEntry }