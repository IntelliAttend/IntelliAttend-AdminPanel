import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { createDefaultDesign } from './designSchema'
import {
  combinedMarksLabel,
  createQuestion,
  createSection,
  hydratePaper,
  listEffectiveMarks,
  normaliseMarksCount,
  numberQuestions,
  paginatePaper,
  paperMarks,
  parseSectionMarksFormula,
  sectionMarks,
  sectionMarksEquation,
  sectionMarksProduct,
  submissionBlockers,
  toDraftPayload,
  validatePaper,
  type PaperSectionDraft,
} from './paperContent'
import { createQuestionForKind } from './questionTypes'

function textDoc(text: string) {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
}

function sectionWith(...questions: ReturnType<typeof createQuestion>[]): PaperSectionDraft {
  return createSection(0, { questions })
}

describe('automatic numbering', () => {
  it('numbers continuously across sections', () => {
    const a = sectionWith(
      createQuestion({ clientId: 'a1' }),
      createQuestion({ clientId: 'a2' }),
    )
    const b = createSection(1, {
      questions: [createQuestion({ clientId: 'b1' })],
    })
    const numbers = numberQuestions([a, b])
    expect(numbers.get('a1')).toBe('1')
    expect(numbers.get('a2')).toBe('2')
    expect(numbers.get('b1')).toBe('3')
  })

  it('gives internal-choice alternatives one shared number', () => {
    const section = sectionWith(
      createQuestion({ clientId: 'q1' }),
      createQuestion({ clientId: 'q2', choiceGroup: 'g1' }),
      createQuestion({ clientId: 'q3', choiceGroup: 'g1' }),
      createQuestion({ clientId: 'q4' }),
    )
    const numbers = numberQuestions([section])
    expect([...numbers.values()]).toEqual(['1', '2', '2', '3'])
  })

  it('numbers subquestions as 2(a), 2(b)', () => {
    const childA = createQuestion({ clientId: 'c1' })
    const childB = createQuestion({ clientId: 'c2' })
    const parent = createQuestion({ clientId: 'p1', children: [childA, childB] })
    const numbers = numberQuestions([sectionWith(createQuestion({ clientId: 'q1' }), parent)])
    expect(numbers.get('p1')).toBe('2')
    expect(numbers.get('c1')).toBe('2(a)')
    expect(numbers.get('c2')).toBe('2(b)')
  })

  it('gives subquestion alternatives distinct letters (A, B)', () => {
    const a = createQuestion({ clientId: 'a', choiceGroup: 'g1' })
    const alt = createQuestion({ clientId: 'alt', choiceGroup: 'g1' })
    const c = createQuestion({ clientId: 'c' })
    const parent = createQuestion({ clientId: 'p', children: [a, alt, c] })
    const numbers = numberQuestions([sectionWith(parent)])
    expect(numbers.get('a')).toBe('1(a)')
    expect(numbers.get('alt')).toBe('1(b)')
    expect(numbers.get('c')).toBe('1(c)')
  })

  it('renumbers after a question is removed', () => {
    const section = sectionWith(
      createQuestion({ clientId: 'q1' }),
      createQuestion({ clientId: 'q2' }),
      createQuestion({ clientId: 'q3' }),
    )
    section.questions.splice(1, 1)
    const numbers = numberQuestions([section])
    expect(numbers.get('q3')).toBe('2')
  })
})

describe('marks calculation', () => {
  it('counts an internal choice once, using the larger alternative', () => {
    const section = sectionWith(
      createQuestion({ clientId: 'q1', marks: 5 }),
      createQuestion({ clientId: 'q2', marks: 4, choiceGroup: 'g1' }),
      createQuestion({ clientId: 'q3', marks: 7, choiceGroup: 'g1' }),
    )
    expect(listEffectiveMarks(section.questions)).toBe(12)
  })

  it('sums subquestions instead of the parent marks', () => {
    const parent = createQuestion({
      clientId: 'p',
      marks: 99,
      children: [
        createQuestion({ clientId: 'c1', marks: 3 }),
        createQuestion({ clientId: 'c2', marks: 4 }),
      ],
    })
    expect(listEffectiveMarks([parent])).toBe(7)
  })

  it('rolls subsection marks into the paper total', () => {
    const parent = createSection(0, {
      questions: [createQuestion({ marks: 5 })],
    })
    parent.subsections.push(
      createSection(1, { questions: [createQuestion({ marks: 3 })] }),
    )
    expect(paperMarks([parent])).toMatchObject({
      total: 8,
      sectionCount: 2,
      questionCount: 2,
    })
  })
})

describe('validation', () => {
  it('warns when the total does not match the examination maximum', () => {
    const issues = validatePaper(
      [sectionWith(createQuestion({ content: textDoc('Q'), marks: 8 }))],
      10,
    )
    expect(issues.find((issue) => issue.id === 'marks-mismatch')?.level).toBe('warning')
  })

  it('errors when marks exceed the maximum', () => {
    const issues = validatePaper(
      [sectionWith(createQuestion({ content: textDoc('Q'), marks: 12 }))],
      10,
    )
    expect(issues.find((issue) => issue.id === 'marks-exceeded')?.level).toBe('error')
  })

  it('warns on empty content, short MCQ option lists and single choices', () => {
    const issues = validatePaper(
      [
        sectionWith(
          createQuestion({ clientId: 'e', content: { type: 'doc', content: [] }, marks: 1 }),
          createQuestion({ clientId: 'm', kind: 'mcq_single', content: textDoc('Pick'), marks: 1, options: [] }),
          createQuestion({ clientId: 'g', content: textDoc('OR'), marks: 1, choiceGroup: 'lonely' }),
        ),
      ],
      null,
    )
    const ids = issues.map((issue) => issue.id)
    expect(ids).toContain('empty-e')
    expect(ids).toContain('mcq-options-m')
    expect(ids).toContain('choice-single-lonely')
    expect(issues.every((issue) => issue.level === 'warning')).toBe(true)
  })
})

describe('draft serialisation', () => {
  it('flattens children with client metadata and derived numbers', () => {
    const child = createQuestion({ clientId: 'child', marks: 3, content: textDoc('part a') })
    const parent = createQuestion({
      clientId: 'parent',
      content: textDoc('Read the passage'),
      marks: 9,
      children: [child],
    })
    const section = sectionWith(parent)
    const payload = toDraftPayload([section])

    expect(payload.sections).toHaveLength(1)
    expect(payload.sections[0].marks_total).toBe(3)
    const parentOut = payload.questions.find((q) => q.content_json._ia?.client_ref === 'parent')
    const childOut = payload.questions.find((q) => q.content_json._ia?.client_ref === 'child')
    expect(parentOut?.marks).toBe(0)
    expect(parentOut?.question_number).toBe('1')
    expect(childOut?.question_number).toBe('1(a)')
    expect(childOut?.content_json._ia?.parent_ref).toBe('parent')
    expect(childOut?.marks).toBe(3)
  })

  it('round-trips the nested model through hydrate', () => {
    const section = createSection(0, {
      clientId: 'sec-1',
      title: 'Section A',
      questions: [
        createQuestion({
          clientId: 'q1',
          content: textDoc('First'),
          marks: 2,
          children: [createQuestion({ clientId: 'q1a', content: textDoc('Part'), marks: 1 })],
        }),
        createQuestion({ clientId: 'q2', content: textDoc('Second'), marks: 5 }),
      ],
    })
    const payload = toDraftPayload([section])
    const records = payload.questions.map((q, index) => ({
      id: `row-${index}`,
      paper_version_id: 'v',
      section_id: 'sec-1',
      question_order: q.question_order,
      question_number: q.question_number ?? null,
      question_type: q.question_type,
      content_json: q.content_json,
      prompt_text: q.prompt_text ?? null,
      options_json: q.options_json ?? null,
      answer_json: null,
      marks: q.marks,
      difficulty: q.difficulty ?? null,
      choice_group: q.choice_group ?? null,
      choice_label: q.choice_label ?? null,
      syllabus_unit_id: null,
      course_outcome_id: null,
    }))
    const hydrated = hydratePaper({
      sections: [
        {
          id: 'sec-1',
          paper_version_id: 'v',
          parent_section_id: null,
          section_order: 0,
          title: 'Section A',
          instructions: null,
          marks_total: 8,
        },
      ],
      questions: records,
    })
    expect(hydrated).toHaveLength(1)
    expect(hydrated[0].questions).toHaveLength(2)
    expect(hydrated[0].questions[0].children).toHaveLength(1)
    expect(hydrated[0].questions[0].children[0].marks).toBe(1)
    expect(numberQuestions(hydrated).get('q1a')).toBe('1(a)')
    // The parent carries no marks of its own; subquestions total 1 + 5.
    expect(paperMarks(hydrated).total).toBe(6)
  })
})

describe('preview pagination', () => {
  it('prepends paper instructions to the first page', () => {
    const pages = paginatePaper([], createDefaultDesign(), 'Answer all questions.')
    expect(pages[0][0]).toMatchObject({ kind: 'instructions', text: 'Answer all questions.' })
  })

  it('spreads long content across pages', () => {
    const design = createDefaultDesign()
    const long = 'word '.repeat(900)
    const sections = [
      sectionWith(
        createQuestion({ content: textDoc(long), marks: 5 }),
        createQuestion({ content: textDoc(long), marks: 5 }),
      ),
    ]
    const pages = paginatePaper(sections, design)
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.flat().filter((block) => block.kind === 'question')).toHaveLength(2)
  })
})

describe('submission blockers', () => {
  it('blocks a paper with no sections', () => {
    const ids = submissionBlockers([], 10).map((issue) => issue.id)
    expect(ids).toContain('no-sections')
  })

  it('blocks empty questions, missing marks and a total mismatch', () => {
    const section = sectionWith(
      createQuestion({ clientId: 'q1', content: { type: 'doc' }, marks: 0 }),
    )
    const ids = submissionBlockers([section], 10).map((issue) => issue.id)
    expect(ids).toContain('empty-q1')
    expect(ids).toContain('marks-q1')
    expect(ids).toContain('marks-mismatch')
  })

  it('passes a complete paper whose total matches the maximum', () => {
    const section = sectionWith(
      createQuestion({ clientId: 'q1', content: textDoc('Solve it'), marks: 10 }),
    )
    expect(submissionBlockers([section], 10)).toHaveLength(0)
  })

  it('blocks an internal choice with only one alternative', () => {
    const section = sectionWith(
      createQuestion({
        clientId: 'q1',
        content: textDoc('Option A'),
        marks: 5,
        choiceGroup: 'g1',
      }),
    )
    const ids = submissionBlockers([section], 5).map((issue) => issue.id)
    expect(ids).toContain('choice-single-g1')
  })
})

describe('draft serialisation contracts', () => {
  it('carries section metadata and omits it for legacy sections', () => {
    const section = createSection(0, {
      clientId: 's1',
      metadata: {
        attempt: { enabled: true, answer_count: 5, total_count: 7 },
        marks: { total: 25, formula: '5x5=25' },
      },
      questions: [createQuestion({ clientId: 'q1', content: textDoc('Q1') })],
    })
    const legacy = createSection(1, {
      clientId: 's2',
      questions: [createQuestion({ clientId: 'q2', content: textDoc('Q2') })],
    })

    const payload = toDraftPayload([section, legacy])
    expect(payload.sections[0].metadata_json).toEqual({
      attempt: { enabled: true, answer_count: 5, total_count: 7 },
      marks: { total: 25, formula: '5x5=25' },
    })
    expect(payload.sections[1].metadata_json).toEqual({})
  })

  it('merges existing _ia keys and strips iaImage runtime URLs', () => {
    const contentWithIa = {
      ...textDoc('Q1'),
      _ia: { kind: 'practical', future_key: 'kept' },
    } as JSONContent
    const question = createQuestion({
      clientId: 'q1',
      content: {
        ...contentWithIa,
        content: [
          ...(contentWithIa.content ?? []),
          {
            type: 'iaImage',
            attrs: { artifact_id: 'a1', src: 'https://example.test/x?token=y', alt: 'x' },
          },
        ],
      } as JSONContent,
    })

    const payload = toDraftPayload([createSection(0, { questions: [question] })])
    const stored = payload.questions[0].content_json as {
      _ia: Record<string, unknown>
      content: { attrs?: { src?: string; artifact_id?: string } }[]
    }
    expect(stored._ia.client_ref).toBe('q1')
    expect(stored._ia.future_key).toBe('kept')
    expect(stored._ia.kind).toBe('descriptive')
    const image = stored.content.at(-1)
    expect(image?.attrs?.artifact_id).toBe('a1')
    expect(image?.attrs?.src).toBeUndefined()
  })
})

describe('registry-aware draft serialisation and hydration', () => {
  it('codes a fill-in-the-blanks question as short_answer with its registry kind', () => {
    const question = createQuestionForKind('fill_blanks', { clientId: 'q1', marks: 1 })
    const payload = toDraftPayload([createSection(0, { clientId: 's1', questions: [question] })])
    const stored = payload.questions[0]
    expect(stored.question_type).toBe('short_answer')
    expect((stored.content_json as { _ia?: { kind?: string } })._ia?.kind).toBe('fill_blanks')
  })

  it('sends options for registry kinds that own them', () => {
    const question = createQuestionForKind('true_false', { clientId: 'q1' })
    const payload = toDraftPayload([createSection(0, { questions: [question] })])
    expect(payload.questions[0].options_json).toHaveLength(2)
    expect(payload.questions[0].question_type).toBe('mcq')
  })

  it('does not send options for descriptive kinds', () => {
    const question = createQuestion({ clientId: 'q1', kind: 'descriptive', content: textDoc('Explain.') })
    const payload = toDraftPayload([createSection(0, { questions: [question] })])
    expect(payload.questions[0].options_json).toBeNull()
  })

  it('hydrates a legacy mcq kind to the registry id', () => {
    const sections = hydratePaper({
      sections: [
        {
          id: 's1',
          paper_version_id: 'v1',
          parent_section_id: null,
          section_order: 0,
          title: 'Section A',
          instructions: null,
          marks_total: 1,
          metadata_json: {},
        },
      ],
      questions: [
        {
          id: 'q1',
          paper_version_id: 'v1',
          section_id: 's1',
          question_order: 0,
          question_number: '1',
          question_type: 'mcq',
          content_json: { type: 'doc', content: [], _ia: { kind: 'mcq', client_ref: 'q1' } },
          prompt_text: 'Pick',
          options_json: [{ id: 'o1', text: 'A', is_correct: true }],
          answer_json: null,
          marks: 1,
          difficulty: null,
          choice_group: null,
          choice_label: null,
          syllabus_unit_id: null,
          course_outcome_id: null,
        },
      ],
    } as never)
    expect(sections[0].questions[0].kind).toBe('mcq_single')
    expect(sections[0].questions[0].options[0].text).toBe('A')
  })
})

describe('mixed question types in one paper', () => {
  it('serialises objective, picture and descriptive questions side by side', () => {
    const section = createSection(0, {
      clientId: 's1',
      questions: [
        createQuestionForKind('mcq_single', { clientId: 'q1' }),
        createQuestionForKind('fill_blanks', { clientId: 'q2' }),
        createQuestionForKind('picture_identification', { clientId: 'q3' }),
        createQuestionForKind('matching', { clientId: 'q4' }),
        createQuestion({ clientId: 'q5', kind: 'descriptive', content: textDoc('Explain.') }),
      ],
    })
    const payload = toDraftPayload([section])
    expect(payload.questions.map((question) => question.question_type)).toEqual([
      'mcq',
      'short_answer',
      'mcq',
      'descriptive',
      'descriptive',
    ])
    expect(payload.questions.map((question) => (question.content_json as { _ia?: { kind?: string } })._ia?.kind)).toEqual([
      'mcq_single',
      'fill_blanks',
      'picture_identification',
      'matching',
      'descriptive',
    ])
  })

  it('warns about structurally incomplete registry questions', () => {
    const incomplete = createQuestionForKind('matching', { clientId: 'q1' })
    incomplete.content = textDoc('No matching node here.')
    const issues = validatePaper([createSection(0, { questions: [incomplete] })], null).map(
      (issue) => issue.id,
    )
    expect(issues).toContain('matching-q1')

    const blanks = createQuestionForKind('fill_blanks', { clientId: 'q2' })
    blanks.content = textDoc('No blank here.')
    const blankIssues = submissionBlockers(
      [createSection(0, { questions: [blanks] })],
      null,
    ).map((issue) => issue.id)
    expect(blankIssues).toContain('blanks-q2')
  })
})

describe('forced page breaks in the preview', () => {
  it('splits a question at an iaPageBreak into two pages', () => {
    const question = createQuestion({
      clientId: 'q1',
      content: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Before the break' }] },
          { type: 'iaPageBreak', attrs: {} },
          { type: 'paragraph', content: [{ type: 'text', text: 'After the break' }] },
        ],
      },
    })
    const pages = paginatePaper([createSection(0, { questions: [question] })], createDefaultDesign())
    expect(pages.length).toBeGreaterThanOrEqual(2)
    const allBlocks = pages.flat().filter((block) => block.kind === 'question')
    expect(allBlocks).toHaveLength(2)
    // Only the first segment keeps the question number.
    expect(allBlocks[0].number).toBe('1')
    expect(allBlocks[1].number).toBe('')
  })

  it('keeps a question without a break on one page', () => {
    const question = createQuestion({ clientId: 'q1', content: textDoc('No break here.') })
    const pages = paginatePaper([createSection(0, { questions: [question] })], createDefaultDesign())
    expect(pages.flat().filter((block) => block.kind === 'question')).toHaveLength(1)
  })
})

describe('Phase D marks and attempt policies', () => {
  const q = (marks: number, clientId: string) => createQuestion({ clientId, marks, content: textDoc(clientId) })

  it('awards answer_count × uniform marks for an attempt section', () => {
    const section = createSection(0, {
      metadata: { attempt: { enabled: true, answer_count: 2, total_count: 3 } },
      questions: [q(5, 'a'), q(5, 'b'), q(5, 'c')],
    })
    expect(sectionMarks(section)).toBe(10)
    expect(paperMarks([section]).total).toBe(10)
  })

  it('honours an explicit awarded total', () => {
    const section = createSection(0, {
      metadata: { attempt: { enabled: true, answer_count: 2, total_count: 3, marks_awarded: 12 } },
      questions: [q(5, 'a'), q(5, 'b'), q(5, 'c')],
    })
    expect(sectionMarks(section)).toBe(12)
  })

  it('falls back to the printed total for a non-uniform attempt section', () => {
    const section = createSection(0, {
      clientId: 's1',
      metadata: { attempt: { enabled: true, answer_count: 2, total_count: 3 } },
      questions: [q(5, 'a'), q(3, 'b'), q(3, 'c')],
    })
    expect(sectionMarks(section)).toBe(11)
    const ids = validatePaper([section], null).map((issue) => issue.id)
    expect(ids).toContain('attempt-nonuniform-s1')
  })

  it('blocks an attempt policy that exceeds the printed questions', () => {
    const section = createSection(0, {
      clientId: 's1',
      metadata: { attempt: { enabled: true, answer_count: 3, total_count: 3 } },
      questions: [q(5, 'a'), q(5, 'b')],
    })
    const blockers = submissionBlockers([section], null).map((issue) => issue.id)
    expect(blockers).toContain('attempt-impossible-s1')
  })

  it('formats combined marks from children', () => {
    const parent = createQuestion({
      clientId: 'p',
      content: textDoc('Passage'),
      marksMode: 'children_list',
      children: [createQuestion({ clientId: 'c1', marks: 5 }), createQuestion({ clientId: 'c2', marks: 5 })],
    })
    expect(combinedMarksLabel(parent)).toBe('[5+5]')
    expect(combinedMarksLabel({ ...parent, marksMode: 'children_sum' })).toBe('[10]')
    expect(combinedMarksLabel({ ...parent, marksMode: 'own', marks: 10 })).toBe('10')
    expect(combinedMarksLabel({ ...parent, marksMode: 'none' })).toBe('')
    expect(combinedMarksLabel(createQuestion({ marks: 4 }))).toBe('4')
  })

  it('serialises and hydrates the marks display mode', () => {
    const parent = createQuestion({
      clientId: 'p',
      content: textDoc('Passage'),
      marksMode: 'children_list',
      children: [createQuestion({ clientId: 'c1', marks: 5 }), createQuestion({ clientId: 'c2', marks: 5 })],
    })
    const payload = toDraftPayload([createSection(0, { questions: [parent] })])
    const parentRecord = payload.questions.find((question) => (question.content_json as { _ia?: { client_ref?: string } })._ia?.client_ref === 'p')
    expect((parentRecord?.content_json as { _ia?: { marks_mode?: string } })._ia?.marks_mode).toBe('children_list')
  })

  it('carries section marks and attempt labels into the preview blocks', () => {
    const section = createSection(0, {
      metadata: {
        marks: { display: true, formula: '5 × 4 = 20', alignment: 'center' },
        attempt: { enabled: true, answer_count: 4, total_count: 4 },
      },
      questions: [q(5, 'a'), q(5, 'b'), q(5, 'c'), q(5, 'd')],
    })
    const pages = paginatePaper([section], createDefaultDesign())
    const sectionBlock = pages.flat().find((block) => block.kind === 'section')
    expect(sectionBlock?.sectionMarksText).toBe('5 × 4 = 20')
    expect(sectionBlock?.sectionMarksAlign).toBe('center')
    expect(sectionBlock?.attemptLabel).toBe('Answer any 4 of the following')
  })
})

describe('automatic section marks calculation', () => {
  it('normalises typed values and rejects blanks, negatives and non-numbers', () => {
    expect(normaliseMarksCount('5')).toBe(5)
    expect(normaliseMarksCount(7)).toBe(7)
    expect(normaliseMarksCount(' 12 ')).toBe(12)
    expect(normaliseMarksCount('5.9')).toBe(5)
    expect(normaliseMarksCount('')).toBeUndefined()
    expect(normaliseMarksCount('   ')).toBeUndefined()
    expect(normaliseMarksCount(undefined)).toBeUndefined()
    expect(normaliseMarksCount(null)).toBeUndefined()
    expect(normaliseMarksCount('abc')).toBeUndefined()
    expect(normaliseMarksCount('-2')).toBeUndefined()
    expect(normaliseMarksCount(NaN)).toBeUndefined()
  })

  it('multiplies marks per question by the number of questions', () => {
    expect(sectionMarksProduct(5, 4)).toBe(20)
    expect(sectionMarksProduct('5', '4')).toBe(20)
    expect(sectionMarksProduct(0, 9)).toBe(0)
  })

  it('produces no total until both factors are valid', () => {
    expect(sectionMarksProduct(5, undefined)).toBeUndefined()
    expect(sectionMarksProduct(undefined, 4)).toBeUndefined()
    expect(sectionMarksProduct(undefined, undefined)).toBeUndefined()
    expect(sectionMarksProduct('abc', 4)).toBeUndefined()
  })

  it('formats the printed equation only when complete', () => {
    expect(sectionMarksEquation(5, 4)).toBe('5 × 4 = 20')
    expect(sectionMarksEquation(2, 10)).toBe('2 × 10 = 20')
    expect(sectionMarksEquation(5, undefined)).toBe('')
    expect(sectionMarksEquation(undefined, 4)).toBe('')
  })

  it('recovers the factors from a legacy manual equation', () => {
    expect(parseSectionMarksFormula('5 × 4 = 20')).toEqual({ perQuestion: 5, questionCount: 4 })
    expect(parseSectionMarksFormula('2x10=20')).toEqual({ perQuestion: 2, questionCount: 10 })
    expect(parseSectionMarksFormula('5*4=20')).toEqual({ perQuestion: 5, questionCount: 4 })
    expect(parseSectionMarksFormula('Marks')).toEqual({})
    expect(parseSectionMarksFormula('')).toEqual({})
    expect(parseSectionMarksFormula(undefined)).toEqual({})
  })
})
