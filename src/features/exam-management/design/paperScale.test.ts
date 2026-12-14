import { describe, expect, it } from 'vitest'
import {
  createQuestion,
  createSection,
  numberQuestions,
  paperMarks,
  validatePaper,
  type PaperQuestionDraft,
  type PaperSectionDraft,
} from './paperContent'
import { updateQuestion, updateSection } from './paperTree'

function textDoc(text: string) {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
}

/** A paper of `count` questions spread across 50-question sections. */
function paperWith(count: number): PaperSectionDraft[] {
  const sections: PaperSectionDraft[] = []
  let created = 0
  while (created < count) {
    const size = Math.min(50, count - created)
    const questions: PaperQuestionDraft[] = Array.from({ length: size }, (_, index) =>
      createQuestion({
        kind: 'descriptive',
        marks: 2,
        content: textDoc(`Question ${created + index + 1}`),
      }),
    )
    sections.push(createSection(sections.length, { questions }))
    created += size
  }
  return sections
}

describe.each([100, 200, 500])('a %i-question paper', (count) => {
  const sections = paperWith(count)

  it('numbers every question in reading order', () => {
    const numbers = numberQuestions(sections)
    expect(numbers.size).toBe(count)
    const flat = sections.flatMap((section) => section.questions)
    expect(numbers.get(flat[0].clientId)).toBe('1')
    expect(numbers.get(flat[count - 1].clientId)).toBe(String(count))
  })

  it('counts every question and its marks', () => {
    const marks = paperMarks(sections)
    expect(marks.questionCount).toBe(count)
    expect(marks.total).toBe(count * 2)
    expect(marks.sectionCount).toBe(Math.ceil(count / 50))
  })

  it('keeps validation linear and returns no errors', () => {
    // Content and marks are set, so the only noise is the expected warnings
    // from a paper with no max marks; it must not throw or drop questions.
    const issues = validatePaper(sections, null)
    expect(Array.isArray(issues)).toBe(true)
    expect(issues.some((issue) => issue.level === 'error')).toBe(false)
  })
})

describe('localised updates keep untouched nodes by reference', () => {
  const sections = paperWith(200)

  it('only rebuilds the edited question and its section', () => {
    const target = sections[0].questions[3]
    const next = updateQuestion(sections, target.clientId, { marks: 5 })

    // The edited question is new, its siblings are not.
    expect(next).not.toBe(sections)
    expect(next[0].questions[3]).not.toBe(target)
    expect(next[0].questions[3].marks).toBe(5)
    expect(next[0].questions[2]).toBe(sections[0].questions[2])
    expect(next[0].questions[4]).toBe(sections[0].questions[4])

    // Every other section is untouched.
    for (let index = 1; index < sections.length; index += 1) {
      expect(next[index]).toBe(sections[index])
    }
  })

  it('returns the same array when a section patch changes nothing new', () => {
    const same = updateQuestion(sections, 'does-not-exist', { marks: 1 })
    expect(same).toBe(sections)

    const sectionId = sections[0].clientId
    const titled = updateSection(sections, sectionId, { title: 'Section A' })
    expect(titled[0]).not.toBe(sections[0])
    expect(titled[1]).toBe(sections[1])
  })
})