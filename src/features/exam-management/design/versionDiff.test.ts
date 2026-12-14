import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { diffVersions } from './versionDiff'
import type { PaperDetail, PaperQuestionRecord, PaperSectionRecord } from '../types'

function doc(text: string): JSONContent {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
}

function section(
  id: string,
  title: string,
  parent: string | null = null,
  instructions: string | null = null,
): PaperSectionRecord {
  return {
    id,
    paper_version_id: 'v',
    parent_section_id: parent,
    section_order: 0,
    title,
    instructions,
    marks_total: null,
  }
}

function question(
  id: string,
  sectionId: string,
  number: string,
  text: string,
  marks: number,
  type: PaperQuestionRecord['question_type'] = 'descriptive',
): PaperQuestionRecord {
  return {
    id,
    paper_version_id: 'v',
    section_id: sectionId,
    question_order: Number(number) || 0,
    question_number: number,
    question_type: type,
    content_json: doc(text) as unknown as Record<string, unknown>,
    prompt_text: text,
    options_json: null,
    answer_json: null,
    marks,
    difficulty: null,
    choice_group: null,
    choice_label: null,
    syllabus_unit_id: null,
    course_outcome_id: null,
  }
}

function detail(sections: PaperSectionRecord[], questions: PaperQuestionRecord[]): PaperDetail {
  return { sections, questions } as unknown as PaperDetail
}

describe('version diff', () => {
  it('detects added and removed questions', () => {
    const before = detail([section('s1', 'Section A')], [question('q1', 's1', '1', 'One', 2)])
    const after = detail(
      [section('s2', 'Section A')],
      [question('q2', 's2', '1', 'One', 2), question('q3', 's2', '2', 'Two', 3)],
    )
    const diff = diffVersions(before, after)
    expect(diff.summary.added).toBe(1)
    expect(diff.summary.removed).toBe(0)
    expect(diff.added[0].number).toBe('2')
  })

  it('detects text, marks and type changes', () => {
    const before = detail(
      [section('s1', 'Section A')],
      [question('q1', 's1', '1', 'One', 2, 'descriptive')],
    )
    const after = detail(
      [section('s2', 'Section A')],
      [question('q2', 's2', '1', 'One revised', 5, 'long_answer')],
    )
    const diff = diffVersions(before, after)
    expect(diff.summary.modified).toBe(1)
    expect(diff.summary.textChanged).toBe(1)
    expect(diff.summary.marksChanged).toBe(1)
    expect(diff.summary.typeChanged).toBe(1)
    expect(diff.modified[0].changes).toEqual(
      expect.arrayContaining(['text', 'marks', 'type']),
    )
  })

  it('detects section structure changes', () => {
    const before = detail([section('s1', 'Section A'), section('s2', 'Section B')], [])
    const after = detail(
      [section('s3', 'Section A'), section('s4', 'Section C'), section('s5', 'Section B', 's3')],
      [],
    )
    const diff = diffVersions(before, after)
    expect(diff.sectionChanges).toEqual(
      expect.arrayContaining([
        { title: 'Section B', change: 'moved' },
        { title: 'Section C', change: 'added' },
      ]),
    )
  })

  it('detects section instruction changes without question changes', () => {
    const before = detail(
      [section('s1', 'Section A', null, null)],
      [question('q1', 's1', '1', 'One', 2)],
    )
    const after = detail(
      [section('s2', 'Section A', null, 'Name each data structure explicitly.')],
      [question('q2', 's2', '1', 'One', 2)],
    )
    const diff = diffVersions(before, after)
    expect(diff.summary.modified).toBe(0)
    expect(diff.sectionInstructionChanges).toEqual([
      {
        title: 'Section A',
        before: '',
        after: 'Name each data structure explicitly.',
      },
    ])
    expect(diff.summary.sectionInstructionChanges).toBe(1)
  })
})