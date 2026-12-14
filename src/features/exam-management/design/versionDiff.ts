/**
 * Academic diff between two paper versions.
 *
 * Versions are cloned rows, so their section/question ids differ across
 * versions. Questions are matched by section title + question number (falling
 * back to their order) — the numbering the editor persists. Rich content is
 * compared as plain text for change detection, but the UI renders the original
 * documents so equations and formatting are preserved.
 */
import type { JSONContent } from '@tiptap/core'
import { docToText } from './paperContent'
import type { PaperDetail, PaperQuestionRecord, PaperSectionRecord } from '../types'

export interface DiffQuestion {
  key: string
  number: string
  sectionTitle: string
  type: string
  marks: number
  text: string
  choiceGroup: string | null
  choiceLabel: string | null
  content: JSONContent
}

export type QuestionChangeField = 'text' | 'marks' | 'type' | 'section' | 'choice'

export interface QuestionChange {
  key: string
  before: DiffQuestion
  after: DiffQuestion
  changes: QuestionChangeField[]
}

export interface SectionChange {
  title: string
  change: 'added' | 'removed' | 'moved'
}

export interface SectionInstructionChange {
  title: string
  before: string
  after: string
}

export interface VersionDiff {
  added: DiffQuestion[]
  removed: DiffQuestion[]
  modified: QuestionChange[]
  marksChanged: QuestionChange[]
  typeChanged: QuestionChange[]
  textChanged: QuestionChange[]
  sectionChanges: SectionChange[]
  sectionInstructionChanges: SectionInstructionChange[]
  choiceChanged: QuestionChange[]
  summary: {
    added: number
    removed: number
    modified: number
    marksChanged: number
    typeChanged: number
    textChanged: number
    sectionChanges: number
    sectionInstructionChanges: number
    choiceChanged: number
  }
}

function sectionTitleMap(sections: PaperSectionRecord[]): Map<string, string> {
  return new Map(sections.map((section) => [section.id, section.title]))
}

function questionKey(question: PaperQuestionRecord, index: number): string {
  // Match on the persisted question number (falling back to order) rather than
  // the section, so a renamed section reads as a section change on the same
  // question instead of a spurious add + remove.
  return question.question_number ?? `#${question.question_order ?? index}`
}

export function collectQuestions(detail: PaperDetail): DiffQuestion[] {
  const titles = sectionTitleMap(detail.sections)
  const seen = new Map<string, number>()
  return detail.questions
    .slice()
    .sort((a, b) => a.question_order - b.question_order)
    .map((question, index) => {
      const base = questionKey(question, index)
      const count = seen.get(base) ?? 0
      seen.set(base, count + 1)
      return {
        key: count === 0 ? base : `${base}#${count}`,
        number: question.question_number ?? String(index + 1),
        sectionTitle: titles.get(question.section_id ?? '') ?? 'No section',
        type: question.question_type,
        marks: Number(question.marks ?? 0),
        text: docToText(question.content_json as unknown as JSONContent).trim(),
        choiceGroup: question.choice_group,
        choiceLabel: question.choice_label,
        content: question.content_json as unknown as JSONContent,
      }
    })
}

function sectionParentTitles(sections: PaperSectionRecord[]): Map<string, string | null> {
  const titles = sectionTitleMap(sections)
  return new Map(
    sections.map((section) => [
      section.title,
      section.parent_section_id ? titles.get(section.parent_section_id) ?? null : null,
    ]),
  )
}

export function diffVersions(before: PaperDetail, after: PaperDetail): VersionDiff {
  const beforeQuestions = collectQuestions(before)
  const afterQuestions = collectQuestions(after)
  const beforeMap = new Map(beforeQuestions.map((question) => [question.key, question]))
  const afterMap = new Map(afterQuestions.map((question) => [question.key, question]))

  const added = afterQuestions.filter((question) => !beforeMap.has(question.key))
  const removed = beforeQuestions.filter((question) => !afterMap.has(question.key))

  const modified: QuestionChange[] = []
  for (const question of afterQuestions) {
    const previous = beforeMap.get(question.key)
    if (!previous) continue
    const changes: QuestionChangeField[] = []
    if (previous.text !== question.text) changes.push('text')
    if (previous.marks !== question.marks) changes.push('marks')
    if (previous.type !== question.type) changes.push('type')
    if (previous.sectionTitle !== question.sectionTitle) changes.push('section')
    if (
      previous.choiceGroup !== question.choiceGroup ||
      previous.choiceLabel !== question.choiceLabel
    ) {
      changes.push('choice')
    }
    if (changes.length > 0) {
      modified.push({ key: question.key, before: previous, after: question, changes })
    }
  }

  const beforeParents = sectionParentTitles(before.sections)
  const afterParents = sectionParentTitles(after.sections)
  const sectionChanges: SectionChange[] = []
  for (const title of afterParents.keys()) {
    if (!beforeParents.has(title)) sectionChanges.push({ title, change: 'added' })
    else if (beforeParents.get(title) !== afterParents.get(title)) {
      sectionChanges.push({ title, change: 'moved' })
    }
  }
  for (const title of beforeParents.keys()) {
    if (!afterParents.has(title)) sectionChanges.push({ title, change: 'removed' })
  }

  // Section instructions live per-version on the section rows (not in the
  // question snapshot), so compare them separately by title to surface edits
  // that do not touch any question.
  const beforeInstructions = new Map(
    before.sections.map((item) => [item.title, (item.instructions ?? '').trim()]),
  )
  const afterInstructions = new Map(
    after.sections.map((item) => [item.title, (item.instructions ?? '').trim()]),
  )
  const sectionInstructionChanges: SectionInstructionChange[] = []
  for (const [title, afterText] of afterInstructions) {
    const beforeText = beforeInstructions.get(title)
    if (beforeText !== undefined && beforeText !== afterText) {
      sectionInstructionChanges.push({ title, before: beforeText, after: afterText })
    }
  }

  const marksChanged = modified.filter((item) => item.changes.includes('marks'))
  const typeChanged = modified.filter((item) => item.changes.includes('type'))
  const textChanged = modified.filter((item) => item.changes.includes('text'))
  const choiceChanged = modified.filter((item) => item.changes.includes('choice'))

  return {
    added,
    removed,
    modified,
    marksChanged,
    typeChanged,
    textChanged,
    sectionChanges,
    sectionInstructionChanges,
    choiceChanged,
    summary: {
      added: added.length,
      removed: removed.length,
      modified: modified.length,
      marksChanged: marksChanged.length,
      typeChanged: typeChanged.length,
      textChanged: textChanged.length,
      sectionChanges: sectionChanges.length,
      sectionInstructionChanges: sectionInstructionChanges.length,
      choiceChanged: choiceChanged.length,
    },
  }
}