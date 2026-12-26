/**
 * Immutable tree operations for the paper editor.
 *
 * Sections and questions are nested; these helpers keep every mutation
 * local and predictable so automatic numbering and marks can be recomputed
 * from the same document after each edit.
 */
import {
  allQuestions,
  createQuestion,
  docHasContent,
  emptyDoc,
  newGroupId,
  newId,
  type PaperQuestionDraft,
  type PaperSectionDraft,
} from './paperContent'
import { kindHasOptions } from './questionKinds'

function mapSections(
  sections: PaperSectionDraft[],
  fn: (section: PaperSectionDraft) => PaperSectionDraft | null,
): PaperSectionDraft[] {
  let changed = false
  const next = sections.flatMap((section) => {
    const mapped = fn(section)
    if (!mapped) {
      changed = true
      return []
    }
    const subsections = mapSections(mapped.subsections, fn)
    if (mapped === section && subsections === section.subsections) return [section]
    changed = true
    return [{ ...mapped, subsections }]
  })
  // Returning the original array when nothing changed keeps references stable,
  // so memoised section cards can skip work on an unrelated edit.
  return changed ? next : sections
}

export function updateSection(
  sections: PaperSectionDraft[],
  sectionId: string,
  patch: Partial<PaperSectionDraft>,
): PaperSectionDraft[] {
  return mapSections(sections, (section) =>
    section.clientId === sectionId ? { ...section, ...patch } : section,
  )
}

export function removeSection(
  sections: PaperSectionDraft[],
  sectionId: string,
): PaperSectionDraft[] {
  return mapSections(sections, (section) => (section.clientId === sectionId ? null : section))
}

export function moveSection(
  sections: PaperSectionDraft[],
  sectionId: string,
  direction: -1 | 1,
): PaperSectionDraft[] {
  const moveIn = (list: PaperSectionDraft[]): [PaperSectionDraft[], boolean] => {
    const index = list.findIndex((section) => section.clientId === sectionId)
    if (index >= 0) {
      const target = index + direction
      if (target < 0 || target >= list.length) return [list, true]
      const next = [...list]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return [next, true]
    }
    let handled = false
    const next = list.map((section) => {
      if (handled) return section
      const [children, found] = moveIn(section.subsections)
      if (found) {
        handled = true
        return { ...section, subsections: children }
      }
      return section
    })
    return [next, handled]
  }
  return moveIn(sections)[0]
}

export function addSubsection(
  sections: PaperSectionDraft[],
  sectionId: string,
  create: () => PaperSectionDraft,
): PaperSectionDraft[] {
  return mapSections(sections, (section) =>
    section.clientId === sectionId
      ? { ...section, subsections: [...section.subsections, create()] }
      : section,
  )
}

export function addQuestion(
  sections: PaperSectionDraft[],
  sectionId: string,
  create: () => PaperQuestionDraft = () => createQuestion(),
): PaperSectionDraft[] {
  return mapSections(sections, (section) =>
    section.clientId === sectionId
      ? { ...section, questions: [...section.questions, create()] }
      : section,
  )
}

function normalizeChoiceLabels(list: PaperQuestionDraft[]): PaperQuestionDraft[] {
  const seen = new Set<string>()
  let changed = false
  const next = list.map((question) => {
    let result = question
    if (!question.choiceGroup) {
      if (question.choiceLabel) result = { ...question, choiceLabel: null }
    } else if (!seen.has(question.choiceGroup)) {
      seen.add(question.choiceGroup)
      if (question.choiceLabel) result = { ...question, choiceLabel: null }
    } else if (!question.choiceLabel) {
      result = { ...question, choiceLabel: 'OR' }
    }
    if (result !== question) changed = true
    return result
  })
  return changed ? next : list
}

type QuestionTransform = (question: PaperQuestionDraft) => PaperQuestionDraft | null

function mapQuestions(
  list: PaperQuestionDraft[],
  transform: QuestionTransform,
): PaperQuestionDraft[] {
  let changed = false
  const next = list.flatMap((question) => {
    const mapped = transform(question)
    if (!mapped) {
      changed = true
      return []
    }
    const children = mapQuestions(mapped.children, transform)
    if (mapped === question && children === question.children) return [question]
    changed = true
    return [{ ...mapped, children }]
  })
  return changed ? next : list
}

function transformAllSections(
  sections: PaperSectionDraft[],
  transform: QuestionTransform,
): PaperSectionDraft[] {
  return mapSections(sections, (section) => {
    const questions = normalizeChoiceLabels(mapQuestions(section.questions, transform))
    if (questions === section.questions) return section
    return { ...section, questions }
  })
}

export function updateQuestion(
  sections: PaperSectionDraft[],
  questionId: string,
  patch: Partial<PaperQuestionDraft>,
): PaperSectionDraft[] {
  return transformAllSections(sections, (question) =>
    question.clientId === questionId ? { ...question, ...patch } : question,
  )
}

function pruneLoneChoiceGroups(sections: PaperSectionDraft[]): PaperSectionDraft[] {
  const fixList = (list: PaperQuestionDraft[]): PaperQuestionDraft[] => {
    const counts = new Map<string, number>()
    for (const question of list) {
      if (question.choiceGroup) {
        counts.set(question.choiceGroup, (counts.get(question.choiceGroup) ?? 0) + 1)
      }
    }
    return list.map((question) => {
      const children = fixList(question.children)
      if (question.choiceGroup && (counts.get(question.choiceGroup) ?? 0) < 2) {
        // A choice group needs at least two live alternatives; drop an orphan
        // so an "OR" divider is never shown above a single question.
        return { ...question, children, choiceGroup: null, choiceLabel: null }
      }
      return children === question.children ? question : { ...question, children }
    })
  }
  return mapSections(sections, (section) => ({
    ...section,
    questions: fixList(section.questions),
  }))
}

export function removeQuestion(
  sections: PaperSectionDraft[],
  questionId: string,
): PaperSectionDraft[] {
  const next = transformAllSections(sections, (question) =>
    question.clientId === questionId ? null : question,
  )
  return pruneLoneChoiceGroups(next)
}

export function moveQuestion(
  sections: PaperSectionDraft[],
  questionId: string,
  direction: -1 | 1,
): PaperSectionDraft[] {
  const moveIn = (list: PaperQuestionDraft[]): [PaperQuestionDraft[], boolean] => {
    const index = list.findIndex((question) => question.clientId === questionId)
    if (index >= 0) {
      const target = index + direction
      if (target < 0 || target >= list.length) return [list, true]
      const next = [...list]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return [next, true]
    }
    let handled = false
    const next = list.map((question) => {
      if (handled) return question
      const [children, found] = moveIn(question.children)
      if (found) {
        handled = true
        return { ...question, children }
      }
      return question
    })
    return [next, handled]
  }

  return mapSections(sections, (section) => {
    const [questions] = moveIn(section.questions)
    return { ...section, questions }
  })
}

function cloneQuestion(question: PaperQuestionDraft): PaperQuestionDraft {
  return {
    ...question,
    clientId: newId('q'),
    content: JSON.parse(JSON.stringify(question.content)),
    options: question.options.map((option) => ({ ...option, id: newId('opt') })),
    choiceGroup: null,
    choiceLabel: null,
    collapsed: true,
    children: question.children.map(cloneQuestion),
  }
}

function insertAfter(
  list: PaperQuestionDraft[],
  questionId: string,
  make: (question: PaperQuestionDraft) => PaperQuestionDraft[],
): [PaperQuestionDraft[], boolean] {
  const index = list.findIndex((question) => question.clientId === questionId)
  if (index >= 0) {
    const next = [...list]
    next.splice(index + 1, 0, ...make(list[index]))
    return [next, true]
  }
  let handled = false
  const next = list.map((question) => {
    if (handled) return question
    const [children, found] = insertAfter(question.children, questionId, make)
    if (found) {
      handled = true
      return { ...question, children }
    }
    return question
  })
  return [next, handled]
}

export function duplicateQuestion(
  sections: PaperSectionDraft[],
  questionId: string,
): PaperSectionDraft[] {
  return mapSections(sections, (section) => {
    const [questions] = insertAfter(section.questions, questionId, (question) => [
      cloneQuestion(question),
    ])
    return { ...section, questions }
  })
}

export function addSubquestion(
  sections: PaperSectionDraft[],
  questionId: string,
): PaperSectionDraft[] {
  return transformAllSections(sections, (question) => {
    if (question.clientId !== questionId) return question

    const nextChild = () => createQuestion({ marks: 1, collapsed: false })

    // Adding the first subquestion turns the original question into (a) and
    // the new one into (b). The parent becomes a numbering wrapper so the paper
    // prints 5(a), 5(b) — never a bare 5 followed by 5(a). Later additions
    // simply append the next letter.
    if (question.children.length === 0) {
      const hasBody =
        docHasContent(question.content) || question.options.length > 0
      if (!hasBody) {
        return { ...question, children: [nextChild()] }
      }
      const original: PaperQuestionDraft = {
        ...question,
        clientId: newId('q'),
        // The body is preserved verbatim on (a); the wrapper owns no body.
        choiceGroup: null,
        choiceLabel: null,
        children: [],
        collapsed: false,
      }
      return {
        ...question,
        content: emptyDoc(),
        options: [],
        // Collapsed by default so the card shows the children, not the empty body.
        collapsed: true,
        children: [original, nextChild()],
      }
    }
    return {
      ...question,
      children: [...question.children, nextChild()],
    }
  })
}

/**
 * Pair a question with a new "OR" alternative. Alternatives are siblings that
 * share a `choiceGroup`; only the second and later members get the OR label.
 */
export function addChoiceAlternative(
  sections: PaperSectionDraft[],
  questionId: string,
): PaperSectionDraft[] {
  let groupId: string | null = null
  const withGroup = transformAllSections(sections, (question) => {
    if (question.clientId !== questionId) return question
    groupId = question.choiceGroup ?? newGroupId()
    return { ...question, choiceGroup: groupId, choiceLabel: null }
  })
  if (!groupId) return sections

  const addIn = (list: PaperQuestionDraft[]): [PaperQuestionDraft[], boolean] => {
    const index = list.findIndex((question) => question.clientId === questionId)
    if (index >= 0) {
      const source = list[index]
      const alternative: PaperQuestionDraft = {
        ...createQuestion({
          kind: source.kind,
          marks: source.marks,
          difficulty: source.difficulty,
          choiceGroup: groupId,
          choiceLabel: 'OR',
          collapsed: false,
        }),
        options: kindHasOptions(source.kind)
          ? source.options.map((option) => ({ ...option, id: newId('opt'), is_correct: false }))
          : [],
      }
      const next = [...list]
      // Place after the last member of the group so an OR pair stays adjacent.
      let insertAt = index + 1
      while (insertAt < next.length && next[insertAt].choiceGroup === groupId) insertAt += 1
      next.splice(insertAt, 0, alternative)
      return [next, true]
    }
    let handled = false
    const next = list.map((question) => {
      if (handled) return question
      const [children, found] = addIn(question.children)
      if (found) {
        handled = true
        return { ...question, children }
      }
      return question
    })
    return [next, handled]
  }

  return mapSections(withGroup, (section) => {
    const [questions] = addIn(section.questions)
    return { ...section, questions }
  })
}

export function ungroupChoice(
  sections: PaperSectionDraft[],
  questionId: string,
): PaperSectionDraft[] {
  const target = allQuestions(sections).find((question) => question.clientId === questionId)
    ?.choiceGroup
  if (!target) return sections
  return transformAllSections(sections, (question) =>
    question.choiceGroup === target
      ? { ...question, choiceGroup: null, choiceLabel: null }
      : question,
  )
}
