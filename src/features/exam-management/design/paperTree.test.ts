import { describe, expect, it } from 'vitest'
import { addSubquestion } from './paperTree'
import {
  createQuestion,
  createSection,
  numberQuestions,
  type PaperQuestionDraft,
  type PaperSectionDraft,
} from './paperContent'

function textDoc(text: string) {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] }
}

function withQuestion(question: PaperQuestionDraft): PaperSectionDraft[] {
  return [createSection(0, { questions: [question] })]
}

describe('addSubquestion', () => {
  it('turns the original question into (a) and appends the new one as (b)', () => {
    const original = createQuestion({
      kind: 'descriptive',
      marks: 5,
      bcll: 'L4',
      co: 'CO-I',
      content: textDoc('Explain photosynthesis.'),
    })

    const sections = addSubquestion(withQuestion(original), original.clientId)
    const parent = sections[0].questions[0]

    expect(parent.children).toHaveLength(2)
    // The original body, marks, BCLL and CO move onto (a) unchanged.
    expect(JSON.stringify(parent.children[0].content)).toContain('Explain photosynthesis.')
    expect(parent.children[0].marks).toBe(5)
    expect(parent.children[0].bcll).toBe('L4')
    expect(parent.children[0].co).toBe('CO-I')
    expect(parent.children[0].clientId).not.toBe(original.clientId)
    // The wrapper owns no body of its own.
    expect(parent.options).toHaveLength(0)

    const numbers = numberQuestions(sections)
    expect(numbers.get(parent.clientId)).toBe('1')
    expect(numbers.get(parent.children[0].clientId)).toBe('1(a)')
    expect(numbers.get(parent.children[1].clientId)).toBe('1(b)')
  })

  it('appends later subquestions without moving content again', () => {
    const original = createQuestion({ content: textDoc('First part.') })
    let sections = addSubquestion(withQuestion(original), original.clientId)
    const parentId = sections[0].questions[0].clientId
    const firstChildId = sections[0].questions[0].children[0].clientId

    sections = addSubquestion(sections, parentId)
    const parent = sections[0].questions[0]

    expect(parent.children).toHaveLength(3)
    expect(parent.children[0].clientId).toBe(firstChildId)
    expect(JSON.stringify(parent.children[0].content)).toContain('First part.')

    const numbers = numberQuestions(sections)
    expect(numbers.get(parent.children[1].clientId)).toBe('1(b)')
    expect(numbers.get(parent.children[2].clientId)).toBe('1(c)')
  })

  it('does not invent an empty first subquestion when the parent has no body', () => {
    const blank = createQuestion()
    const sections = addSubquestion(withQuestion(blank), blank.clientId)
    const parent = sections[0].questions[0]

    expect(parent.children).toHaveLength(1)
  })
})